import type { AlertRoute, Service } from "../../drizzle/schema";
import * as db from "../db";

type AlertEvent = "down" | "recovered";

type DeliveryResult = { providerMessageId?: string };

function requiredEnvironment(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not configured`);
  return value;
}

function alertContent(service: Service, eventType: AlertEvent) {
  const isRecovery = eventType === "recovered";
  const title = isRecovery ? `${service.name} recovered` : `${service.name} is down`;
  const detail = isRecovery
    ? `ServiceWatch confirmed recovery for ${service.name}.`
    : `ServiceWatch could not reach ${service.name}.`;
  const target = service.monitorType === "tcp" ? `${service.target}:${service.port}` : service.target;
  return {
    title,
    text: `${detail}\n\nTarget: ${target}\nType: ${service.monitorType.toUpperCase()}\nStatus: ${isRecovery ? "Operational" : "Incident detected"}`,
  };
}

async function readError(response: Response) {
  const body = await response.text();
  return `${response.status} ${body.slice(0, 500)}`;
}

async function sendEmail(destination: string, title: string, text: string): Promise<DeliveryResult> {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${requiredEnvironment("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: requiredEnvironment("RESEND_FROM_EMAIL"), to: [destination], subject: title, text }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`Email delivery failed: ${await readError(response)}`);
  const body = (await response.json()) as { id?: string };
  return { providerMessageId: body.id };
}

async function sendTelegram(destination: string, text: string): Promise<DeliveryResult> {
  const token = requiredEnvironment("TELEGRAM_BOT_TOKEN");
  const response = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: destination, text }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`Telegram delivery failed: ${await readError(response)}`);
  const body = (await response.json()) as { result?: { message_id?: number } };
  return { providerMessageId: body.result?.message_id?.toString() };
}

async function sendDiscord(destination: string, text: string): Promise<DeliveryResult> {
  const url = new URL(destination);
  const isDiscordWebhook = ["discord.com", "discordapp.com"].includes(url.hostname) && url.pathname.startsWith("/api/webhooks/");
  if (url.protocol !== "https:" || !isDiscordWebhook) throw new Error("Discord destination must be an HTTPS Discord incoming webhook URL");
  url.searchParams.set("wait", "true");
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content: text, allowed_mentions: { parse: [] } }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`Discord delivery failed: ${await readError(response)}`);
  const body = (await response.json()) as { id?: string };
  return { providerMessageId: body.id };
}

async function sendWhatsApp(destination: string, title: string, text: string): Promise<DeliveryResult> {
  const accountSid = requiredEnvironment("TWILIO_ACCOUNT_SID");
  const authToken = requiredEnvironment("TWILIO_AUTH_TOKEN");
  const sender = requiredEnvironment("TWILIO_WHATSAPP_FROM").replace(/^whatsapp:/, "");
  const contentSid = requiredEnvironment("TWILIO_WHATSAPP_CONTENT_SID");
  const recipient = destination.replace(/^whatsapp:/, "");
  const body = new URLSearchParams({
    To: `whatsapp:${recipient}`,
    From: `whatsapp:${sender}`,
    ContentSid: contentSid,
    ContentVariables: JSON.stringify({ "1": title, "2": text }),
  });
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`WhatsApp delivery failed: ${await readError(response)}`);
  const responseBody = (await response.json()) as { sid?: string };
  return { providerMessageId: responseBody.sid };
}

export async function sendRouteAlert(route: AlertRoute, service: Service, eventType: AlertEvent) {
  const { title, text } = alertContent(service, eventType);
  if (route.channel === "email") return sendEmail(route.destination, title, text);
  if (route.channel === "telegram") return sendTelegram(route.destination, `${title}\n\n${text}`);
  if (route.channel === "discord") return sendDiscord(route.destination, `**${title}**\n${text}`);
  return sendWhatsApp(route.destination, title, text);
}

export async function dispatchIncidentAlerts(service: Service, eventType: AlertEvent, incidentId?: number) {
  const settings = await db.getPlatformSettings();
  if (settings && !settings.alertingEnabled) return [];
  const routes = await db.getAlertRoutesForService(service.id, eventType);
  const deliveries: Array<{ routeId: number; delivered: boolean; errorMessage?: string }> = [];

  for (const { route } of routes) {
    const deliveryId = await db.createNotificationDelivery({
      serviceId: service.id,
      incidentId,
      alertRouteId: route.id,
      eventType,
    });
    try {
      const result = await sendRouteAlert(route, service, eventType);
      await db.completeNotificationDelivery(deliveryId, result);
      deliveries.push({ routeId: route.id, delivered: true });
    } catch (error) {
      const message = error instanceof Error ? error.message.slice(0, 500) : "Unknown delivery failure";
      await db.completeNotificationDelivery(deliveryId, { errorMessage: message });
      deliveries.push({ routeId: route.id, delivered: false, errorMessage: message });
    }
  }
  return deliveries;
}
