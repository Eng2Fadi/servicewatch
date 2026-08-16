import { describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { adminProcedure, ownerProcedure, router } from "./_core/trpc";

const securedRouter = router({
  serviceManagement: adminProcedure.query(() => "allowed"),
  platformSettings: ownerProcedure.query(() => "allowed"),
});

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

describe("role permissions", () => {
  it("blocks ordinary users from service management", async () => {
    const caller = securedRouter.createCaller(createContext("user"));
    await expect(caller.serviceManagement()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("allows Admins to manage services but not platform settings", async () => {
    const caller = securedRouter.createCaller(createContext("admin"));
    await expect(caller.serviceManagement()).resolves.toBe("allowed");
    await expect(caller.platformSettings()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("allows Owners to manage services and platform settings", async () => {
    const caller = securedRouter.createCaller(createContext("owner"));
    await expect(caller.serviceManagement()).resolves.toBe("allowed");
    await expect(caller.platformSettings()).resolves.toBe("allowed");
  });
});
