import { z } from "zod";
import * as db from "../db";
import { adminProcedure, router } from "../_core/trpc";

const serviceInput = z
  .object({
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(2000).nullable().optional(),
    monitorType: z.enum(["http", "tcp"]),
    target: z.string().trim().min(1).max(2048),
    port: z.number().int().min(1).max(65535).nullable().optional(),
    expectedStatusCode: z.number().int().min(100).max(599).nullable().optional(),
    checkIntervalSeconds: z.number().int().min(60).max(86400),
    timeoutMs: z.number().int().min(500).max(120000),
    isActive: z.boolean(),
    isPublic: z.boolean(),
  })
  .superRefine((value, context) => {
    if (value.monitorType === "http") {
      try {
        const url = new URL(value.target);
        if (url.protocol !== "http:" && url.protocol !== "https:") {
          context.addIssue({ code: "custom", message: "HTTP monitors require an HTTP or HTTPS URL", path: ["target"] });
        }
      } catch {
        context.addIssue({ code: "custom", message: "Enter a valid HTTP or HTTPS URL", path: ["target"] });
      }
    }
    if (value.monitorType === "tcp" && !value.port) {
      context.addIssue({ code: "custom", message: "TCP monitors require a port", path: ["port"] });
    }
  });

export const servicesRouter = router({
  list: adminProcedure.query(() => db.listServices()),
  get: adminProcedure.input(z.object({ serviceId: z.number().int().positive() })).query(({ input }) => db.getService(input.serviceId)),
  create: adminProcedure.input(serviceInput).mutation(({ ctx, input }) => db.createService(input, ctx.user.id)),
  update: adminProcedure
    .input(z.object({ serviceId: z.number().int().positive(), patch: serviceInput.partial() }))
    .mutation(({ input }) => db.updateService(input.serviceId, input.patch)),
  delete: adminProcedure.input(z.object({ serviceId: z.number().int().positive() })).mutation(async ({ input }) => {
    await db.deleteService(input.serviceId);
    return { success: true };
  }),
  pause: adminProcedure.input(z.object({ serviceId: z.number().int().positive() })).mutation(({ input }) =>
    db.updateService(input.serviceId, { isActive: false }),
  ),
  resume: adminProcedure.input(z.object({ serviceId: z.number().int().positive() })).mutation(({ input }) =>
    db.updateService(input.serviceId, { isActive: true }),
  ),
});
