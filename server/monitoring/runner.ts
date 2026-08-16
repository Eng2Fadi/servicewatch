import type { Service } from "../../drizzle/schema";
import * as db from "../db";
import { dispatchIncidentAlerts } from "./alerts";
import { performMonitoringCheck } from "./checker";

export async function runServiceCheck(service: Service) {
  const outcome = await performMonitoringCheck(service);
  const transition = await db.recordMonitoringOutcome(service, outcome);
  const deliveries = transition.eventType
    ? await dispatchIncidentAlerts(service, transition.eventType, transition.incidentId)
    : [];
  return { serviceId: service.id, serviceName: service.name, outcome, transition, deliveries };
}

export async function runDueServiceChecks(now = new Date()) {
  const dueServices = await db.findDueServices(now);
  const batches = dueServices.slice(0, 50).map(async service => {
    const claimed = await db.claimServiceForCheck(service.id, now);
    if (!claimed) return { serviceId: service.id, skipped: "already-claimed" as const };
    return runServiceCheck(service);
  });
  const settled = await Promise.allSettled(batches);
  const failures = settled.filter(item => item.status === "rejected");
  return {
    due: dueServices.length,
    processed: settled.length - failures.length,
    failed: failures.length,
    results: settled.map(item => (item.status === "fulfilled" ? item.value : { error: String(item.reason) })),
  };
}
