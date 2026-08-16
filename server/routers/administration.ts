import { z } from "zod";
import * as db from "../db";
import { adminProcedure, ownerProcedure, router } from "../_core/trpc";

const platformSettingsInput = z.object({
  brandName: z.string().trim().min(2).max(120),
  defaultCheckIntervalSeconds: z.number().int().min(30).max(86400),
  publicStatusPageEnabled: z.boolean(),
  alertingEnabled: z.boolean(),
});

export const administrationRouter = router({
  access: router({
    serviceManagement: adminProcedure.query(({ ctx }) => ({
      allowed: true,
      role: ctx.user.role,
    })),
    platformSettings: ownerProcedure.query(({ ctx }) => ({
      allowed: true,
      role: ctx.user.role,
    })),
  }),
  members: router({
    list: ownerProcedure.query(() => db.listUsers()),
    updateRole: ownerProcedure
      .input(z.object({ userId: z.number().int().positive(), role: z.enum(["user", "admin"]) }))
      .mutation(async ({ input }) => {
        await db.updateUserRole(input.userId, input.role);
        return { success: true };
      }),
  }),
  platformSettings: router({
    get: ownerProcedure.query(async () => {
      const settings = await db.getPlatformSettings();
      return (
        settings ?? {
          brandName: "ServiceWatch",
          defaultCheckIntervalSeconds: 300,
          publicStatusPageEnabled: true,
          alertingEnabled: true,
        }
      );
    }),
    update: ownerProcedure.input(platformSettingsInput).mutation(({ ctx, input }) =>
      db.savePlatformSettings({ ...input, lastUpdatedById: ctx.user.id }),
    ),
  }),
});
