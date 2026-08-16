import { z } from "zod";
import * as db from "../db";
import { adminProcedure, router } from "../_core/trpc";

const alertRouteInput = z
  .object({
    name: z.string().trim().min(2).max(120),
    channel: z.enum(["email", "telegram", "discord", "whatsapp"]),
    destination: z.string().trim().min(1).max(2048),
    isEnabled: z.boolean(),
  })
  .superRefine((value, context) => {
    if (value.channel === "email" && !z.string().email().safeParse(value.destination).success) {
      context.addIssue({ code: "custom", path: ["destination"], message: "Enter a valid email address" });
    }
    if (value.channel === "telegram" && value.destination.length > 128) {
      context.addIssue({ code: "custom", path: ["destination"], message: "Telegram chat ID is too long" });
    }
    if (value.channel === "discord") {
      const parsed = z.url().safeParse(value.destination);
      if (!parsed.success) context.addIssue({ code: "custom", path: ["destination"], message: "Enter a valid Discord webhook URL" });
    }
    if (value.channel === "whatsapp" && !/^\+[1-9]\d{6,14}$/.test(value.destination)) {
      context.addIssue({ code: "custom", path: ["destination"], message: "Use an E.164 WhatsApp number, for example +15551234567" });
    }
  });

export const alertsRouter = router({
  list: adminProcedure.query(() => db.listAlertRoutes()),
  listForService: adminProcedure
    .input(z.object({ serviceId: z.number().int().positive() }))
    .query(({ input }) => db.getServiceAlertRouteBindings(input.serviceId)),
  create: adminProcedure.input(alertRouteInput).mutation(({ ctx, input }) => db.createAlertRoute(input, ctx.user.id)),
  update: adminProcedure
    .input(z.object({ alertRouteId: z.number().int().positive(), patch: alertRouteInput.partial() }))
    .mutation(({ input }) => db.updateAlertRoute(input.alertRouteId, input.patch)),
  delete: adminProcedure.input(z.object({ alertRouteId: z.number().int().positive() })).mutation(async ({ input }) => {
    await db.deleteAlertRoute(input.alertRouteId);
    return { success: true };
  }),
  setServiceBindings: adminProcedure
    .input(
      z.object({
        serviceId: z.number().int().positive(),
        alertRouteIds: z.array(z.number().int().positive()).max(20),
        notifyOnDown: z.boolean(),
        notifyOnRecovery: z.boolean(),
      }),
    )
    .mutation(async ({ input }) => {
      if (new Set(input.alertRouteIds).size !== input.alertRouteIds.length) throw new Error("Alert routes cannot be selected more than once");
      await db.setServiceAlertRoutes(input.serviceId, input.alertRouteIds, input.notifyOnDown, input.notifyOnRecovery);
      return db.getServiceAlertRouteBindings(input.serviceId);
    }),
});
