# Mugunghwa-App

Korean restaurant ordering and close-day app (무궁화 발주).

## Vercel environment variables

Set these in the Vercel project (Production / Preview). Do **not** put real passcodes in the repo.

| Name | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | Neon / Postgres connection string |
| `BETTER_AUTH_SECRET` | yes (with DB) | Signs desk / device cookies |
| `ORDERS_OWNER_PIN` | yes | Headquarter + Invoice passcode |
| `ORDERS_OPERATION_PIN` | recommended | Operation desk passcode only. If unset, Operation still accepts `ORDERS_OWNER_PIN` |
| `VITE_AUTH_ENABLED` | recommended | Set to `false` to hide Grok sign-in on Vercel |

Operation uses **only** `ORDERS_OPERATION_PIN` when that variable is set (the HQ passcode does not open Operation in that case).
