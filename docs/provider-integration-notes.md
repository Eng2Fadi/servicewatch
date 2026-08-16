# Provider Integration Notes

These implementation notes capture provider-specific constraints that affect the alert adapters. They are intentionally kept separate from application configuration, which is stored securely at runtime.

| Channel | Delivery approach | Required configuration | Important constraint |
|---|---|---|---|
| Email | A transactional-email HTTP provider adapter | Provider API key and verified sender address | Credentials remain server-only. |
| Telegram | Telegram Bot API adapter | Bot token and chat ID | The Bot API is HTTP-based; ServiceWatch will use its `sendMessage` method to deliver an alert to the configured chat. |
| Discord | Incoming-webhook adapter | Per-route Discord webhook URL | Incoming webhooks are channel-specific HTTP endpoints and can receive a JSON message payload. |
| WhatsApp | Twilio Programmable Messaging adapter | Account SID, Auth Token, WhatsApp-enabled sender or Messaging Service, recipient number | WhatsApp recipients require explicit opt-in. Outbound notification templates are required outside an active service window. |

## Delivery Observability

Twilio supports an optional status callback URL for outbound WhatsApp messages. ServiceWatch will store the provider response for each notification attempt and can later add a callback endpoint for full delivery-state tracking.

## Sources

1. [Twilio WhatsApp Business Platform API overview](https://www.twilio.com/docs/whatsapp/api)
2. [Discord Webhook Resource reference](https://docs.discord.com/developers/resources/webhook)
3. [Telegram Bot API](https://core.telegram.org/bots/api)
