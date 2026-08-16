import { describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";

function createContext(role: "user" | "admin" | "owner"): TrpcContext {
  return {
    user: {
      id: 1,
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

describe("live application authorization", () => {
  it("does not let ordinary users access live service-management routes", async () => {
    const caller = appRouter.createCaller(createContext("user"));
    await expect(caller.administration.access.serviceManagement()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("lets an Admin access live service management, but not platform settings", async () => {
    const caller = appRouter.createCaller(createContext("admin"));
    await expect(caller.administration.access.serviceManagement()).resolves.toMatchObject({ allowed: true, role: "admin" });
    await expect(caller.administration.access.platformSettings()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("lets an Owner access both live service management and platform settings", async () => {
    const caller = appRouter.createCaller(createContext("owner"));
    await expect(caller.administration.access.serviceManagement()).resolves.toMatchObject({ allowed: true, role: "owner" });
    await expect(caller.administration.access.platformSettings()).resolves.toMatchObject({ allowed: true, role: "owner" });
  });
});
