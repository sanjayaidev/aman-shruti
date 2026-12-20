# Aman & Shruti: wedding invitation

Static page (`index.html`) plus a live admin (`admin.html`). Changes made in the admin are saved to Postgres
through Prisma and appear on the invitation within about 10 seconds. No repo commit or redeploy is needed.

## How it works
- `GET /api/config` is public and returns the live config. `index.html` falls back to `config.json` until the first admin save.
- `PUT /api/config` is protected by the admin password and saves the config.
- Data lives in one table, `as_config` (all tables for this project use the `as_` prefix). It is created automatically
  with `CREATE TABLE IF NOT EXISTS`; no other table is touched.

## Environment variables (Vercel → Project → Settings → Environment Variables)
| Name | Purpose |
|---|---|
| `WEDDING_POSTGRES_URL` | Postgres connection string (used first) |
| `WEDDING_DATABASE_URL_POOLED` | Fallback connection string |
| `AS_ADMIN_PASSWORD` | **Required.** Password you type on `/admin.html` to unlock live saving |

After adding `AS_ADMIN_PASSWORD`, redeploy once so the API sees it.
