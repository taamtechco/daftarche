# دفترچه — Daftarche

A small Persian (RTL), mobile-first contacts + tasks PWA for Amin Afzali.

- Email + password accounts. Each account has its own private data.
- Contacts: list, search, add, edit, delete. Fields: name, phone, company/role, notes, tags. Phone numbers open the dialer with one tap.
- Tasks: list, add, edit, delete, mark done / open. Fields: title, due date (Jalali calendar picker in the UI), linked contact, assignee.
- Team spaces: create a team, invite a friend by email link, share contacts and tasks with every member. Personal data stays in the personal space.
- Installable PWA: manifest, icons, standalone display, service worker app-shell cache, install button when the browser offers it.
- JSON API (`/api/v1`) with personal tokens managed on the Settings page.

The UI is in Persian and RTL. The code and this README are in English.

## Run locally

Requirements: Node.js 20 or newer (tested on Node 24).

```bash
npm install
npm start
# open http://localhost:3000
```

Data is stored in `data/app.db` (SQLite through libSQL) and survives restarts. Override the folder with `DATA_DIR`.

```bash
npm test   # end-to-end smoke test: starts the real server on a temporary DB
```

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port. |
| `HOST` | `0.0.0.0` | Bind address. |
| `DATA_DIR` | `data` | Folder for the local SQLite file when no hosted database is configured. |
| `TURSO_DATABASE_URL` | — | Hosted libSQL/Turso URL (`libsql://...`). When set, the app uses it instead of the local file. |
| `TURSO_AUTH_TOKEN` | — | Token for the Turso database. |
| `DATABASE_URL` | — | Explicit libSQL URL override (`file:...` or `libsql://...`). |
| `PUBLIC_BASE_URL` | derived from the request | Public URL used in invite links, e.g. `https://daftarche.onrender.com`. |
| `ALLOWED_ORIGINS` | — | Optional comma-separated list of extra browser origins allowed for cookie-authenticated writes. Normally not needed. |

## Deploy for free (Render + Turso)

This is the recommended free setup. It needs no credit card and keeps data when the free web service sleeps or redeploys.

1. **Create a Turso database** at <https://app.turso.tech> (free plan).
   - Copy the database URL (`libsql://...`).
   - Create an auth token for it (Dashboard → Tokens, or `turso db tokens create <db-name>`).
2. **Put this folder in a GitHub repository** (private is fine). `render.yaml` is already included.
3. **Create a Render Blueprint** at <https://dashboard.render.com> → **New** → **Blueprint** → pick the repository → **Apply**.
   - Render reads `render.yaml` and asks for two values:
     - `TURSO_DATABASE_URL`
     - `TURSO_AUTH_TOKEN`
   - Apply and wait for the first deploy.
4. Open the service URL Render gives you, for example `https://daftarche.onrender.com`.

Notes:

- Render's free web service sleeps after about 15 minutes without traffic. The next visit wakes it in roughly a minute. Data is safe in Turso.
- You can also skip the Blueprint and make a normal Render **Web Service**: build `npm ci`, start `npm start`, health check `/healthz`, and set the same two environment variables.
- After the first deploy, log in, open the space menu, and check that invite links use the Render URL. If your proxy rewrites the hostname, set `PUBLIC_BASE_URL` to the public URL as well.

### Alternative: any Docker host with a persistent disk

No Turso account is needed in this mode; the SQLite file lives on a mounted volume.

```bash
docker build -t daftarche .
docker run -d --name daftarche -p 3000:3000 -v daftarche-data:/data \
  -e PUBLIC_BASE_URL=https://your.domain daftarche
```

