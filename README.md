# دفترچه — Daftarche

A small Persian (RTL), mobile-first contacts + tasks PWA for Amin Afzali.

- Email + password accounts. Each account has its own private data.
- Contacts: list, search, add, edit, delete. Fields: name, phone, company/role, notes, tags. Phone numbers open the dialer with one tap.
- Tasks: list, add, edit, delete, status (`todo`, `in_progress`, `waiting`, `done`), due date, linked contact, assignee, project, category, tags and an optional status-change SMS with an editable template.
- Projects: name, description, status (`planned`, `active`, `on_hold`, `done`), separate project categories, tags, due date, linked contact and task progress.
- Separate task categories and project categories, plus tags on contacts, tasks and projects.
- Reminders: title, note, date/time, personal or team-wide. The Android app shows local notifications and syncs team reminders for every member.
- SMS section (separate from reminders): pick a contact or enter a phone number, write the text and choose the send time. Edit or cancel scheduled messages, retry failed ones. In the Android app you can choose how each message is sent: through the SMS panel on the server, or automatically with your own phone's SIM card.
- Team spaces: create a team, invite a friend by email link, share contacts, tasks, projects and reminders with every member. Personal data stays in the personal space.
- Android app built with Flutter in `mobile/` (see below).
- Installable PWA: manifest, icons, standalone display, service worker app-shell cache, install button when the browser offers it.
- JSON API (`/api/v1`) with personal tokens managed on the Settings page.

The UI is in Persian and RTL. The code and this README are in English.

## Run locally

Requirements: Node.js 20 or newer (tested on Node 24).

```bash
export DATABASE_URL='postgres://USER:PASSWORD@HOST:5432/DATABASE?sslmode=require'
npm install          # also generates the Prisma client
npm start            # applies prisma/migrations, then starts the server
# open http://localhost:3000
```

The server database is PostgreSQL (Prisma Postgres) through Prisma. The schema and migrations live in `prisma/`. The connection string comes only from `DATABASE_URL`; never commit it. The Flutter app in `mobile/` still keeps its own offline SQLite database on the phone.

```bash
npm test   # end-to-end tests: starts a temporary local PostgreSQL, runs migrations, then tests the API
```

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port. |
| `HOST` | `0.0.0.0` | Bind address. |
| `DATABASE_URL` | — (required) | PostgreSQL connection string for the server (Prisma Postgres pooled URL works). |
| `PUBLIC_BASE_URL` | derived from the request | Public URL used in invite links, e.g. `https://daftarche.onrender.com`. |
| `ALLOWED_ORIGINS` | — | Optional comma-separated list of extra browser origins allowed for cookie-authenticated writes. Normally not needed. |
| `SMS_PROVIDER` | — | SMS provider. Set to `kavenegar` together with `KAVENEGAR_API_KEY` to send real SMS. |
| `KAVENEGAR_API_KEY` | — | Kavenegar API key (Dashboard → Settings → API Key). |
| `KAVENEGAR_SENDER` | — | Optional Kavenegar sender line number. |
| `SMS_WEBHOOK_URL` | — | Alternative to Kavenegar: the server POSTs `{ "to": "...", "message": "..." }` as JSON to this URL for each due SMS. Any 2xx response counts as sent. |
| `SMS_WEBHOOK_TOKEN` | — | Optional bearer token sent to `SMS_WEBHOOK_URL`. |

## Deploy (Render + Prisma Postgres)

1. **Create a Prisma Postgres database** and copy its pooled connection string.
2. **Put this folder in a GitHub repository** (private is fine). `render.yaml` is already included.
3. **Create a Render Blueprint** at <https://dashboard.render.com> → **New** → **Blueprint** → pick the repository → **Apply**.
   - Render reads `render.yaml` and asks for one value: `DATABASE_URL`.
   - Apply and wait for the first deploy. `npm start` applies `prisma/migrations` before the server starts.
4. Open the service URL Render gives you, for example `https://daftarche.onrender.com`.

Notes:

- Render's free web service sleeps after about 15 minutes without traffic. The next visit wakes it in roughly a minute. Data is safe in Prisma Postgres.
- You can also skip the Blueprint and make a normal Render **Web Service**: build `npm ci && npx prisma generate`, start `npm start`, health check `/healthz`, and set `DATABASE_URL`.
- After the first deploy, log in, open the space menu, and check that invite links use the Render URL. If your proxy rewrites the hostname, set `PUBLIC_BASE_URL` to the public URL as well.

### Alternative: any Docker host

`DATABASE_URL` is still required; the container keeps no local database.

