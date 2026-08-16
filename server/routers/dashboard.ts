import { z } from "zod";
import * as db from "../db";
import { adminProcedure, publicProcedure, router } from "../_core/trpc";

export const dashboardRouter = router({
  overview: adminProcedure
    .input(z.object({ windowHours: z.number().int().min(1).max(720).default(24) }).optional())
    .query(({ input }) => db.getDashboardOverview(new Date(Date.now() - (input?.windowHours ?? 24) * 60 * 60 * 1000))),
  serviceHistory: adminProcedure
    .input(z.object({ serviceId: z.number().int().positive(), windowHours: z.number().int().min(1).max(2160).default(168) }))
    .query(({ input }) => db.getServiceHistory(input.serviceId, new Date(Date.now() - input.windowHours * 60 * 60 * 1000))),
  incidents: adminProcedure.query(() => db.listRecentIncidents(100)),
});

const statusPageInput = z.object({
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{3,80}$/, "Use lowercase letters, numbers, and hyphens"),
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000).nullable().optional(),
  isEnabled: z.boolean(),
});

export const statusPagesRouter = router({
  list: adminProcedure.query(() => db.listStatusPages()),
  create: adminProcedure.input(statusPageInput).mutation(({ ctx, input }) => db.createStatusPage(input, ctx.user.id)),
  update: adminProcedure
    .input(z.object({ statusPageId: z.number().int().positive(), patch: statusPageInput.partial() }))
    .mutation(({ input }) => db.updateStatusPage(input.statusPageId, input.patch)),
  delete: adminProcedure.input(z.object({ statusPageId: z.number().int().positive() })).mutation(async ({ input }) => {
    await db.deleteStatusPage(input.statusPageId);
    return { success: true };
  }),
  setServices: adminProcedure
    .input(z.object({ statusPageId: z.number().int().positive(), serviceIds: z.array(z.number().int().positive()).max(100) }))
    .mutation(async ({ input }) => {
      if (new Set(input.serviceIds).size !== input.serviceIds.length) throw new Error("A service can only appear once on a status page");
      await db.setStatusPageServices(input.statusPageId, input.serviceIds);
      return { success: true };
    }),
  publicBySlug: publicProcedure.input(z.object({ slug: z.string().trim().toLowerCase() })).query(async ({ input }) => {
    const page = await db.getPublicStatusPage(input.slug);
    if (!page) return null;
    const from = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    const serviceHistory = await Promise.all(
      page.services.map(async item => ({ serviceId: item.service.id, ...(await db.getServiceHistory(item.service.id, from)) })),
    );
    return { ...page, serviceHistory };
  }),
});