The container stores the database at `/data/app.db`. For a public URL, put it behind an HTTPS reverse proxy (Caddy, Nginx, the host's built-in proxy, etc.).

## JSON API for Buffy

### Get a token

1. Open the app, go to **تنظیمات** (Settings).
2. Find **دسترسی Buffy به API**.
3. Type a name (for example `Buffy`) and press **ساخت توکن**.
4. Copy the token immediately. It starts with `af_` and is shown only once.
5. The same section lists tokens with their prefix, creation date and last use. Press **لغو** to revoke one. Revoked tokens stop working at once.

Send the token on every request:

```http
Authorization: Bearer af_your_token_here
```

The token acts as the person who created it. A browser session cookie alone does not authenticate `/api/v1`.

### Base URL

- After deployment: `https://<your-service>.onrender.com` (the exact address Render shows you).
- Locally: `http://localhost:3000`.
- The Settings page also shows the current base URL with a copy button.
- `GET /api/v1` (no token) returns a small JSON description of the API.

### Spaces

Contacts and tasks live in a space. Add `?space=...` to space-scoped requests:

- `personal` (default) — the token owner's private data.
- `team:<id>` — a team the token owner belongs to. Get IDs from `GET /api/v1/me` → `spaces[].key`.

A token cannot read or write a team the owner is not a member of (that returns `404`). Personal and team data never mix.

### Search and status helpers

- `q` filters contacts by name, phone, company/role, notes or tags. It filters tasks by title, assignee or linked contact. Persian/Arabic keyboard variants (`ی/ي`, `ک/ك`) and Persian digits are matched.
- Task `status` is `all` (default), `open` or `done`.

### Endpoints

All responses are JSON. Timestamps are ISO 8601 UTC. Due dates are `YYYY-MM-DD` strings.

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/v1/me` | Token owner and accessible spaces. |
| `GET` | `/api/v1/contacts?space=personal&q=` | List/search contacts → `{ space, contacts, count }`. |
| `POST` | `/api/v1/contacts?space=personal` | Create a contact → `201 { contact }`. |
| `GET` | `/api/v1/contacts/:id?space=personal` | Get one contact → `{ contact }`. |
| `PATCH` | `/api/v1/contacts/:id?space=personal` | Update any supplied fields → `{ contact }`. |
| `DELETE` | `/api/v1/contacts/:id?space=personal` | Delete → `{ ok: true }`. Linked tasks keep existing but lose their contact link. |
| `GET` | `/api/v1/tasks?space=personal&status=all&q=` | List tasks → `{ space, tasks, count }`. |
| `POST` | `/api/v1/tasks?space=personal` | Create a task → `201 { task }`. |
| `GET` | `/api/v1/tasks/:id?space=personal` | Get one task → `{ task }`. |
| `PATCH` | `/api/v1/tasks/:id?space=personal` | Update any supplied fields → `{ task }`. |
| `DELETE` | `/api/v1/tasks/:id?space=personal` | Delete → `{ ok: true }`. |

### Contact fields

Request fields for create/update:

| Field | Type | Notes |
| --- | --- | --- |
| `name` | string | Required on create, max 100 characters. |
| `phone` | string | Optional, max 40 characters; digits, spaces, `+`, `-`, `()`. Persian digits are converted to Latin digits. |
| `company_role` | string | Optional, max 120 characters. |
| `notes` | string | Optional, max 2000 characters. |
| `tags` | string[] | Optional, up to 12 tags, each up to 30 characters. Duplicates are removed. A comma-separated string is also accepted. |

Response shape:

```json
{
  "contact": {
    "id": 7,
    "name": "دکتر رضایی",
    "phone": "0912 345 6789",
    "company_role": "کلینیک نمونه",
    "notes": "نوبت بعدی: شنبه",
    "tags": ["پزشک", "سلامت"],
    "created_at": "2026-12-17T12:00:00.000Z",
    "updated_at": "2026-12-17T12:00:00.000Z"
  }
}
```

Send only the fields you want to change with `PATCH` (partial update).

### Task fields

| Field | Type | Notes |
| --- | --- | --- |
| `title` | string | Required on create, max 160 characters. |
| `due_date` | string or `null` | `YYYY-MM-DD`, must be a real date. `null` clears it. |
| `contact_id` | number or `null` | Optional. The contact must exist in the same space. `null` clears the link. |
| `assignee` | string | Optional free-text name, max 80 characters. |
| `completed` | boolean | On create always starts `false`. With `PATCH`, `true` marks it done and sets `completed_at`; `false` reopens it and clears `completed_at`. |

Response shape:

```json
{
  "task": {
    "id": 12,
    "title": "تماس با دکتر رضایی",
    "due_date": "2026-12-18",
    "contact_id": 7,
    "contact_name": "دکتر رضایی",
    "contact_phone": "0912 345 6789",
    "assignee": "مینا",
    "completed": false,
    "completed_at": null,
    "created_at": "2026-12-17T12:05:00.000Z",
    "updated_at": "2026-12-17T12:05:00.000Z"
  }
}
```

`contact_name` and `contact_phone` are read-only conveniences derived from `contact_id`.

### Errors

```json
{ "error": "مخاطب پیدا نشد." }
```

Validation errors add `fields`, for example:

```json
{ "error": "لطفاً خطاهای فرم را برطرف کنید.", "fields": { "due_date": "تاریخ سررسید باید به شکل YYYY-MM-DD و یک تاریخ واقعی باشد." } }
```

Status codes: `400` invalid input or space key, `401` missing/invalid/revoked token, `404` item not found or no access to that space, `409` conflict, `413` body too large (limit 100 KB).

### Examples for Buffy

```bash
BASE="https://YOUR-SERVICE.onrender.com"
TOKEN="af_your_token_here"

# Who am I, and which spaces can I use?
curl -s "$BASE/api/v1/me" -H "Authorization: Bearer $TOKEN"

# Search personal contacts by tag or name
curl -s "$BASE/api/v1/contacts?space=personal&q=%D9%BE%D8%B2%D8%B4%DA%A9" \
  -H "Authorization: Bearer $TOKEN"

# Add a personal contact
curl -s -X POST "$BASE/api/v1/contacts?space=personal" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"name":"شرکت آریا","phone":"02188887777","company_role":"مدیر فروش","tags":["همکار"]}'

