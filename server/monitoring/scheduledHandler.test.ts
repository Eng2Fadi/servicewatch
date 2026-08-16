import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";

const mocks = vi.hoisted(() => ({
  authenticateRequest: vi.fn(),
  getMonitoringRuntime: vi.fn(),
  runDueServiceChecks: vi.fn(),
}));

vi.mock("../_core/sdk", () => ({ sdk: { authenticateRequest: mocks.authenticateRequest } }));
vi.mock("../db", () => ({ getMonitoringRuntime: mocks.getMonitoringRuntime }));
vi.mock("./runner", () => ({ runDueServiceChecks: mocks.runDueServiceChecks }));

import { scheduledMonitoringHandler } from "./scheduledHandler";

function response() {
  const res = {
    status: vi.fn(),
    json: vi.fn(),
  };
  res.status.mockReturnValue(res);
  res.json.mockReturnValue(res);
  return res as unknown as Response & { status: ReturnType<typeof vi.fn>; json: ReturnType<typeof vi.fn> };
}

const request = { path: "/api/scheduled/monitor-services" } as Request;

beforeEach(() => {
  mocks.authenticateRequest.mockReset();
  mocks.getMonitoringRuntime.mockReset();
  mocks.runDueServiceChecks.mockReset();
});

describe("scheduledMonitoringHandler", () => {
  it("rejects requests that are not platform cron invocations", async () => {
    mocks.authenticateRequest.mockResolvedValue({ isCron: false });
    const res = response();
    await scheduledMonitoringHandler(request, res);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ error: "cron-only" });
  });

  it("safely skips an orphaned or paused schedule without running checks", async () => {
    mocks.authenticateRequest.mockResolvedValue({ isCron: true, taskUid: "cron-old" });
    mocks.getMonitoringRuntime.mockResolvedValue({ scheduleCronTaskUid: "cron-live", isEnabled: true });
    const res = response();
    await scheduledMonitoringHandler(request, res);
    expect(mocks.runDueServiceChecks).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ ok: true, skipped: "inactive-or-orphaned-schedule" });
  });

  it("runs due checks only for the persisted trusted task UID", async () => {
    mocks.authenticateRequest.mockResolvedValue({ isCron: true, taskUid: "cron-live" });
    mocks.getMonitoringRuntime.mockResolvedValue({ scheduleCronTaskUid: "cron-live", isEnabled: true });
    mocks.runDueServiceChecks.mockResolvedValue({ due: 2, processed: 2, failed: 0, results: [] });
    const res = response();
    await scheduledMonitoringHandler(request, res);
    expect(mocks.runDueServiceChecks).toHaveBeenCalledOnce();
    expect(res.json).toHaveBeenCalledWith({ ok: true, due: 2, processed: 2, failed: 0, results: [] });
  });
});
