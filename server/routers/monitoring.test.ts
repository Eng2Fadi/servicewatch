import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "../_core/context";

const mocks = vi.hoisted(() => ({
  getMonitoringRuntime: vi.fn(),
  saveMonitoringRuntime: vi.fn(),
  getService: vi.fn(),
  runDueServiceChecks: vi.fn(),
  runServiceCheck: vi.fn(),
  createHeartbeatJob: vi.fn(),
  updateHeartbeatJob: vi.fn(),
}));

vi.mock("../db", () => ({ getMonitoringRuntime: mocks.getMonitoringRuntime, saveMonitoringRuntime: mocks.saveMonitoringRuntime, getService: mocks.getService }));
vi.mock("../monitoring/runner", () => ({ runDueServiceChecks: mocks.runDueServiceChecks, runServiceCheck: mocks.runServiceCheck }));
vi.mock("../_core/heartbeat", () => ({ createHeartbeatJob: mocks.createHeartbeatJob, updateHeartbeatJob: mocks.updateHeartbeatJob }));

import { monitoringRouter } from "./monitoring";

function context(role: "user" | "admin"): TrpcContext {
  return {
    user: { id: 6, openId: role, name: role, email: `${role}@example.com`, loginMethod: "manus", role, createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

beforeEach(() => Object.values(mocks).forEach(mock => mock.mockReset()));

describe("monitoring live router", () => {
  it("lets an Admin run a selected service check manually", async () => {
    mocks.getService.mockResolvedValue({ id: 5, name: "API" });
    mocks.runServiceCheck.mockResolvedValue({ state: "up", responseTimeMs: 130 });
    const caller = monitoringRouter.createCaller(context("admin"));
    await expect(caller.runServiceNow({ serviceId: 5 })).resolves.toMatchObject({ state: "up" });
    expect(mocks.runServiceCheck).toHaveBeenCalledWith({ id: 5, name: "API" });
  });

  it("blocks ordinary users from manual checks", async () => {
    const caller = monitoringRouter.createCaller(context("user"));
    await expect(caller.runServiceNow({ serviceId: 5 })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
