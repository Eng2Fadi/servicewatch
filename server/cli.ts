#!/usr/bin/env node
import "dotenv/config";
import * as db from "./db";
import { runServiceCheck } from "./monitoring/runner";

function usage() {
  console.log(`
ServiceWatch CLI

Usage:
  pnpm servicewatch status
  pnpm servicewatch add http <name> <https-url> [--interval 300] [--timeout 10000] [--expected-status 200] [--public]
  pnpm servicewatch add tcp <name> <hostname> <port> [--interval 300] [--timeout 10000] [--public]
  pnpm servicewatch check <service-id>

Environment:
  SERVICEWATCH_CLI_USER_ID  Numeric Owner or Admin user ID that will own CLI-created services.
`);
}

function option(args: string[], name: string) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

function numericOption(args: string[], name: string, fallback: number) {
  const value = option(args, name);
  if (value === undefined) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new Error(`${name} must be a number`);
  return parsed;
}

function cliUserId() {
  const userId = Number(process.env.SERVICEWATCH_CLI_USER_ID);
  if (!Number.isInteger(userId) || userId <= 0) throw new Error("Set SERVICEWATCH_CLI_USER_ID to an Owner or Admin numeric user ID");
  return userId;
}

async function addService(args: string[]) {
  const monitorType = args[0];
  const name = args[1];
  const target = args[2];
  if ((monitorType !== "http" && monitorType !== "tcp") || !name || !target) throw new Error("Invalid add command");
  const tcpPort = monitorType === "tcp" ? Number(args[3]) : null;
  if (monitorType === "tcp" && (!Number.isInteger(tcpPort) || tcpPort! < 1 || tcpPort! > 65535)) throw new Error("TCP monitors require a port from 1 to 65535");
  if (monitorType === "http") {
    const url = new URL(target);
    if (!["http:", "https:"].includes(url.protocol)) throw new Error("HTTP monitors require an HTTP or HTTPS URL");
  }
  const service = await db.createService(
    {
      name,
      description: null,
      monitorType,
      target,
      port: tcpPort,
      expectedStatusCode: monitorType === "http" ? numericOption(args, "--expected-status", 200) : null,
      checkIntervalSeconds: numericOption(args, "--interval", 300),
      timeoutMs: numericOption(args, "--timeout", 10000),
      isActive: true,
      isPublic: args.includes("--public"),
    },
    cliUserId(),
  );
  console.log(`Created #${service?.id} — ${service?.name}`);
}

async function checkService(args: string[]) {
  const serviceId = Number(args[0]);
  if (!Number.isInteger(serviceId) || serviceId <= 0) throw new Error("Provide a positive numeric service ID");
  const service = await db.getService(serviceId);
  if (!service) throw new Error(`Service #${serviceId} was not found`);
  const result = await runServiceCheck(service);
  console.log(JSON.stringify(result, null, 2));
}

async function showStatus() {
  const services = await db.listServices();
  if (services.length === 0) {
    console.log("No services configured.");
    return;
  }
  console.table(
    services.map(service => ({
      id: service.id,
      name: service.name,
      type: service.monitorType.toUpperCase(),
      target: service.monitorType === "tcp" ? `${service.target}:${service.port}` : service.target,
      state: service.state,
      responseMs: service.lastResponseTimeMs ?? "—",
      lastChecked: service.lastCheckedAt?.toISOString() ?? "Never",
    })),
  );
}

async function main() {
  const [command = "help", ...args] = process.argv.slice(2);
  if (command === "help" || command === "--help" || command === "-h") return usage();
  if (command === "add") return addService(args);
  if (command === "check") return checkService(args);
  if (command === "status") return showStatus();
  throw new Error(`Unknown command: ${command}`);
}

main().catch(error => {
  console.error(`ServiceWatch CLI error: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
