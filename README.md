# ServiceWatch

**ServiceWatch** is an Arabic-first, open-source uptime monitoring platform for HTTP/HTTPS endpoints and TCP ports. It includes a polished web dashboard, a public status page, incident history, a CLI, periodic checks, and configurable Email, Telegram, Discord, and WhatsApp alerts.

## Capabilities

| Area | Included functionality |
|---|---|
| Monitoring | HTTP/HTTPS status-code and latency checks; TCP port reachability checks |
| Operations | Per-service intervals, manual checks, pause/resume, uptime metrics, response-time history, and incident recovery tracking |
| Alerts | Per-service routing to Email, Telegram, Discord, and WhatsApp through Twilio |
| Access | Manus OAuth authentication; Owner-only platform settings and Admin service management |
| Public visibility | Shareable, unauthenticated public status pages |
| Automation | Authenticated platform-managed heartbeat callback; no unsafe in-process timers |
| CLI | Add a service, manually trigger a check, and list service status |

## Architecture

The project uses React, TypeScript, Tailwind CSS, Express, tRPC, Drizzle ORM, and MySQL/TiDB. Check execution and alert delivery run server-side. Scheduled execution is performed through the managed heartbeat API, whose trusted callback is protected from arbitrary callers.

> The monitor intentionally blocks private, loopback, link-local, and reserved network targets. This mitigates server-side request forgery when users define targets.

## Quick start

```bash
pnpm install
pnpm db:push
pnpm dev
```

Sign in, add a monitor in **الخدمات والفحوصات**, then use **الإعدادات** as the Owner to configure the recurring run schedule. The platform can be explored without alert credentials; delivery is enabled only when the relevant provider settings are supplied.

## Alert providers

Provider credentials are **platform-level server secrets**. Destination values are configured per alert route and bound to individual services.

| Channel | Required environment variables | Destination example |
|---|---|---|
| Email (Resend) | `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | `oncall@example.com` |
| Telegram | `TELEGRAM_BOT_TOKEN` | Chat ID such as `-100123456` |
| Discord | none | A Discord incoming-webhook URL |
| WhatsApp (Twilio) | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM` | E.164 number, for example `+15551234567` |

Review [the configuration reference](docs/configuration.md) before configuring deployment secrets. Never commit real secrets, webhook URLs, or provider tokens. WhatsApp recipients must satisfy Twilio’s opt-in and template requirements.

## CLI

```bash
pnpm cli status
pnpm cli add --name "Public API" --target "https://api.example.com/health" --type http --interval 300
pnpm cli add --name "Database TCP" --target "db.example.com" --type tcp --port 5432
pnpm cli check --service-id 1
```

## Security and roles

Administrators can manage monitors, alert routes, status pages, and execute checks. The Owner also controls global platform settings and Admin assignments. The Owner role cannot be reassigned through the application API. Review [SECURITY.md](SECURITY.md) before deploying publicly.

## Development

```bash
pnpm check
pnpm test
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for contribution expectations and [docs/provider-integration-notes.md](docs/provider-integration-notes.md) for provider implementation notes.

## License

Distributed under the [MIT License](LICENSE).
