import {
  boolean,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin", "owner"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export const services = mysqlTable(
  "services",
  {
    id: int("id").autoincrement().primaryKey(),
    name: varchar("name", { length: 120 }).notNull(),
    description: text("description"),
    monitorType: mysqlEnum("monitorType", ["http", "tcp"]).notNull(),
    target: varchar("target", { length: 2048 }).notNull(),
    port: int("port"),
    expectedStatusCode: int("expectedStatusCode").default(200),
    checkIntervalSeconds: int("checkIntervalSeconds").default(300).notNull(),
    timeoutMs: int("timeoutMs").default(10000).notNull(),
    state: mysqlEnum("state", ["pending", "up", "down", "paused"]).default("pending").notNull(),
    isActive: boolean("isActive").default(true).notNull(),
    isPublic: boolean("isPublic").default(true).notNull(),
    lastCheckedAt: timestamp("lastCheckedAt"),
    nextCheckAt: timestamp("nextCheckAt"),
    lastResponseTimeMs: int("lastResponseTimeMs"),
    createdById: int("createdById").notNull().references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [
    index("services_due_idx").on(table.isActive, table.nextCheckAt),
    index("services_state_idx").on(table.state),
    index("services_created_by_idx").on(table.createdById),
  ]
);

export const checkResults = mysqlTable(
  "check_results",
  {
    id: int("id").autoincrement().primaryKey(),
    serviceId: int("serviceId").notNull().references(() => services.id, { onDelete: "cascade" }),
    state: mysqlEnum("state", ["up", "down"]).notNull(),
    responseTimeMs: int("responseTimeMs"),
    statusCode: int("statusCode"),
    errorMessage: text("errorMessage"),
    checkedAt: timestamp("checkedAt").defaultNow().notNull(),
  },
  table => [
    index("check_results_service_checked_idx").on(table.serviceId, table.checkedAt),
    index("check_results_state_idx").on(table.state),
  ]
);

export const incidents = mysqlTable(
  "incidents",
  {
    id: int("id").autoincrement().primaryKey(),
    serviceId: int("serviceId").notNull().references(() => services.id, { onDelete: "cascade" }),
    state: mysqlEnum("state", ["open", "resolved"]).default("open").notNull(),
    startedAt: timestamp("startedAt").defaultNow().notNull(),
    resolvedAt: timestamp("resolvedAt"),
    durationMs: int("durationMs"),
    triggerMessage: text("triggerMessage"),
    recoveryMessage: text("recoveryMessage"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [
    index("incidents_service_state_idx").on(table.serviceId, table.state),
    index("incidents_started_idx").on(table.startedAt),
  ]
);

export const alertRoutes = mysqlTable(
  "alert_routes",
  {
    id: int("id").autoincrement().primaryKey(),
    name: varchar("name", { length: 120 }).notNull(),
    channel: mysqlEnum("channel", ["email", "telegram", "discord", "whatsapp"]).notNull(),
    destination: varchar("destination", { length: 2048 }).notNull(),
    isEnabled: boolean("isEnabled").default(true).notNull(),
    createdById: int("createdById").notNull().references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [index("alert_routes_created_by_idx").on(table.createdById)]
);

export const serviceAlertRoutes = mysqlTable(
  "service_alert_routes",
  {
    id: int("id").autoincrement().primaryKey(),
    serviceId: int("serviceId").notNull().references(() => services.id, { onDelete: "cascade" }),
    alertRouteId: int("alertRouteId").notNull().references(() => alertRoutes.id, { onDelete: "cascade" }),
    notifyOnDown: boolean("notifyOnDown").default(true).notNull(),
    notifyOnRecovery: boolean("notifyOnRecovery").default(true).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [
    uniqueIndex("service_alert_route_unique").on(table.serviceId, table.alertRouteId),
    index("service_alert_routes_service_idx").on(table.serviceId),
  ]
);

export const notificationDeliveries = mysqlTable(
  "notification_deliveries",
  {
    id: int("id").autoincrement().primaryKey(),
    serviceId: int("serviceId").notNull().references(() => services.id, { onDelete: "cascade" }),
    incidentId: int("incidentId").references(() => incidents.id, { onDelete: "set null" }),
    alertRouteId: int("alertRouteId").notNull().references(() => alertRoutes.id, { onDelete: "cascade" }),
    eventType: mysqlEnum("eventType", ["down", "recovered", "manual_test"]).notNull(),
    deliveryState: mysqlEnum("deliveryState", ["queued", "sent", "failed"]).default("queued").notNull(),
    providerMessageId: varchar("providerMessageId", { length: 255 }),
    errorMessage: text("errorMessage"),
    attemptedAt: timestamp("attemptedAt").defaultNow().notNull(),
    deliveredAt: timestamp("deliveredAt"),
  },
  table => [
    index("notification_deliveries_service_idx").on(table.serviceId, table.attemptedAt),
    index("notification_deliveries_incident_idx").on(table.incidentId),
  ]
);

export const statusPages = mysqlTable(
  "status_pages",
  {
    id: int("id").autoincrement().primaryKey(),
    slug: varchar("slug", { length: 64 }).notNull(),
    title: varchar("title", { length: 120 }).notNull(),
    description: text("description"),
    isEnabled: boolean("isEnabled").default(true).notNull(),
    createdById: int("createdById").notNull().references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [uniqueIndex("status_pages_slug_unique").on(table.slug)]
);

export const statusPageServices = mysqlTable(
  "status_page_services",
  {
    id: int("id").autoincrement().primaryKey(),
    statusPageId: int("statusPageId").notNull().references(() => statusPages.id, { onDelete: "cascade" }),
    serviceId: int("serviceId").notNull().references(() => services.id, { onDelete: "cascade" }),
    displayOrder: int("displayOrder").default(0).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [
    uniqueIndex("status_page_service_unique").on(table.statusPageId, table.serviceId),
    index("status_page_services_page_idx").on(table.statusPageId, table.displayOrder),
  ]
);

export const monitoringRuntime = mysqlTable("monitoring_runtime", {
  id: int("id").autoincrement().primaryKey(),
  scheduleCronTaskUid: varchar("scheduleCronTaskUid", { length: 65 }),
  cronExpression: varchar("cronExpression", { length: 128 }).default("0 * * * * *").notNull(),
  isEnabled: boolean("isEnabled").default(false).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const platformSettings = mysqlTable("platform_settings", {
  id: int("id").autoincrement().primaryKey(),
  brandName: varchar("brandName", { length: 120 }).default("ServiceWatch").notNull(),
  defaultCheckIntervalSeconds: int("defaultCheckIntervalSeconds").default(300).notNull(),
  publicStatusPageEnabled: boolean("publicStatusPageEnabled").default(true).notNull(),
  alertingEnabled: boolean("alertingEnabled").default(true).notNull(),
  lastUpdatedById: int("lastUpdatedById").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type Service = typeof services.$inferSelect;
export type CheckResult = typeof checkResults.$inferSelect;
export type Incident = typeof incidents.$inferSelect;
export type AlertRoute = typeof alertRoutes.$inferSelect;
export type StatusPage = typeof statusPages.$inferSelect;