# Add a task for next Friday, linked to contact 7
curl -s -X POST "$BASE/api/v1/tasks?space=personal" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"title":"پیگیری قرارداد","due_date":"2026-12-25","contact_id":7,"assignee":"امین"}'

# Mark task 12 done in team space 3
curl -s -X PATCH "$BASE/api/v1/tasks/12?space=team:3" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"completed":true}'

# Delete task 12
curl -s -X DELETE "$BASE/api/v1/tasks/12?space=team:3" \
  -H "Authorization: Bearer $TOKEN"
```

## How team sharing works

- Any logged-in user can create a team from the space switcher or Settings. The creator becomes the owner and gets a team space.
- On the team management sheet, enter a friend's email to get an invite link (valid 7 days). There is no email sending in the app: copy the link and send it yourself.
- The friend opens the link, signs up or logs in **with that exact email**, and joins automatically.
- Invite links can be revoked before they are accepted. A fresh link for the same email replaces the older pending link.
- Members can add, edit, delete, and complete contacts and tasks in that team. Every member sees the same records.
- The top bar always shows the active space: **فضای شخصی** (green) or **تیم «نام»** (blue). Switching spaces is one tap on that bar.
- Each account's personal space is private and separate from every team.

## Project layout

```
server.js              Express app: auth, sessions, spaces, invites, contacts, tasks, tokens, API v1
db.js                  libSQL/SQLite connection + schema
public/index.html      Persian RTL single-page UI
public/app.js          Frontend logic (no build step, ES modules)
public/jalali.js       Jalali date conversion and formatting
public/styles.css      Mobile-first styles, self-hosted Vazirmatn font
public/manifest.webmanifest, public/sw.js, public/icons/, public/fonts/
test/smoke.mjs         End-to-end HTTP smoke test
render.yaml            Free Render Blueprint (needs Turso env vars)
Dockerfile             Alternative container deploy with a persistent /data volume
```

## Scope and known limits

- No password reset or email verification; sign-up is email + password only, as requested.
- Teams cannot be renamed or deleted from the UI, and members cannot leave through the UI. Pending invites can be cancelled.
- The app has no file attachments, recurring tasks, or notifications.
- API tokens are shown once and stored only as SHA-256 hashes. Session cookies are HTTP-only and SameSite=Lax. Passwords are hashed with scrypt.
- The free Render service sleeps when idle; see the deployment notes above.
