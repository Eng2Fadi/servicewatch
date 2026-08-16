import { parse as parseCookie } from "cookie";
import { z } from "zod";
import { COOKIE_NAME } from "@shared/const";
import * as db from "../db";
import { createHeartbeatJob, updateHeartbeatJob } from "../_core/heartbeat";
import { adminProcedure, ownerProcedure, router } from "../_core/trpc";
import { runDueServiceChecks, runServiceCheck } from "../monitoring/runner";

const cronExpression = z
  .string()
  .trim()
  .regex(/^\S+(\s+\S+){5}$/, "Use a six-field UTC cron expression with seconds");

function sessionToken(cookieHeader: string | undefined) {
  return parseCookie(cookieHeader ?? "")[COOKIE_NAME] ?? "";
}

export const monitoringRouter = router({
  runtime: ownerProcedure.query(() => db.getMonitoringRuntime()),
  configureRuntime: ownerProcedure.input(z.object({ cronExpression })).mutation(async ({ ctx, input }) => {
    const token = sessionToken(ctx.req.headers.cookie);
    const existing = await db.getMonitoringRuntime();
    let taskUid = existing?.scheduleCronTaskUid;
    if (taskUid) {
      await updateHeartbeatJob(taskUid, {
          cron: input.cronExpression,
          path: "/api/scheduled/monitor-services",
          method: "POST",
          payload: {},
          description: "Runs due ServiceWatch service checks",
          enable: true,
        }, token);
    } else {
      const job = await createHeartbeatJob(
        {
          name: "servicewatch-monitoring-engine",
          cron: input.cronExpression,
          path: "/api/scheduled/monitor-services",
          method: "POST",
          payload: {},
          description: "Runs due ServiceWatch service checks",
        },
        token,
      );
      taskUid = job.taskUid;
    }

    return db.saveMonitoringRuntime({ scheduleCronTaskUid: taskUid, cronExpression: input.cronExpression, isEnabled: true });
  }),
  pauseRuntime: ownerProcedure.mutation(async ({ ctx }) => {
    const runtime = await db.getMonitoringRuntime();
    if (!runtime?.scheduleCronTaskUid) return { success: true, skipped: "not-configured" };
    await updateHeartbeatJob(runtime.scheduleCronTaskUid, { enable: false }, sessionToken(ctx.req.headers.cookie));
    await db.saveMonitoringRuntime({ scheduleCronTaskUid: runtime.scheduleCronTaskUid, cronExpression: runtime.cronExpression, isEnabled: false });
    return { success: true };
  }),
  resumeRuntime: ownerProcedure.mutation(async ({ ctx }) => {
    const runtime = await db.getMonitoringRuntime();
    if (!runtime?.scheduleCronTaskUid) throw new Error("Configure the monitoring schedule before resuming it");
    await updateHeartbeatJob(runtime.scheduleCronTaskUid, { enable: true }, sessionToken(ctx.req.headers.cookie));
    await db.saveMonitoringRuntime({ scheduleCronTaskUid: runtime.scheduleCronTaskUid, cronExpression: runtime.cronExpression, isEnabled: true });
    return { success: true };
  }),
  runDueNow: adminProcedure.mutation(() => runDueServiceChecks()),
  runServiceNow: adminProcedure
    .input(z.object({ serviceId: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      const service = await db.getService(input.serviceId);
      if (!service) throw new Error("Service not found");
      return runServiceCheck(service);
    }),
});