```bash
docker build -t daftarche .
docker run -d --name daftarche -p 3000:3000 \
  -e DATABASE_URL='postgres://...' -e PUBLIC_BASE_URL=https://your.domain daftarche
```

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
db.js                  Prisma Client (PostgreSQL) connection layer
prisma/schema.prisma   PostgreSQL schema; prisma/migrations holds the SQL migration
public/index.html      Persian RTL single-page UI
public/app.js          Frontend logic (no build step, ES modules)
public/jalali.js       Jalali date conversion and formatting
public/styles.css      Mobile-first styles, self-hosted Vazirmatn font
public/manifest.webmanifest, public/sw.js, public/icons/, public/fonts/
test/smoke.mjs         End-to-end HTTP smoke test
test/features.mjs      API tests for projects, categories, reminders and SMS
mobile/                Flutter Android app
render.yaml            Render Blueprint (needs DATABASE_URL)
Dockerfile             Alternative container deploy
```

## Scope and known limits

- No password reset or email verification; sign-up is email + password only, as requested.
- Teams cannot be renamed or deleted from the UI, and members cannot leave through the UI. Pending invites can be cancelled.
- The app has no file attachments, recurring tasks, or notifications.
- API tokens are shown once and stored only as SHA-256 hashes. Session cookies are HTTP-only and SameSite=Lax. Passwords are hashed with scrypt.
- The free Render service sleeps when idle; see the deployment notes above.
- SMS sending needs a configured provider on the server. Without one, messages are stored and shown in the app, but not sent. When Render is asleep, due messages are sent after it wakes up and the dispatcher runs.
- Team notifications without Firebase: each member's app schedules its team reminders locally when it opens or when Android runs the periodic background sync (about every 15 minutes).

## Android app (Flutter)

The native Android client lives in `mobile/`. It is a Flutter app with Persian RTL UI and a Vazirmatn font.

What it does:

- Login with email + password, sign-up, or an API token (for example the Buffy token). Server address defaults to `https://daftarche.onrender.com` and can be changed before login.
- Contacts: add/edit/delete, search, tags, and **«انتخاب از مخاطبین گوشی»** to import a name and phone number from the phone's contacts.
- Tasks: list and search, status filters, filter by project/category/tag, quick complete, add/edit/delete, Jalali due-date picker, project/category/tags, and an optional **«پیامک هنگام تغییر وضعیت»** switch with an editable SMS template and live preview. Placeholders: `{name}`, `{task}`, `{project}`, `{status}`.
- Projects: add/edit/delete, status, project categories, tags, due date, linked contact and progress bar (done tasks / total tasks).
- Categories: separate tabs for task categories and project categories, with colors.
- Reminders: add/edit/delete, Jalali date and time, local notifications. In a team space choose «فقط برای خودم» or «برای همه اعضای تیم».
- SMS screen: separate from reminders. Compose with a contact or a manual number, text and send date/time; edit/cancel scheduled messages; retry failed/cancelled ones. Status-change SMS messages also appear here and can be edited while still scheduled.
- SMS send method: at the top of the SMS screen choose **«پنل پیامکی (سرور)»** (the server sends through Kavenegar or your webhook) or **«گوشی خودم (سیم‌کارت)»** (the app sends the SMS itself with the phone's SIM card). When you pick «گوشی خودم», the app asks for the SMS permission right there; if it is denied, a **«دادن اجازه پیامک»** button asks again. Messages with this method are sent automatically at their scheduled time by an Android alarm, even when the app is closed (the phone must be on; after a reboot the alarms are restored). The normal SMS cost is charged by your mobile operator. You can switch the method at any time; the next message you save uses the selected method.
- Bottom tabs: امروز، کارها، پروژه‌ها، مخاطبان، بیشتر. Switch between personal and team spaces from the top bar.

### Build the APK

Requirements: Flutter 3.50+ (Dart 3.14+) and Android SDK 36 with JDK 17.

```bash
cd mobile
flutter pub get
flutter build apk --release
# APK: build/app/outputs/flutter-apk/app-release.apk
```

Install the APK on Android by opening it on the phone and allowing install from unknown sources. The release build uses the debug signing key (fine for direct install; replace it with your own keystore for store publishing).

### Permissions used

- `POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM`, `RECEIVE_BOOT_COMPLETED`: reminder notifications.
- `READ_CONTACTS`: importing a contact from the phone. The app asks before reading contacts.
- `INTERNET`: API calls.
- Android runs the reminder background sync through WorkManager; allow notifications and exact alarms for reminders to fire on time.
- `SEND_SMS`: only used when the SMS send method is «گوشی خودم». The app asks for this permission when you select that method or save a message with it. With «پنل پیامکی» the server sends SMS and the phone never sends anything.

### Reminder delivery

- Personal reminders and team reminders created by you are scheduled as local notifications on your phone as soon as the app loads or syncs.
- A team reminder with «برای همه اعضای تیم» is stored once in the team space. Other members receive it on their phones after their app syncs (on open or via the periodic background task).
- Deleting or completing a reminder cancels its local notification on the next sync.

### SMS setup

1. In the Render dashboard open the `daftarche` service → **Environment**.
2. For Kavenegar set `SMS_PROVIDER=kavenegar`, `KAVENEGAR_API_KEY=<your key>` and optionally `KAVENEGAR_SENDER=<line>`.
3. Or set `SMS_WEBHOOK_URL` to your own SMS gateway endpoint (and `SMS_WEBHOOK_TOKEN` if needed).
4. Save and let Render redeploy. The SMS screen then shows that the SMS service is active; otherwise it shows a banner that messages are stored but not sent.
5. To send with your own phone instead, open the SMS screen in the Android app and choose «گوشی خودم (سیم‌کارت)». No server SMS provider is needed for that method.

Each SMS row has a `sender` field: `panel` (server SMS panel) or `phone` (the Android app sends it with the phone's SIM). The server dispatch timer only sends `panel` rows; `phone` rows wait until the phone marks them `sent` or `failed`.

### Scheduled SMS service (server)

The server sends every due `sender=panel` SMS without opening the app: a timer runs every 30 seconds while the service is awake. On Render's free plan the web service sleeps after some idle minutes. To wake it and send due messages, set `CRON_SECRET` on Render and call `POST https://daftarche.onrender.com/api/cron/sms` with header `Authorization: Bearer <CRON_SECRET>` every 1–5 minutes from any external cron service (for example cron-job.org). The endpoint returns `{ ok, result, sms }`.

### Reminder and SMS API additions

All new endpoints exist under both `/api` (cookie session) and `/api/v1` (Bearer token), with `?space=personal` or `?space=team:<id>`.

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/v1/categories?space=personal&kind=task|project` | List categories. |
| `POST` | `/api/v1/categories?space=personal` | Create a category → `201 { category }`. Body: `kind`, `name`, `color`. |
| `PATCH` | `/api/v1/categories/:id?space=personal` | Rename or recolor. |
| `DELETE` | `/api/v1/categories/:id?space=personal` | Delete; linked tasks/projects keep existing with no category. |
| `GET` | `/api/v1/projects?space=personal&status=&category_id=&tag=&q=` | List projects with `task_total` and `task_done`. |
| `POST` / `PATCH` / `GET` / `DELETE` | `/api/v1/projects[/:id]` | Project CRUD. Fields: `name`, `description`, `status`, `category_id`, `tags`, `due_date`, `contact_id`. |
| `GET` | `/api/v1/reminders?space=personal&status=all|open|done` | List reminders. |
| `POST` / `PATCH` / `DELETE` | `/api/v1/reminders[/:id]` | Reminder CRUD. Fields: `title`, `note`, `remind_at` (ISO datetime), `only_me`, and `done` on update. |
| `GET` | `/api/v1/sms?space=personal&status=&contact_id=` | List SMS messages plus `{ sms: { configured, provider } }`. |
| `POST` | `/api/v1/sms?space=personal` | Schedule an SMS. Fields: `contact_id` or `phone`, `body`, `scheduled_at` (ISO datetime), optional `sender` (`panel` or `phone`, default `panel`). |
| `PATCH` / `DELETE` | `/api/v1/sms/:id?space=personal` | Edit a scheduled SMS, or delete it. |
| `POST` | `/api/v1/sms/:id/cancel?space=personal` | Cancel a scheduled SMS. |
| `POST` | `/api/v1/sms/:id/retry?space=personal` | Retry a failed or cancelled SMS; optional `scheduled_at`. |
| `POST` | `/api/v1/sms/:id/sent?space=personal` | Mark a scheduled `sender=phone` SMS as sent (after the phone sent it). |
| `POST` | `/api/v1/sms/:id/failed?space=personal` | Mark a scheduled `sender=phone` SMS as failed; body `{ "error": "..." }`. |

Task fields added to the existing task endpoints:

| Field | Type | Notes |
| --- | --- | --- |
| `status` | string | `todo`, `in_progress`, `waiting` or `done`. `completed` stays compatible and mirrors `status == done`. |
| `project_id` | number or `null` | Project must exist in the same space. |
| `category_id` | number or `null` | Must be a task category in the same space. |
| `tags` | string[] | Up to 12 tags. |
| `notify_on_status_change` | boolean | When true and the task has a linked contact with a phone, each status change queues one SMS to that contact. |
| `status_sms_template` | string | Optional editable SMS text. Empty uses the default template. Placeholders: `{name}`, `{task}`, `{project}`, `{status}`. |

When a `PATCH /api/v1/tasks/:id` changes the status and queues an SMS, the response includes `sms_queued` (the SMS id) or `null`. The queued message has `kind: "task_status"` and can be edited or cancelled through the SMS endpoints while its status is `scheduled`. Send `sms_sender: "phone"` in the same PATCH to queue the status SMS for sending by the phone instead of the panel.

Task filters: `status` accepts `all`, `open`, `done`, or one of the four statuses; `project_id`, `category_id` and `tag` narrow the list. Projects accept `status=all|open|archived|planned|active|on_hold|done`, `category_id`, `tag`, `q`.

### Mobile project layout

```
mobile/lib/main.dart          app shell, login, tabs (today, tasks, projects, contacts, more)
mobile/lib/screens.dart       reminders, SMS and categories screens
mobile/lib/sheets.dart        add/edit sheets, contact picker from the phone
mobile/lib/api.dart           models and HTTP client (cookie or Bearer token)
mobile/lib/notifications.dart local notifications + WorkManager reminder sync
mobile/lib/utils.dart         Jalali calendar, formatting and labels
mobile/lib/widgets.dart       shared cards, chips and tiles
mobile/test/widget_test.dart  Dart unit tests for Jalali conversion and digits
test/features.mjs             API feature test (categories, projects, reminders, SMS, status SMS)
```
