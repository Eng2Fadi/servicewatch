import { describe, expect, it } from "vitest";
import type { Service } from "../../drizzle/schema";
import { performMonitoringCheck } from "./checker";

function service(overrides: Partial<Service>): Service {
  return {
    id: 1,
    name: "Example service",
    description: null,
    monitorType: "http",
    target: "https://example.com",
    port: null,
    expectedStatusCode: 200,
    checkIntervalSeconds: 60,
    timeoutMs: 1000,
    isActive: true,
    isPublic: false,
    state: "pending",
    lastCheckedAt: null,
    nextCheckAt: new Date(),
    lastResponseTimeMs: null,
    createdById: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe("performMonitoringCheck", () => {
  it("blocks HTTP checks targeting loopback addresses", async () => {
    const outcome = await performMonitoringCheck(service({ target: "http://127.0.0.1/internal" }));
    expect(outcome).toMatchObject({ state: "down" });
    expect(outcome.errorMessage).toMatch(/private, local, or reserved/i);
  });

  it("blocks TCP checks targeting localhost", async () => {
    const outcome = await performMonitoringCheck(
      service({ monitorType: "tcp", target: "localhost", port: 5432, expectedStatusCode: null }),
    );
    expect(outcome).toMatchObject({ state: "down" });
    expect(outcome.errorMessage).toMatch(/localhost/i);
  });

  it("rejects non-HTTP URL schemes", async () => {
    const outcome = await performMonitoringCheck(service({ target: "file:///etc/passwd" }));
    expect(outcome).toMatchObject({ state: "down" });
    expect(outcome.errorMessage).toMatch(/only HTTP and HTTPS/i);
  });
});
