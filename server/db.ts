import {
  and,
  asc,
  desc,
  eq,
  gte,
  isNull,
  lte,
} from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  alertRoutes,
  checkResults,
  incidents,
  InsertUser,
  monitoringRuntime,
  notificationDeliveries,
  platformSettings,
  serviceAlertRoutes,
  services,
  statusPages,
  statusPageServices,
  users,
} from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

async function requireDb() {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  return db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  const textFields = ["name", "email", "loginMethod"] as const;

  for (const field of textFields) {
    if (user[field] !== undefined) {
      const normalized = user[field] ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    }
  }

  if (user.lastSignedIn !== undefined) {
    values.lastSignedIn = user.lastSignedIn;
    updateSet.lastSignedIn = user.lastSignedIn;
  } else {
    values.lastSignedIn = new Date();
    updateSet.lastSignedIn = values.lastSignedIn;
  }

  if (user.openId === ENV.ownerOpenId) {
    values.role = "owner";
    updateSet.role = "owner";
  } else if (user.role !== undefined) {
    values.role = user.role;
    updateSet.role = user.role;
  }

  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  return (await db.select().from(users).where(eq(users.openId, openId)).limit(1))[0];
}

export async function listUsers() {
  const db = await requireDb();
  return db.select().from(users).orderBy(asc(users.name), asc(users.email));
}

export async function updateUserRole(userId: number, role: "user" | "admin" | "owner") {
  const db = await requireDb();
  const targetUser = (await db.select().from(users).where(eq(users.id, userId)).limit(1))[0];
  if (role === "owner" || targetUser?.openId === ENV.ownerOpenId) {
    throw new Error("The designated Owner role cannot be changed through member management");
  }
  await db.update(users).set({ role }).where(eq(users.id, userId));
}

export type ServiceInput = {
  name: string;
  description?: string | null;
  monitorType: "http" | "tcp";
  target: string;
  port?: number | null;
  expectedStatusCode?: number | null;
  checkIntervalSeconds: number;
  timeoutMs: number;
  isActive: boolean;
  isPublic: boolean;
};

export async function createService(input: ServiceInput, createdById: number) {
  const db = await requireDb();
  const nextCheckAt = input.isActive ? new Date() : null;
  const insert = await db.insert(services).values({
    ...input,
    state: input.isActive ? "pending" : "paused",
    nextCheckAt,
    createdById,
  });
  return (await db.select().from(services).where(eq(services.id, Number(insert[0].insertId))).limit(1))[0];
}

export async function listServices() {
  const db = await requireDb();
  return db.select().from(services).orderBy(asc(services.name));
}

export async function getService(serviceId: number) {
  const db = await requireDb();
  return (await db.select().from(services).where(eq(services.id, serviceId)).limit(1))[0];
}

export async function updateService(serviceId: number, input: Partial<ServiceInput>) {
  const db = await requireDb();
  const changes: Partial<typeof services.$inferInsert> = { ...input };
  if (input.isActive !== undefined) {
    changes.state = input.isActive ? "pending" : "paused";
    changes.nextCheckAt = input.isActive ? new Date() : null;
  }
  await db.update(services).set(changes).where(eq(services.id, serviceId));
  return getService(serviceId);
}

export async function deleteService(serviceId: number) {
  const db = await requireDb();
  await db.delete(services).where(eq(services.id, serviceId));
}

export async function findDueServices(now = new Date()) {
  const db = await requireDb();
  return db
    .select()
    .from(services)
    .where(and(eq(services.isActive, true), lte(services.nextCheckAt, now)))
    .orderBy(asc(services.nextCheckAt));
}

export async function claimServiceForCheck(serviceId: number, claimedAt = new Date()) {
  const db = await requireDb();
  const leaseExpiresAt = new Date(claimedAt.getTime() + 120_000);
  const result = await db
    .update(services)
    .set({ nextCheckAt: leaseExpiresAt })
    .where(and(eq(services.id, serviceId), eq(services.isActive, true), lte(services.nextCheckAt, claimedAt)));
  return Number(result[0].affectedRows) > 0;
}

export type MonitoringOutcome = {
  state: "up" | "down";
  responseTimeMs?: number | null;
  statusCode?: number | null;
  errorMessage?: string | null;
};

