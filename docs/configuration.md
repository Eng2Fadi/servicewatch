# Configuration reference

ServiceWatch uses server-side environment variables for external delivery providers. Set these through your hosting provider’s secret manager; do not commit values to the repository.

| Variable | Required for | Example format |
|---|---|---|
| `DATABASE_URL` | Application database | `mysql://USER:PASSWORD@HOST:3306/servicewatch` |
| `RESEND_API_KEY` | Email alerts | Provider API key |
| `RESEND_FROM_EMAIL` | Email alerts | `ServiceWatch <alerts@example.com>` |
| `TELEGRAM_BOT_TOKEN` | Telegram alerts | Bot token from BotFather |
| `TWILIO_ACCOUNT_SID` | WhatsApp alerts | Twilio account identifier |
| `TWILIO_AUTH_TOKEN` | WhatsApp alerts | Twilio authentication token |
| `TWILIO_WHATSAPP_FROM` | WhatsApp alerts | `whatsapp:+15551234567` |

Discord uses an incoming webhook URL stored as an alert-route destination, not as a platform-wide environment variable. The monitor will run without provider credentials; delivery attempts for unconfigured channels will be recorded as failures until the applicable settings are supplied.

## Production deployment assumptions

Deploy the Node application with a managed MySQL/TiDB-compatible database, HTTPS, and server-side secrets. After deployment, the Owner configures the platform-managed heartbeat from the application settings; this creates the trusted recurring invocation of the due-check engine. Autoscaling environments are supported because the monitor does not depend on in-memory timers or workers.
