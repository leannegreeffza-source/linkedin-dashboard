# Turn Left · Job Tracker

Invite-only job management app built from the Weekly Agency Tracker template.

- **Current Jobs** – live jobs ranked by priority, KPIs, filters, inline priority change, Create job, Export, Load jobs (admin).
- **Job page** – the template's sections: Done this week, Next week, Blockers, Still to be done, Archive. "New week" rolls tasks over.
- **Database** – every job, grouped by client A–Z, with per-client export.
- **Users & Access** (admin) – add users, send one-time invite links or temporary passwords, change roles, deactivate.

## Roles
| | Admin | User |
|---|---|---|
| View, create, edit jobs & tasks, set priority, export | ✅ | ✅ |
| Delete jobs or tasks | ✅ | ❌ (can archive) |
| Load jobs from Excel | ✅ | ❌ |
| Manage users | ✅ | ❌ |

## Environment variables (Vercel → Settings → Environment Variables)
| Name | Required | Notes |
|---|---|---|
| `AUTH_SECRET` | yes | Long random string. Changing it signs everyone out. |
| `ADMIN_EMAIL` | yes | First admin's email. Only used while there are no users yet. |
| `ADMIN_PASSWORD` | yes | First admin's password (sign in once, then change it in the app). |
| `ADMIN_NAME` | no | Display name for the first admin. |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | yes | Added automatically when you connect Upstash Redis under Vercel → Storage. |
| `RESEND_API_KEY`, `EMAIL_FROM` | no | Turns on "Send email now" for invites via resend.com. Without them, use "Open in my email" or "Copy link". |
| `APP_URL` | no | Force the domain used in invite links, e.g. `https://linkedin-dashboard-ochre.vercel.app`. |

## Local dev
`npm install` then `npm run dev`. Without Redis env vars, data is kept in `.data/db.json`.