export async function recordMonitoringOutcome(
  service: typeof services.$inferSelect,
  outcome: MonitoringOutcome,
  checkedAt = new Date(),
) {
  const db = await requireDb();
  const previousState = service.state;
  const nextCheckAt = new Date(checkedAt.getTime() + service.checkIntervalSeconds * 1000);

  await db.insert(checkResults).values({
    serviceId: service.id,
    state: outcome.state,
    responseTimeMs: outcome.responseTimeMs ?? null,
    statusCode: outcome.statusCode ?? null,
    errorMessage: outcome.errorMessage ?? null,
    checkedAt,
  });

  let incidentId: number | undefined;
  let eventType: "down" | "recovered" | undefined;

  if (service.isActive && outcome.state === "down" && previousState !== "down") {
    const incidentInsert = await db.insert(incidents).values({
      serviceId: service.id,
      state: "open",
      startedAt: checkedAt,
      triggerMessage: outcome.errorMessage ?? `Monitoring check failed for ${service.name}`,
    });
    incidentId = Number(incidentInsert[0].insertId);
    eventType = "down";
  }

  if (service.isActive && outcome.state === "up" && previousState === "down") {
    const openIncident = (
      await db
        .select()
        .from(incidents)
        .where(and(eq(incidents.serviceId, service.id), eq(incidents.state, "open")))
        .orderBy(desc(incidents.startedAt))
        .limit(1)
    )[0];

    if (openIncident) {
      incidentId = openIncident.id;
      await db
        .update(incidents)
        .set({
          state: "resolved",
          resolvedAt: checkedAt,
          durationMs: Math.max(0, checkedAt.getTime() - openIncident.startedAt.getTime()),
          recoveryMessage: `Monitoring check recovered for ${service.name}`,
        })
        .where(eq(incidents.id, openIncident.id));
    }
    eventType = "recovered";
  }

  await db
    .update(services)
    .set({
      state: service.isActive ? outcome.state : "paused",
      lastCheckedAt: checkedAt,
      nextCheckAt,
      lastResponseTimeMs: outcome.responseTimeMs ?? null,
    })
    .where(eq(services.id, service.id));

  return { incidentId, eventType, nextCheckAt };
}

export async function getServiceHistory(serviceId: number, from: Date) {
  const db = await requireDb();
  const [results, serviceIncidents] = await Promise.all([
    db
      .select()
      .from(checkResults)
      .where(and(eq(checkResults.serviceId, serviceId), gte(checkResults.checkedAt, from)))
      .orderBy(asc(checkResults.checkedAt)),
    db
      .select()
      .from(incidents)
      .where(eq(incidents.serviceId, serviceId))
      .orderBy(desc(incidents.startedAt)),
  ]);
  return { results, incidents: serviceIncidents };
}

export async function getDashboardOverview(windowStart = new Date(Date.now() - 24 * 60 * 60 * 1000)) {
  const db = await requireDb();
  const [allServices, recentResults, recentIncidents] = await Promise.all([
    db.select().from(services).orderBy(asc(services.name)),
    db.select().from(checkResults).where(gte(checkResults.checkedAt, windowStart)).orderBy(asc(checkResults.checkedAt)),
    listRecentIncidents(20),
  ]);

  const resultsByService = new Map<number, typeof recentResults>();
  for (const result of recentResults) {
    const entries = resultsByService.get(result.serviceId) ?? [];
    entries.push(result);
    resultsByService.set(result.serviceId, entries);
  }

  const serviceMetrics = allServices.map(service => {
    const results = resultsByService.get(service.id) ?? [];
    const successful = results.filter(result => result.state === "up");
    const responseSamples = successful.filter(result => result.responseTimeMs !== null);
    return {
      service,
      checksInWindow: results.length,
      uptimePercent: results.length === 0 ? null : Number(((successful.length / results.length) * 100).toFixed(2)),
      averageResponseTimeMs:
        responseSamples.length === 0
          ? null
          : Math.round(responseSamples.reduce((total, result) => total + (result.responseTimeMs ?? 0), 0) / responseSamples.length),
      history: results.slice(-40).map(result => ({ state: result.state, checkedAt: result.checkedAt, responseTimeMs: result.responseTimeMs })),
    };
  });

  const activeServices = allServices.filter(service => service.isActive);
  const monitoredResults = recentResults.filter(result => activeServices.some(service => service.id === result.serviceId));
  const upResults = monitoredResults.filter(result => result.state === "up");
  const responseSamples = upResults.filter(result => result.responseTimeMs !== null);
  return {
    generatedAt: new Date(),
    windowStart,
    summary: {
      totalServices: allServices.length,
      activeServices: activeServices.length,
      healthyServices: activeServices.filter(service => service.state === "up").length,
      downServices: activeServices.filter(service => service.state === "down").length,
      overallUptimePercent:
        monitoredResults.length === 0 ? null : Number(((upResults.length / monitoredResults.length) * 100).toFixed(2)),
      averageResponseTimeMs:
        responseSamples.length === 0
          ? null
          : Math.round(responseSamples.reduce((total, result) => total + (result.responseTimeMs ?? 0), 0) / responseSamples.length),
    },
    services: serviceMetrics,
    incidents: recentIncidents,
  };
}

