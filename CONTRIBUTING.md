# Contributing to ServiceWatch

Thank you for contributing. Please open an issue before undertaking large changes, keep pull requests focused, and avoid including provider credentials, webhook URLs, or real production targets in code, tests, and screenshots.

Before submitting a pull request, run:

```bash
pnpm check
pnpm test
```

New monitoring, alerting, and authorization paths require Vitest coverage. Preserve the SSRF target policy in the monitor checker and use parameterized database access through Drizzle.
