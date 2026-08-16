import type { Request, Response } from "express";
import * as db from "../db";
import { sdk } from "../_core/sdk";
import { runDueServiceChecks } from "./runner";

export async function scheduledMonitoringHandler(req: Request, res: Response) {
  try {
    const user = await sdk.authenticateRequest(req);
    if (!user.isCron || !user.taskUid) return res.status(403).json({ error: "cron-only" });

    const runtime = await db.getMonitoringRuntime();
    if (!runtime || !runtime.isEnabled || runtime.scheduleCronTaskUid !== user.taskUid) {
      return res.json({ ok: true, skipped: "inactive-or-orphaned-schedule" });
    }

    const result = await runDueServiceChecks();
    return res.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[Monitoring schedule] Failed", error);
    return res.status(500).json({
      error: message,
      context: { path: req.path },
      timestamp: new Date().toISOString(),
    });
  }
}