export async function listRecentIncidents(limit = 50) {
  const db = await requireDb();
  return db
    .select({ incident: incidents, service: services })
    .from(incidents)
    .innerJoin(services, eq(incidents.serviceId, services.id))
    .orderBy(desc(incidents.startedAt))
    .limit(limit);
}

export type AlertRouteInput = {
  name: string;
  channel: "email" | "telegram" | "discord" | "whatsapp";
  destination: string;
  isEnabled: boolean;
};

export async function listAlertRoutes() {
  const db = await requireDb();
  return db.select().from(alertRoutes).orderBy(asc(alertRoutes.name));
}

export async function createAlertRoute(input: AlertRouteInput, createdById: number) {
  const db = await requireDb();
  const insert = await db.insert(alertRoutes).values({ ...input, createdById });
  return (await db.select().from(alertRoutes).where(eq(alertRoutes.id, Number(insert[0].insertId))).limit(1))[0];
}

export async function updateAlertRoute(routeId: number, input: Partial<AlertRouteInput>) {
  const db = await requireDb();
  await db.update(alertRoutes).set(input).where(eq(alertRoutes.id, routeId));
  return (await db.select().from(alertRoutes).where(eq(alertRoutes.id, routeId)).limit(1))[0];
}

export async function deleteAlertRoute(routeId: number) {
  const db = await requireDb();
  await db.delete(alertRoutes).where(eq(alertRoutes.id, routeId));
}

export async function setServiceAlertRoutes(
  serviceId: number,
  routeIds: number[],
  notifyOnDown: boolean,
  notifyOnRecovery: boolean,
) {
  const db = await requireDb();
  await db.delete(serviceAlertRoutes).where(eq(serviceAlertRoutes.serviceId, serviceId));
  if (routeIds.length > 0) {
    await db.insert(serviceAlertRoutes).values(
      routeIds.map(alertRouteId => ({ serviceId, alertRouteId, notifyOnDown, notifyOnRecovery })),
    );
  }
}

export async function getServiceAlertRouteBindings(serviceId: number) {
  const db = await requireDb();
  return db
    .select({ route: alertRoutes, binding: serviceAlertRoutes })
    .from(serviceAlertRoutes)
    .innerJoin(alertRoutes, eq(serviceAlertRoutes.alertRouteId, alertRoutes.id))
    .where(eq(serviceAlertRoutes.serviceId, serviceId))
    .orderBy(asc(alertRoutes.name));
}

export async function getAlertRoutesForService(serviceId: number, eventType: "down" | "recovered") {
  const db = await requireDb();
  const routes = await db
    .select({ route: alertRoutes, binding: serviceAlertRoutes })
    .from(serviceAlertRoutes)
    .innerJoin(alertRoutes, eq(serviceAlertRoutes.alertRouteId, alertRoutes.id))
    .where(and(eq(serviceAlertRoutes.serviceId, serviceId), eq(alertRoutes.isEnabled, true)));
  return routes.filter(item => (eventType === "down" ? item.binding.notifyOnDown : item.binding.notifyOnRecovery));
}

export async function createNotificationDelivery(input: {
  serviceId: number;
  incidentId?: number;
  alertRouteId: number;
  eventType: "down" | "recovered" | "manual_test";
}) {
  const db = await requireDb();
  const insert = await db.insert(notificationDeliveries).values({ ...input, incidentId: input.incidentId ?? null });
  return Number(insert[0].insertId);
}

