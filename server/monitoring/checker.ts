import { lookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import type { Service } from "../../drizzle/schema";
import type { MonitoringOutcome } from "../db";

const MAX_ERROR_LENGTH = 500;

function errorMessage(error: unknown) {
  return (error instanceof Error ? error.message : "Unknown monitoring failure").slice(0, MAX_ERROR_LENGTH);
}

function isPublicIpv4(address: string) {
  const parts = address.split(".").map(Number);
  if (parts.length !== 4 || parts.some(part => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  const [first, second, third] = parts;
  if (first === 0 || first === 10 || first === 127 || first >= 224) return false;
  if (first === 100 && second >= 64 && second <= 127) return false;
  if (first === 169 && second === 254) return false;
  if (first === 172 && second >= 16 && second <= 31) return false;
  if (first === 192 && second === 0 && (third === 0 || third === 2)) return false;
  if (first === 192 && second === 88 && third === 99) return false;
  if (first === 192 && second === 168) return false;
  if (first === 198 && (second === 18 || second === 19 || second === 51)) return false;
  if (first === 203 && second === 0 && third === 113) return false;
  return true;
}

function isPublicIp(address: string) {
  const addressType = net.isIP(address);
  if (addressType === 4) return isPublicIpv4(address);
  if (addressType !== 6) return false;

  const normalized = address.toLowerCase();
  const ipv4Mapped = normalized.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (ipv4Mapped?.[1]) return isPublicIpv4(ipv4Mapped[1]);
  if (normalized === "::" || normalized === "::1" || normalized.startsWith("fe80:") || normalized.startsWith("fc") || normalized.startsWith("fd")) {
    return false;
  }
  return true;
}

async function resolvePublicAddress(hostname: string) {
  const normalizedHost = hostname.toLowerCase().replace(/\.$/, "");
  if (normalizedHost === "localhost" || normalizedHost.endsWith(".localhost")) {
    throw new Error("Monitoring localhost targets is not permitted");
  }

  const addresses = await lookup(normalizedHost, { all: true, verbatim: true });
  if (addresses.length === 0 || addresses.some(entry => !isPublicIp(entry.address))) {
    throw new Error("Target resolves to a private, local, or reserved network address");
  }
  return addresses[0]!.address;
}

function validateHttpUrl(target: string) {
  const url = new URL(target);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only HTTP and HTTPS targets are supported");
  }
  if (url.username || url.password) {
    throw new Error("Target URLs must not include embedded credentials");
  }
  return url;
}

async function checkHttp(target: string, expectedStatusCode: number, timeoutMs: number): Promise<MonitoringOutcome> {
  const url = validateHttpUrl(target);
  const address = await resolvePublicAddress(url.hostname);
  const startedAt = Date.now();

  return new Promise(resolve => {
    const client = url.protocol === "https:" ? https : http;
    let completed = false;
    const finish = (outcome: MonitoringOutcome) => {
      if (completed) return;
      completed = true;
      clearTimeout(timeout);
      resolve(outcome);
    };
    const timeout = setTimeout(() => {
      request.destroy(new Error(`Request timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    const request = client.request(
      {
        protocol: url.protocol,
        hostname: address,
        port: url.port ? Number(url.port) : undefined,
        path: `${url.pathname}${url.search}`,
        method: "GET",
        headers: { Host: url.host, "User-Agent": "ServiceWatch/1.0", Accept: "*/*" },
        servername: url.hostname,
        rejectUnauthorized: true,
      },
      response => {
        response.resume();
        const responseTimeMs = Date.now() - startedAt;
        const statusCode = response.statusCode ?? 0;
        finish({
          state: statusCode === expectedStatusCode ? "up" : "down",
          responseTimeMs,
          statusCode,
          errorMessage: statusCode === expectedStatusCode ? null : `Expected HTTP ${expectedStatusCode}; received HTTP ${statusCode}`,
        });
      },
    );
    request.once("error", error => {
      finish({ state: "down", responseTimeMs: Date.now() - startedAt, errorMessage: errorMessage(error) });
    });
    request.end();
  });
}

async function checkTcp(target: string, port: number, timeoutMs: number): Promise<MonitoringOutcome> {
  const hostname = target.trim().replace(/^\[/, "").replace(/\]$/, "");
  if (!hostname) throw new Error("TCP target is required");
  const address = await resolvePublicAddress(hostname);
  const startedAt = Date.now();

  return new Promise(resolve => {
    let completed = false;
    const socket = net.createConnection({ host: address, port });
    const finish = (outcome: MonitoringOutcome) => {
      if (completed) return;
      completed = true;
      socket.destroy();
      resolve(outcome);
    };

    socket.setTimeout(timeoutMs);
    socket.once("connect", () => finish({ state: "up", responseTimeMs: Date.now() - startedAt }));
    socket.once("timeout", () => finish({ state: "down", responseTimeMs: Date.now() - startedAt, errorMessage: `TCP connection timed out after ${timeoutMs}ms` }));
    socket.once("error", error => finish({ state: "down", responseTimeMs: Date.now() - startedAt, errorMessage: errorMessage(error) }));
  });
}

export async function performMonitoringCheck(service: Service): Promise<MonitoringOutcome> {
  try {
    if (service.monitorType === "http") {
      return await checkHttp(service.target, service.expectedStatusCode ?? 200, service.timeoutMs);
    }
    if (!service.port) return { state: "down", errorMessage: "TCP monitor has no configured port" };
    return await checkTcp(service.target, service.port, service.timeoutMs);
  } catch (error) {
    return { state: "down", errorMessage: errorMessage(error) };
  }
}
