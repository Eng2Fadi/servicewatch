import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "../_core/context";

const mocks = vi.hoisted(() => ({
  getDashboardOverview: vi.fn(),
  getServiceHistory: vi.fn(),
  listRecentIncidents: vi.fn(),
  getPublicStatusPage: vi.fn(),
  listStatusPages: vi.fn(),
  createStatusPage: vi.fn(),
  updateStatusPage: vi.fn(),
  deleteStatusPage: vi.fn(),
  setStatusPageServices: vi.fn(),
}));

vi.mock("../db", () => mocks);

import { dashboardRouter, statusPagesRouter } from "./dashboard";

function context(role: "user" | "admin" | "owner" | null): TrpcContext {
  return {
    user: role
      ? {
          id: 4,
          openId: `${role}-user`,
          name: `${role} user`,
          email: `${role}@example.com`,
          loginMethod: "manus",
          role,
          createdAt: new Date(),
          updatedAt: new Date(),
          lastSignedIn: new Date(),
        }
      : null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

beforeEach(() => {
  Object.values(mocks).forEach(mock => mock.mockReset());
});

describe("dashboard and public status routes", () => {
  it("makes enabled public status data available without authentication", async () => {
    const page = { page: { id: 1, slug: "servicewatch", title: "ServiceWatch", isEnabled: true }, services: [{ service: { id: 8, name: "API" } }] };
    mocks.getPublicStatusPage.mockResolvedValue(page);
    mocks.getServiceHistory.mockResolvedValue({ results: [], incidents: [] });
    const caller = statusPagesRouter.createCaller(context(null));
    await expect(caller.publicBySlug({ slug: "servicewatch" })).resolves.toMatchObject({
      page: page.page,
      services: page.services,
      serviceHistory: [{ serviceId: 8 }],
    });
  });

  it("does not expose dashboard analytics to unauthenticated visitors", async () => {
    const caller = dashboardRouter.createCaller(context(null));
    await expect(caller.overview()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("allows an Admin to access live dashboard analytics", async () => {
    mocks.getDashboardOverview.mockResolvedValue({ summary: { totalServices: 1 } });
    const caller = dashboardRouter.createCaller(context("admin"));
    await expect(caller.overview()).resolves.toEqual({ summary: { totalServices: 1 } });
  });
});
