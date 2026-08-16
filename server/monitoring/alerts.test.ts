import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AlertRoute, Service } from "../../drizzle/schema";
import { sendRouteAlert } from "./alerts";

const fetchMock = vi.fn();

const service = {
  id: 3,
  name: "Payments API",
  monitorType: "http",
  target: "https://status.example.com/health",
  port: null,
  expectedStatusCode: 200,
  timeoutMs: 5000,
} as Service;

function route(channel: AlertRoute["channel"], destination: string): AlertRoute {
  return {
    id: 9,
    name: `${channel} route`,
    channel,
    destination,
    isEnabled: true,
    createdById: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

beforeEach(() => {
  process.env.RESEND_API_KEY = "resend-test";
  process.env.RESEND_FROM_EMAIL = "alerts@example.com";
  process.env.TELEGRAM_BOT_TOKEN = "telegram-test";
  process.env.TWILIO_ACCOUNT_SID = "AC123";
  process.env.TWILIO_AUTH_TOKEN = "twilio-test";
  process.env.TWILIO_WHATSAPP_FROM = "+15550001111";
  process.env.TWILIO_WHATSAPP_CONTENT_SID = "HX123";
  fetchMock.mockResolvedValue(new Response(JSON.stringify({ id: "message-id", sid: "SM123", result: { message_id: 99 } }), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe("sendRouteAlert", () => {
  it.each([
    ["email", "ops@example.com", "https://api.resend.com/emails"],
    ["telegram", "-100123", "https://api.telegram.org/bottelegram-test/sendMessage"],
    ["discord", "https://discord.com/api/webhooks/123/token", "https://discord.com/api/webhooks/123/token?wait=true"],
    ["whatsapp", "+15550002222", "https://api.twilio.com/2010-04-01/Accounts/AC123/Messages.json"],
  ] as const)("delivers a %s incident through its provider adapter", async (channel, destination, endpoint) => {
    await expect(sendRouteAlert(route(channel, destination), service, "down")).resolves.toBeDefined();
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(endpoint);
  });

  it("refuses a non-Discord webhook destination", async () => {
    await expect(sendRouteAlert(route("discord", "https://example.com/hook"), service, "down")).rejects.toThrow(/Discord destination/i);
  });
});
