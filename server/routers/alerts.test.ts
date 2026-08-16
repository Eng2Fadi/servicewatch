import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "../_core/context";

const mocks = vi.hoisted(() => ({
  createAlertRoute: vi.fn(),
  setServiceAlertRoutes: vi.fn(),
}));

vi.mock("../db", () => ({
  listAlertRoutes: vi.fn(),
  getServiceAlertRouteBindings: vi.fn().mockResolvedValue([]),
  createAlertRoute: mocks.createAlertRoute,
  updateAlertRoute: vi.fn(),
  deleteAlertRoute: vi.fn(),
  setServiceAlertRoutes: mocks.setServiceAlertRoutes,
}));

import { alertsRouter } from "./alerts";

function createContext(role: "user" | "admin" | "owner"): TrpcContext {
  return {
    user: {
      id: 7,
      openId: `${role}-user`,
      name: `${role} user`,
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

beforeEach(() => {
  mocks.createAlertRoute.mockReset().mockResolvedValue({ id: 1 });
  mocks.setServiceAlertRoutes.mockReset().mockResolvedValue(undefined);
});

describe("alerts live router", () => {
  it.each([
    ["email", "ops@example.com"],
    ["telegram", "-100123456"],
    ["discord", "https://discord.com/api/webhooks/123/token"],
    ["whatsapp", "+15551234567"],
  ] as const)("allows an Admin to configure a %s route", async (channel, destination) => {
    const caller = alertsRouter.createCaller(createContext("admin"));
    await caller.create({ name: `Primary ${channel}`, channel, destination, isEnabled: true });
    expect(mocks.createAlertRoute).toHaveBeenCalledWith(
      { name: `Primary ${channel}`, channel, destination, isEnabled: true },
      7,
    );
  });

  it("allows an Admin to assign routes to a service with explicit incident preferences", async () => {
    const caller = alertsRouter.createCaller(createContext("admin"));
    await caller.setServiceBindings({ serviceId: 4, alertRouteIds: [1, 2], notifyOnDown: true, notifyOnRecovery: false });
    expect(mocks.setServiceAlertRoutes).toHaveBeenCalledWith(4, [1, 2], true, false);
  });

  it("blocks ordinary users from creating live alert routes", async () => {
    const caller = alertsRouter.createCaller(createContext("user"));
    await expect(
      caller.create({ name: "Email", channel: "email", destination: "ops@example.com", isEnabled: true }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
