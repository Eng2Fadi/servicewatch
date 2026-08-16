import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { administrationRouter } from "./routers/administration";
import { alertsRouter } from "./routers/alerts";
import { dashboardRouter, statusPagesRouter } from "./routers/dashboard";
import { monitoringRouter } from "./routers/monitoring";
import { servicesRouter } from "./routers/services";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  administration: administrationRouter,
  alerts: alertsRouter,
  dashboard: dashboardRouter,
  monitoring: monitoringRouter,
  services: servicesRouter,
  statusPages: statusPagesRouter,
});

export type AppRouter = typeof appRouter;