export async function completeNotificationDelivery(
  deliveryId: number,
  result: { providerMessageId?: string; errorMessage?: string },
) {
  const db = await requireDb();
  const success = !result.errorMessage;
  await db
    .update(notificationDeliveries)
    .set({
      deliveryState: success ? "sent" : "failed",
      providerMessageId: result.providerMessageId ?? null,
      errorMessage: result.errorMessage ?? null,
      deliveredAt: success ? new Date() : null,
    })
    .where(eq(notificationDeliveries.id, deliveryId));
}

export type StatusPageInput = {
  slug: string;
  title: string;
  description?: string | null;
  isEnabled: boolean;
};

export async function listStatusPages() {
  const db = await requireDb();
  return db.select().from(statusPages).orderBy(asc(statusPages.title));
}

export async function createStatusPage(input: StatusPageInput, createdById: number) {
  const db = await requireDb();
  const insert = await db.insert(statusPages).values({ ...input, createdById });
  return (await db.select().from(statusPages).where(eq(statusPages.id, Number(insert[0].insertId))).limit(1))[0];
}

export async function updateStatusPage(statusPageId: number, input: Partial<StatusPageInput>) {
  const db = await requireDb();
  await db.update(statusPages).set(input).where(eq(statusPages.id, statusPageId));
  return (await db.select().from(statusPages).where(eq(statusPages.id, statusPageId)).limit(1))[0];
}

export async function deleteStatusPage(statusPageId: number) {
  const db = await requireDb();
  await db.delete(statusPages).where(eq(statusPages.id, statusPageId));
}

export async function setStatusPageServices(statusPageId: number, serviceIds: number[]) {
  const db = await requireDb();
  await db.delete(statusPageServices).where(eq(statusPageServices.statusPageId, statusPageId));
  if (serviceIds.length > 0) {
    await db.insert(statusPageServices).values(
      serviceIds.map((serviceId, displayOrder) => ({ statusPageId, serviceId, displayOrder })),
    );
  }
}

export async function getPublicStatusPage(slug: string) {
  const db = await requireDb();
  const page = (
    await db
      .select()
      .from(statusPages)
      .where(and(eq(statusPages.slug, slug), eq(statusPages.isEnabled, true)))
      .limit(1)
  )[0];
  if (!page) return undefined;

  const pageServices = await db
    .select({ service: services, displayOrder: statusPageServices.displayOrder })
    .from(statusPageServices)
    .innerJoin(services, eq(statusPageServices.serviceId, services.id))
    .where(and(eq(statusPageServices.statusPageId, page.id), eq(services.isPublic, true)))
    .orderBy(asc(statusPageServices.displayOrder), asc(services.name));
  return { page, services: pageServices };
}

export async function getMonitoringRuntime() {
  const db = await requireDb();
  return (await db.select().from(monitoringRuntime).orderBy(asc(monitoringRuntime.id)).limit(1))[0];
}

export async function saveMonitoringRuntime(input: {
  scheduleCronTaskUid?: string | null;
  cronExpression: string;
  isEnabled: boolean;
}) {
  const db = await requireDb();
  const existing = await getMonitoringRuntime();
  if (existing) {
    await db.update(monitoringRuntime).set(input).where(eq(monitoringRuntime.id, existing.id));
    return { ...existing, ...input };
  }
  const insert = await db.insert(monitoringRuntime).values(input);
  return (await db.select().from(monitoringRuntime).where(eq(monitoringRuntime.id, Number(insert[0].insertId))).limit(1))[0];
}

export async function getPlatformSettings() {
  const db = await requireDb();
  return (await db.select().from(platformSettings).orderBy(asc(platformSettings.id)).limit(1))[0];
}

export async function savePlatformSettings(input: {
  brandName: string;
  defaultCheckIntervalSeconds: number;
  publicStatusPageEnabled: boolean;
  alertingEnabled: boolean;
  lastUpdatedById: number;
}) {
  const db = await requireDb();
  const existing = await getPlatformSettings();
  if (existing) {
    await db.update(platformSettings).set(input).where(eq(platformSettings.id, existing.id));
    return { ...existing, ...input };
  }
  const insert = await db.insert(platformSettings).values(input);
  return (await db.select().from(platformSettings).where(eq(platformSettings.id, Number(insert[0].insertId))).limit(1))[0];
}

export async function findActiveIncident(serviceId: number) {
  const db = await requireDb();
  return (
    await db
      .select()
      .from(incidents)
      .where(and(eq(incidents.serviceId, serviceId), eq(incidents.state, "open"), isNull(incidents.resolvedAt)))
      .limit(1)
  )[0];
}
