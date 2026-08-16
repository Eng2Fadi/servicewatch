import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "../_core/context";

const mocks = vi.hoisted(() => ({
  listServices: vi.fn(),
  getService: vi.fn(),
  createService: vi.fn(),
  updateService: vi.fn(),
  deleteService: vi.fn(),
}));

vi.mock("../db", () => mocks);

import { servicesRouter } from "./services";

function context(role: "user" | "admin"): TrpcContext {
  return {
    user: {
      id: 11,
      openId: `${role}-operator`,
      name: role,
      email: `${role}@example.com`,
      loginMethod: "manus",
      role,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

const httpService = {
  name: "Primary API",
  description: null,
  monitorType: "http" as const,
  target: "https://api.example.com/health",
  port: null,
  expectedStatusCode: 200,
  checkIntervalSeconds: 300,
  timeoutMs: 10000,
  isActive: true,
  isPublic: true,
};

beforeEach(() => Object.values(mocks).forEach(mock => mock.mockReset()));

describe("services live router", () => {
  it("allows an Admin to create HTTP and TCP monitors", async () => {
    const caller = servicesRouter.createCaller(context("admin"));
    mocks.createService.mockResolvedValue({ id: 1 });
    await caller.create(httpService);
    await caller.create({ ...httpService, name: "Database Port", monitorType: "tcp", target: "db.example.com", port: 5432, expectedStatusCode: null });
    expect(mocks.createService).toHaveBeenNthCalledWith(1, httpService, 11);
    expect(mocks.createService).toHaveBeenNthCalledWith(2, expect.objectContaining({ monitorType: "tcp", port: 5432 }), 11);
  });

  it("allows an Admin to update and pause or resume a service", async () => {
    const caller = servicesRouter.createCaller(context("admin"));
    await caller.update({ serviceId: 4, patch: { name: "Renamed API" } });
    await caller.pause({ serviceId: 4 });
    await caller.resume({ serviceId: 4 });
    expect(mocks.updateService).toHaveBeenNthCalledWith(1, 4, { name: "Renamed API" });
    expect(mocks.updateService).toHaveBeenNthCalledWith(2, 4, { isActive: false });
    expect(mocks.updateService).toHaveBeenNthCalledWith(3, 4, { isActive: true });
  });

  it("allows an Admin to delete a service", async () => {
    const caller = servicesRouter.createCaller(context("admin"));
    await expect(caller.delete({ serviceId: 4 })).resolves.toEqual({ success: true });
    expect(mocks.deleteService).toHaveBeenCalledWith(4);
  });

  it("blocks ordinary users from service management", async () => {
    const caller = servicesRouter.createCaller(context("user"));
    await expect(caller.create(httpService)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
