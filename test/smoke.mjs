// End-to-end smoke test for دفترچه.
// Starts the real server on a temporary SQLite file and runs the main flows over HTTP.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.SMOKE_PORT || 3199);
const BASE = `http://127.0.0.1:${PORT}`;
const DB_PATH = path.join(os.tmpdir(), `daftarche-smoke-${process.pid}-${Date.now()}.db`);

let server = null;
let serverLog = '';
let passed = 0;

async function startServer() {
  serverLog = '';
  server = spawn(process.execPath, ['server.js'], {
    cwd: ROOT,
    env: {
      ...process.env,
      PORT: String(PORT),
      HOST: '127.0.0.1',
      DATABASE_URL: `file:${DB_PATH}`,
      // Always use the temporary test database, never a hosted database from the shell.
      TURSO_DATABASE_URL: '',
      TURSO_AUTH_TOKEN: '',
      SMS_PROVIDER: '',
      SMS_WEBHOOK_URL: '',
      KAVENEGAR_API_KEY: '',
      PUBLIC_BASE_URL: BASE,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout.on('data', (chunk) => {
    serverLog += chunk.toString();
  });
  server.stderr.on('data', (chunk) => {
    serverLog += chunk.toString();
  });
  for (let i = 0; i < 150; i += 1) {
    if (server.exitCode !== null) throw new Error(`Server exited early:\n${serverLog}`);
    try {
      const res = await fetch(`${BASE}/healthz`);
      if (res.ok) return;
    } catch {
      /* not ready yet */
    }
    await sleep(100);
  }
  throw new Error(`Server did not become healthy:\n${serverLog}`);
}

async function stopServer() {
  if (!server || server.exitCode !== null) return;
  server.kill('SIGTERM');
  const timeout = sleep(4000).then(() => 'timeout');
  const result = await Promise.race([once(server, 'exit'), timeout]);
  if (result === 'timeout' && server.exitCode === null) {
    server.kill('SIGKILL');
    await once(server, 'exit');
  }
}

class Client {
  constructor(label) {
    this.label = label;
    this.cookie = '';
  }

  async req(method, pathname, { body, headers = {}, token } = {}) {
    const finalHeaders = { Accept: 'application/json', ...headers };
    if (this.cookie && !finalHeaders.Cookie && !finalHeaders.cookie) finalHeaders.Cookie = this.cookie;
    if (token) finalHeaders.Authorization = `Bearer ${token}`;
    let payload;
    if (body !== undefined) {
      finalHeaders['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    const res = await fetch(`${BASE}${pathname}`, { method, headers: finalHeaders, body: payload });
    const setCookies =
      typeof res.headers.getSetCookie === 'function'
        ? res.headers.getSetCookie()
        : [res.headers.get('set-cookie')].filter(Boolean);
    for (const cookie of setCookies) {
      const [pair] = cookie.split(';');
      const index = pair.indexOf('=');
      const key = pair.slice(0, index).trim();
      const value = pair.slice(index + 1).trim();
      if (key === 'af_session') {
        if (!value || /Max-Age=0/i.test(cookie)) this.cookie = '';
        else this.cookie = `${key}=${value}`;
      }
    }
    const text = await res.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }
    }
    return { status: res.status, data, text, res };
  }

  get(pathname, options) {
    return this.req('GET', pathname, options);
  }
  post(pathname, body, options = {}) {
    return this.req('POST', pathname, { ...options, body });
  }
  patch(pathname, body, options = {}) {
    return this.req('PATCH', pathname, { ...options, body });
  }
  delete(pathname, options) {
    return this.req('DELETE', pathname, options);
  }
}

async function step(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    console.error(`  ✗ ${name}`);
    throw error;
  }
}

async function run() {
  console.log(`دفترچه smoke test — ${BASE}`);
  await startServer();

  /* ------------------------------ 1. PWA shell ----------------------------- */

  await step('serves the RTL shell, manifest, service worker, icons and fonts', async () => {
    const html = await fetch(`${BASE}/`).then((res) => res.text());
    assert.match(html, /<html lang="fa" dir="rtl">/);
    assert.match(html, /rel="manifest"/);
    assert.match(html, /apple-touch-icon/);
    assert.match(html, /type="module" src="\/app\.js"/);

    const res = await fetch(`${BASE}/`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-security-policy') || '', /default-src 'self'/);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');

    const manifestRes = await fetch(`${BASE}/manifest.webmanifest`);
    assert.equal(manifestRes.status, 200);
    assert.match(manifestRes.headers.get('content-type') || '', /application\/manifest\+json/);
    const manifest = await manifestRes.json();
    assert.equal(manifest.dir, 'rtl');
    assert.equal(manifest.lang, 'fa');
    assert.equal(manifest.display, 'standalone');
    assert.ok(manifest.icons.some((item) => item.sizes === '512x512' && item.purpose === 'maskable'));
    for (const icon of manifest.icons) {
      const iconRes = await fetch(`${BASE}${icon.src}`);
      assert.equal(iconRes.status, 200, `icon ${icon.src}`);
      assert.match(iconRes.headers.get('content-type') || '', /image\//);
    }

    const sw = await fetch(`${BASE}/sw.js`);
    assert.equal(sw.status, 200);
    assert.match(await sw.text(), /daftarche-shell/);
    for (const asset of [
      '/styles.css',
      '/app.js',
      '/jalali.js',
      '/fonts/vazirmatn-arabic-wght-normal.woff2',
      '/fonts/vazirmatn-latin-wght-normal.woff2',
      '/icons/apple-touch-icon.png',
      '/invite/some-token-value',
    ]) {
      const assetRes = await fetch(`${BASE}${asset}`);
      assert.equal(assetRes.status, 200, asset);
    }
    const health = await fetch(`${BASE}/healthz`).then((res) => res.json());
    assert.equal(health.ok, true);
  });

  /* -------------------------------- 2. Auth -------------------------------- */

  const amin = new Client('امین');
  const sara = new Client('سارا');
  const reza = new Client('رضا');

  await step('validates registration and creates separate accounts', async () => {
    const bad = await amin.post('/api/auth/register', { name: 'امین افضلی', email: 'amin@example.com', password: 'short' });
    assert.equal(bad.status, 400);
    assert.ok(bad.data.fields.password);

    const badEmail = await amin.post('/api/auth/register', { name: 'امین', email: 'not-an-email', password: 'password123' });
    assert.equal(badEmail.status, 400);
    assert.ok(badEmail.data.fields.email);

    const created = await amin.post('/api/auth/register', { name: 'امین افضلی', email: 'Amin@Example.com ', password: 'password123' });
    assert.equal(created.status, 201);
    assert.equal(created.data.user.email, 'amin@example.com');
    assert.equal(created.data.user.name, 'امین افضلی');
    assert.ok(!('password' in created.data.user) && !('password_hash' in created.data.user));
    assert.match(amin.cookie, /^af_session=/);

    const duplicate = await new Client('dup').post('/api/auth/register', { name: 'دیگری', email: 'amin@example.com', password: 'password123' });
    assert.equal(duplicate.status, 409);
    assert.ok(duplicate.data.fields.email);

    assert.equal((await sara.post('/api/auth/register', { name: 'سارا محمدی', email: 'sara@example.com', password: 'password123' })).status, 201);
    assert.equal((await reza.post('/api/auth/register', { name: 'رضا کریمی', email: 'reza@example.com', password: 'password123' })).status, 201);

    const me = await amin.get('/api/auth/me');
    assert.equal(me.status, 200);
    assert.equal(me.data.user.email, 'amin@example.com');
    assert.equal((await new Client('anon').get('/api/auth/me')).status, 401);
  });

  await step('logs out, rejects a wrong password and logs back in', async () => {
    assert.equal((await amin.post('/api/auth/logout')).status, 200);
    assert.equal((await amin.get('/api/auth/me')).status, 401);
    const wrong = await amin.post('/api/auth/login', { email: 'amin@example.com', password: 'wrong-password' });
    assert.equal(wrong.status, 401);
    assert.equal(wrong.data.error, 'ایمیل یا رمز عبور درست نیست.');
    const right = await amin.post('/api/auth/login', { email: 'amin@example.com', password: 'password123' });
    assert.equal(right.status, 200);
    assert.match(amin.cookie, /^af_session=/);
    assert.equal((await amin.get('/api/auth/me')).status, 200);
  });

  /* ----------------------------- 3. Contacts ------------------------------- */

  let doctor;
  let aria;
  await step('creates, validates, searches and updates personal contacts', async () => {
    assert.equal((await new Client('anon').post('/api/contacts', { name: 'کسی' })).status, 401);
    const evil = await amin.post('/api/contacts', { name: 'نامعتبر' }, { headers: { Origin: 'https://evil.example' } });
    assert.equal(evil.status, 403);

    const missing = await amin.post('/api/contacts', { name: '   ' });
    assert.equal(missing.status, 400);
    assert.ok(missing.data.fields.name);

    const badPhone = await amin.post('/api/contacts', { name: 'تست', phone: 'abc' });
    assert.equal(badPhone.status, 400);
    assert.ok(badPhone.data.fields.phone);

    const created = await amin.post('/api/contacts', {
      name: 'دکتر رضایی',
      phone: '۰۹۱۲ ۳۴۵ ۶۷۸۹',
      company_role: 'کلینیک نمونه',
      notes: 'نوبت بعدی: شنبه',
      tags: ['پزشک', 'سلامت', 'پزشک'],
    });
    assert.equal(created.status, 201);
    doctor = created.data.contact;
    assert.equal(doctor.phone, '0912 345 6789');
    assert.deepEqual(doctor.tags, ['پزشک', 'سلامت']);

    const second = await amin.post('/api/contacts', {
      name: 'شرکت آریا',
      phone: '+98 21 8888 7777',
      company_role: 'مدیر فروش',
      tags: ['همکار'],
      notes: 'جلسه هفته آینده',
    });
    assert.equal(second.status, 201);
    aria = second.data.contact;

    const all = await amin.get('/api/contacts?space=personal');
    assert.equal(all.status, 200);
    assert.equal(all.data.count, 2);
    assert.deepEqual(all.data.contacts.map((item) => item.name), ['دکتر رضایی', 'شرکت آریا']);

    const byTag = await amin.get(`/api/contacts?space=personal&q=${encodeURIComponent('سلامت')}`);
    assert.deepEqual(byTag.data.contacts.map((item) => item.id), [doctor.id]);
    const arabicYeh = await amin.get(`/api/contacts?space=personal&q=${encodeURIComponent('آريا')}`);
    assert.deepEqual(arabicYeh.data.contacts.map((item) => item.id), [aria.id]);
    const persianDigits = await amin.get(`/api/contacts?space=personal&q=${encodeURIComponent('۰۹۱۲')}`);
    assert.deepEqual(persianDigits.data.contacts.map((item) => item.id), [doctor.id]);
    const byNote = await amin.get(`/api/contacts?space=personal&q=${encodeURIComponent('جلسه')}`);
    assert.deepEqual(byNote.data.contacts.map((item) => item.id), [aria.id]);
    const noMatch = await amin.get(`/api/contacts?space=personal&q=${encodeURIComponent('چیزی که نیست')}`);
    assert.equal(noMatch.data.count, 0);

    const updated = await amin.patch(`/api/contacts/${doctor.id}?space=personal`, {
      company_role: 'کلینیک نمونه — طب کار',
      tags: ['پزشک', 'سلامت', 'ویژه'],
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.contact.company_role, 'کلینیک نمونه — طب کار');
    assert.deepEqual(updated.data.contact.tags, ['پزشک', 'سلامت', 'ویژه']);

    const partial = await amin.patch(`/api/contacts/${doctor.id}?space=personal`, { notes: 'یادداشت تازه' });
    assert.equal(partial.status, 200);
    assert.equal(partial.data.contact.notes, 'یادداشت تازه');
    assert.equal(partial.data.contact.name, 'دکتر رضایی');
  });

  await step('keeps personal contacts private between users', async () => {
    const saraList = await sara.get('/api/contacts?space=personal');
    assert.equal(saraList.status, 200);
    assert.equal(saraList.data.count, 0);

    assert.equal((await sara.get(`/api/contacts/${doctor.id}?space=personal`)).status, 404);
    assert.equal((await sara.patch(`/api/contacts/${doctor.id}?space=personal`, { name: 'هک' })).status, 404);
    assert.equal((await sara.delete(`/api/contacts/${doctor.id}?space=personal`)).status, 404);
    assert.equal((await sara.get('/api/tasks?space=personal')).data.count, 0);
    assert.equal((await sara.get('/api/contacts?space=team:99999')).status, 404);
  });

  /* ------------------------------- 4. Tasks -------------------------------- */

  let callDoctor;
  let buyGift;
  await step('creates, sorts, completes and un-completes personal tasks', async () => {
    const badDate = await amin.post('/api/tasks?space=personal', { title: 'تست', due_date: '2026-02-30' });
    assert.equal(badDate.status, 400);
    assert.ok(badDate.data.fields.due_date);
    const badContact = await amin.post('/api/tasks?space=personal', { title: 'تست', contact_id: 999999 });
    assert.equal(badContact.status, 400);
    assert.ok(badContact.data.fields.contact_id);
    const noTitle = await amin.post('/api/tasks?space=personal', { title: '' });
    assert.equal(noTitle.status, 400);
    assert.ok(noTitle.data.fields.title);

    const first = await amin.post('/api/tasks?space=personal', {
      title: 'تماس با دکتر رضایی',
      due_date: '2026-12-18',
      contact_id: doctor.id,
      assignee: 'مینا',
    });
    assert.equal(first.status, 201);
    callDoctor = first.data.task;
    assert.equal(callDoctor.completed, false);
    assert.equal(callDoctor.completed_at, null);
    assert.equal(callDoctor.contact_id, doctor.id);
    assert.equal(callDoctor.contact_name, 'دکتر رضایی');

    const second = await amin.post('/api/tasks?space=personal', { title: 'خرید هدیه' });
    assert.equal(second.status, 201);
    buyGift = second.data.task;
    assert.equal(buyGift.due_date, null);
    assert.equal(buyGift.contact_id, null);
    assert.equal(buyGift.assignee, '');

    const all = await amin.get('/api/tasks?space=personal');
    assert.equal(all.data.count, 2);
    assert.deepEqual(all.data.tasks.map((task) => task.id), [callDoctor.id, buyGift.id]);
    assert.equal((await amin.get('/api/tasks?space=personal&status=open')).data.count, 2);
    assert.equal((await amin.get('/api/tasks?space=personal&status=done')).data.count, 0);
    assert.equal((await amin.get('/api/tasks?space=personal&status=weird')).status, 400);

    const done = await amin.patch(`/api/tasks/${buyGift.id}?space=personal`, { completed: true });
    assert.equal(done.status, 200);
    assert.equal(done.data.task.completed, true);
    assert.ok(done.data.task.completed_at);
    const doneList = await amin.get('/api/tasks?space=personal&status=done');
    assert.deepEqual(doneList.data.tasks.map((task) => task.id), [buyGift.id]);
    assert.deepEqual((await amin.get('/api/tasks?space=personal&status=open')).data.tasks.map((task) => task.id), [callDoctor.id]);

    const reopened = await amin.patch(`/api/tasks/${buyGift.id}?space=personal`, { completed: false });
    assert.equal(reopened.data.task.completed, false);
    assert.equal(reopened.data.task.completed_at, null);

    const badComplete = await amin.patch(`/api/tasks/${buyGift.id}?space=personal`, { completed: 'yes' });
    assert.equal(badComplete.status, 400);
    assert.ok(badComplete.data.fields.completed);

    const edited = await amin.patch(`/api/tasks/${buyGift.id}?space=personal`, { title: 'خرید هدیه تولد', due_date: '2026-12-25', assignee: 'امین' });
    assert.equal(edited.status, 200);
    assert.equal(edited.data.task.title, 'خرید هدیه تولد');
    assert.equal(edited.data.task.due_date, '2026-12-25');
    assert.equal(edited.data.task.assignee, 'امین');

    // A personal task cannot link to a contact from another space.
    const throwaway = await amin.post('/api/contacts?space=personal', { name: 'موقت' });
    const other = await amin.post('/api/contacts?space=personal', { name: 'موقت ۲' });
    const wrongSpaceTask = await amin.post('/api/tasks?space=personal', { title: 'نامعتبر', contact_id: other.data.contact.id + 1 });
    assert.equal(wrongSpaceTask.status, 400);
    const cleanupTask = await amin.post('/api/tasks?space=personal', { title: 'برای حذف', contact_id: throwaway.data.contact.id });
    assert.equal(cleanupTask.status, 201);
    assert.equal((await amin.delete(`/api/contacts/${throwaway.data.contact.id}?space=personal`)).status, 200);
    const afterDelete = await amin.get(`/api/tasks/${cleanupTask.data.task.id}?space=personal`);
    assert.equal(afterDelete.data.task.contact_id, null);
    assert.equal(afterDelete.data.task.contact_name, null);
    assert.equal((await amin.delete(`/api/tasks/${cleanupTask.data.task.id}?space=personal`)).status, 200);
    assert.equal((await amin.delete(`/api/contacts/${other.data.contact.id}?space=personal`)).status, 200);
    // Remove the extra valid contact created for the test above.
    assert.equal((await amin.get('/api/contacts?space=personal')).data.count, 2);
  });

  /* --------------------------- 5. API tokens + v1 -------------------------- */

  let buffyToken;
  let buffyTokenId;
  let teamToken;
  await step('creates an API token, uses the JSON API, and revokes the token', async () => {
    const created = await amin.post('/api/tokens', { name: 'Buffy Test' });
    assert.equal(created.status, 201);
    buffyToken = created.data.token;
    buffyTokenId = created.data.token_info.id;
    assert.match(buffyToken, /^af_[A-Za-z0-9_-]{20,}$/);
    assert.equal(created.data.token_info.prefix, buffyToken.slice(0, 10));
    assert.ok(!JSON.stringify(created.data.token_info).includes(buffyToken));

    const listed = await amin.get('/api/tokens');
    assert.equal(listed.status, 200);
    assert.equal(listed.data.tokens.length, 1);
    assert.ok(!('token' in listed.data.tokens[0]));

    const anon = new Client('anon');
    const noAuth = await anon.get('/api/v1/contacts');
    assert.equal(noAuth.status, 401);
    assert.match(noAuth.res.headers.get('www-authenticate') || '', /Bearer/);
    assert.equal((await anon.get('/api/v1/contacts', { token: 'af_wrong-token' })).status, 401);
    // A browser session cookie alone must not authenticate the public JSON API.
    assert.equal((await amin.get('/api/v1/contacts')).status, 401);

    const me = await anon.get('/api/v1/me', { token: buffyToken });
    assert.equal(me.status, 200);
    assert.equal(me.data.user.email, 'amin@example.com');
    assert.deepEqual(me.data.spaces.map((space) => space.key), ['personal']);

    const contacts = await anon.get('/api/v1/contacts?space=personal', { token: buffyToken });
    assert.equal(contacts.status, 200);
    assert.equal(contacts.data.count, 2);
    const search = await anon.get(`/api/v1/contacts?space=personal&q=${encodeURIComponent('پزشک')}`, { token: buffyToken });
    assert.deepEqual(search.data.contacts.map((item) => item.id), [doctor.id]);

    const apiContact = await anon.post('/api/v1/contacts?space=personal', {
      name: 'مخاطب API',
      phone: '021-1234',
      company_role: 'تست',
      tags: ['api'],
    }, { token: buffyToken });
    assert.equal(apiContact.status, 201);
    assert.deepEqual(apiContact.data.contact.tags, ['api']);
    const apiContactId = apiContact.data.contact.id;
    const patchedContact = await anon.patch(`/api/v1/contacts/${apiContactId}?space=personal`, { notes: 'از طرف بافی' }, { token: buffyToken });
    assert.equal(patchedContact.status, 200);
    assert.equal(patchedContact.data.contact.notes, 'از طرف بافی');

    const apiTask = await anon.post('/api/v1/tasks?space=personal', {
      title: 'کار از طرف بافی',
      due_date: '2026-12-20',
      contact_id: apiContactId,
      assignee: 'بافی',
    }, { token: buffyToken });
    assert.equal(apiTask.status, 201);
    const apiTaskId = apiTask.data.task.id;
    assert.equal(apiTask.data.task.contact_name, 'مخاطب API');
    const done = await anon.patch(`/api/v1/tasks/${apiTaskId}?space=personal`, { completed: true }, { token: buffyToken });
    assert.equal(done.data.task.completed, true);
    const statusDone = await anon.get('/api/v1/tasks?space=personal&status=done', { token: buffyToken });
    assert.ok(statusDone.data.tasks.some((task) => task.id === apiTaskId));

    assert.equal((await anon.delete(`/api/v1/contacts/${apiContactId}?space=personal`, { token: buffyToken })).status, 200);
    const unlinked = await anon.get(`/api/v1/tasks/${apiTaskId}?space=personal`, { token: buffyToken });
    assert.equal(unlinked.data.task.contact_id, null);
    assert.equal((await anon.delete(`/api/v1/tasks/${apiTaskId}?space=personal`, { token: buffyToken })).status, 200);
    assert.equal((await anon.get(`/api/v1/contacts/${doctor.id}?space=personal`, { token: buffyToken })).data.contact.name, 'دکتر رضایی');

    const tokensAfterUse = await amin.get('/api/tokens');
    assert.ok(tokensAfterUse.data.tokens[0].last_used_at);

    assert.equal((await amin.delete(`/api/tokens/${buffyTokenId}`)).status, 200);
    assert.equal((await anon.get('/api/v1/me', { token: buffyToken })).status, 401);
    assert.equal((await anon.get('/api/v1/me', { token: 'af_still-wrong' })).status, 401);

    const second = await amin.post('/api/tokens', { name: 'Buffy Team' });
    assert.equal(second.status, 201);
    teamToken = second.data.token;
  });

  /* ------------------------ 6. Teams, invites, sharing --------------------- */

  let family;
  let familyContact;
  let familyGiftTask;
  let familyTaskFromBuffy;
  let rezaInviteToken;
  let rezaInviteId;
  let workTeam;
  await step('creates a team, invites by email and accepts only with the invited email', async () => {
    const invalid = await amin.post('/api/teams', { name: '  ' });
    assert.equal(invalid.status, 400);
    assert.ok(invalid.data.fields.name);

    const created = await amin.post('/api/teams', { name: 'خانواده' });
    assert.equal(created.status, 201);
    family = created.data.team;
    assert.equal(family.role, 'owner');
    assert.equal(family.member_count, 1);
    assert.equal(created.data.space.key, `team:${family.id}`);

    assert.equal((await amin.post(`/api/teams/${family.id}/invites`, { email: 'not-an-email' })).status, 400);
    const selfInvite = await amin.post(`/api/teams/${family.id}/invites`, { email: 'amin@example.com' });
    assert.equal(selfInvite.status, 400);
    assert.ok(selfInvite.data.fields.email);

    const invite = await amin.post(`/api/teams/${family.id}/invites`, { email: 'SARA@example.com ' });
    assert.equal(invite.status, 201);
    assert.equal(invite.data.invite.email, 'sara@example.com');
    assert.equal(invite.data.invite.url, `${BASE}/invite/${invite.data.invite.token}`);
    const saraInviteToken = invite.data.invite.token;

    const saraBoot = await sara.get('/api/bootstrap');
    assert.equal(saraBoot.data.pending_invites.length, 1);
    assert.equal(saraBoot.data.pending_invites[0].team_name, 'خانواده');
    assert.equal(saraBoot.data.pending_invites[0].invited_by_name, 'امین افضلی');
    assert.equal((await amin.get('/api/bootstrap')).data.pending_invites.length, 0);

    const preview = await new Client('anon').get(`/api/invites/${saraInviteToken}`);
    assert.equal(preview.status, 200);
    assert.equal(preview.data.team_name, 'خانواده');
    assert.equal(preview.data.email, 'sara@example.com');
    assert.equal(preview.data.invited_by_name, 'امین افضلی');
    assert.equal((await new Client('anon').get('/api/invites/not-a-real-token')).status, 404);

    // Amin cannot accept an invite that belongs to Sara's email.
    const wrongEmail = await amin.post(`/api/invites/${saraInviteToken}/accept`);
    assert.equal(wrongEmail.status, 403);
    assert.match(wrongEmail.data.error, /sara@example\.com/);

    const accepted = await sara.post(`/api/invites/${saraInviteToken}/accept`);
    assert.equal(accepted.status, 200);
    assert.equal(accepted.data.team.id, family.id);
    assert.equal(accepted.data.team.member_count, 2);
    assert.equal(accepted.data.already_member, false);
    assert.equal((await sara.post(`/api/invites/${saraInviteToken}/accept`)).status, 410);

    const saraAfter = await sara.get('/api/bootstrap');
    assert.equal(saraAfter.data.pending_invites.length, 0);
    assert.ok(saraAfter.data.spaces.some((space) => space.key === `team:${family.id}` && space.role === 'member' && space.member_count === 2));

    const again = await amin.post(`/api/teams/${family.id}/invites`, { email: 'sara@example.com' });
    assert.equal(again.status, 409);
    assert.ok(again.data.fields.email);
  });

  await step('shares team contacts and tasks, while personal data stays separate', async () => {
    const saraTeam = await sara.get(`/api/contacts?space=team:${family.id}`);
    assert.equal(saraTeam.status, 200);
    assert.equal(saraTeam.data.count, 0);
    assert.equal((await sara.get(`/api/tasks?space=team:${family.id}`)).data.count, 0);

    const contactCreated = await amin.post(`/api/contacts?space=team:${family.id}`, {
      name: 'مامان',
      phone: '09120000000',
      company_role: 'خانه',
      tags: ['خانواده'],
    });
    assert.equal(contactCreated.status, 201);
    familyContact = contactCreated.data.contact;

    const taskCreated = await amin.post(`/api/tasks?space=team:${family.id}`, {
      title: 'خرید میوه',
      due_date: '2026-12-19',
      contact_id: familyContact.id,
      assignee: 'سارا',
    });
    assert.equal(taskCreated.status, 201);
    familyGiftTask = taskCreated.data.task;

    // Sara sees the shared records and can edit them.
    const saraContacts = await sara.get(`/api/contacts?space=team:${family.id}`);
    assert.deepEqual(saraContacts.data.contacts.map((item) => item.id), [familyContact.id]);
    const saraTasks = await sara.get(`/api/tasks?space=team:${family.id}`);
    assert.deepEqual(saraTasks.data.tasks.map((item) => item.id), [familyGiftTask.id]);
    const saraEdit = await sara.patch(`/api/contacts/${familyContact.id}?space=team:${family.id}`, { notes: 'زنگ بزن' });
    assert.equal(saraEdit.status, 200);
    assert.equal(saraEdit.data.contact.notes, 'زنگ بزن');
    const saraDone = await sara.patch(`/api/tasks/${familyGiftTask.id}?space=team:${family.id}`, { completed: true });
    assert.equal(saraDone.status, 200);
    assert.equal(saraDone.data.task.completed, true);
    const aminSees = await amin.get(`/api/tasks/${familyGiftTask.id}?space=team:${family.id}`);
    assert.equal(aminSees.data.task.completed, true);
    assert.equal(aminSees.data.task.assignee, 'سارا');

    const saraCreated = await sara.post(`/api/contacts?space=team:${family.id}`, { name: 'بابا', phone: '09121111111' });
    assert.equal(saraCreated.status, 201);
    const teamList = await amin.get(`/api/contacts?space=team:${family.id}`);
    assert.equal(teamList.data.count, 2);
    assert.ok(teamList.data.contacts.some((item) => item.name === 'بابا'));

    // Team records never appear in a personal space, and the reverse is true too.
    const aminPersonalContacts = await amin.get('/api/contacts?space=personal');
    assert.equal(aminPersonalContacts.data.count, 2);
    assert.ok(!aminPersonalContacts.data.contacts.some((item) => item.name === 'مامان'));
    assert.ok(!teamList.data.contacts.some((item) => item.name === 'دکتر رضایی'));
    assert.equal((await sara.get('/api/contacts?space=personal')).data.count, 0);

    // A task cannot be linked to a contact from a different space.
    const crossSpace = await amin.post('/api/tasks?space=personal', { title: 'نامعتبر', contact_id: familyContact.id });
    assert.equal(crossSpace.status, 400);
    assert.ok(crossSpace.data.fields.contact_id);

    // A non-member cannot read or change the team at all.
    assert.equal((await reza.get(`/api/contacts?space=team:${family.id}`)).status, 404);
    assert.equal((await reza.get(`/api/tasks?space=team:${family.id}`)).status, 404);
    assert.equal((await reza.get(`/api/teams/${family.id}`)).status, 404);
    assert.equal((await reza.post(`/api/teams/${family.id}/invites`, { email: 'someone@example.com' })).status, 404);
    assert.equal((await reza.post(`/api/contacts?space=team:${family.id}`, { name: 'نفوذی' })).status, 404);

    // The API token works in a team space that its owner belongs to.
    const viaToken = await new Client('api').get(`/api/v1/contacts?space=team:${family.id}`, { token: teamToken });
    assert.equal(viaToken.status, 200);
    assert.equal(viaToken.data.count, 2);
    const taskViaToken = await new Client('api').post(`/api/v1/tasks?space=team:${family.id}`, {
      title: 'کار از بافی',
      assignee: 'امین',
      due_date: '2026-12-22',
    }, { token: teamToken });
    assert.equal(taskViaToken.status, 201);
    familyTaskFromBuffy = taskViaToken.data.task;
    const openForSara = await sara.get(`/api/tasks?space=team:${family.id}&status=open`);
    assert.ok(openForSara.data.tasks.some((task) => task.id === familyTaskFromBuffy.id));
    assert.ok(openForSara.data.tasks.every((task) => !task.completed));
    assert.equal((await new Client('api').get('/api/v1/me', { token: teamToken })).data.spaces.some((space) => space.key === `team:${family.id}`), true);
  });

  await step('revokes an invite link, then lets a third member join', async () => {
    const invite = await amin.post(`/api/teams/${family.id}/invites`, { email: 'reza@example.com' });
    assert.equal(invite.status, 201);
    rezaInviteToken = invite.data.invite.token;

    const rezaBoot = await reza.get('/api/bootstrap');
    assert.equal(rezaBoot.data.pending_invites.length, 1);
    assert.equal(rezaBoot.data.pending_invites[0].team_name, 'خانواده');

    const detail = await amin.get(`/api/teams/${family.id}`);
    assert.equal(detail.status, 200);
    assert.equal(detail.data.members.length, 2);
    assert.equal(detail.data.invites.length, 1);
    rezaInviteId = detail.data.invites[0].id;
    assert.equal(detail.data.invites[0].url, `${BASE}/invite/${rezaInviteToken}`);

    assert.equal((await sara.delete(`/api/teams/${family.id}/invites/${rezaInviteId}`)).status, 200);
    const afterCancel = await reza.post(`/api/invites/${rezaInviteToken}/accept`);
    assert.equal(afterCancel.status, 410);
    assert.equal((await reza.get('/api/bootstrap')).data.pending_invites.length, 0);

    const fresh = await amin.post(`/api/teams/${family.id}/invites`, { email: 'reza@example.com' });
    assert.equal(fresh.status, 201);
    rezaInviteToken = fresh.data.invite.token;
    const joined = await reza.post(`/api/invites/${rezaInviteToken}/accept`);
    assert.equal(joined.status, 200);
    assert.equal(joined.data.team.member_count, 3);
    assert.equal(joined.data.already_member, false);

    const rezaContacts = await reza.get(`/api/contacts?space=team:${family.id}`);
    assert.equal(rezaContacts.data.count, 2);
    const rezaTask = await reza.post(`/api/tasks?space=team:${family.id}`, { title: 'کار رضا', assignee: 'رضا' });
    assert.equal(rezaTask.status, 201);
    assert.equal((await amin.get(`/api/tasks?space=team:${family.id}&status=open`)).data.tasks.some((task) => task.id === rezaTask.data.task.id), true);

    const already = await amin.post(`/api/teams/${family.id}/invites`, { email: 'reza@example.com' });
    assert.equal(already.status, 409);
    assert.equal((await amin.get(`/api/teams/${family.id}`)).data.team.member_count, 3);
  });

  await step('keeps other teams private from non-members, including API tokens', async () => {
    const created = await amin.post('/api/teams', { name: 'کار' });
    assert.equal(created.status, 201);
    workTeam = created.data.team;

    assert.equal((await sara.get(`/api/contacts?space=team:${workTeam.id}`)).status, 404);
    assert.equal((await sara.get(`/api/tasks?space=team:${workTeam.id}`)).status, 404);
    assert.equal((await sara.get(`/api/teams/${workTeam.id}`)).status, 404);

    const saraTokenRes = await sara.post('/api/tokens', { name: 'Sara API' });
    assert.equal(saraTokenRes.status, 201);
    const saraToken = saraTokenRes.data.token;
    assert.equal((await new Client('api').get(`/api/v1/contacts?space=team:${workTeam.id}`, { token: saraToken })).status, 404);
    assert.equal((await new Client('api').post(`/api/v1/tasks?space=team:${workTeam.id}`, { title: 'نفوذی' }, { token: saraToken })).status, 404);
    assert.equal((await new Client('api').get('/api/v1/contacts?space=team:0', { token: saraToken })).status, 400);
    assert.equal((await new Client('api').get('/api/v1/contacts?space=nope', { token: saraToken })).status, 400);
    assert.equal((await sara.delete(`/api/tokens/${saraTokenRes.data.token_info.id}`)).status, 200);

    // Amin is not a member of a team he did not join, even though he can create his own.
    assert.equal((await amin.get('/api/contacts?space=team:999999')).status, 404);
  });

  /* --------------------------- 7. Restart + persistence -------------------- */

  await step('keeps accounts, sessions, data and tokens after a server restart', async () => {
    await stopServer();
    await startServer();

    // Amin's existing session cookie is still valid because sessions live in the database.
    const me = await amin.get('/api/auth/me');
    assert.equal(me.status, 200);
    const boot = await amin.get('/api/bootstrap');
    assert.equal(boot.status, 200);
    assert.deepEqual(boot.data.spaces.map((space) => space.key), ['personal', `team:${family.id}`, `team:${workTeam.id}`]);

    const contacts = await amin.get('/api/contacts?space=personal');
    assert.equal(contacts.data.count, 2);
    assert.ok(contacts.data.contacts.some((item) => item.id === doctor.id && item.notes === 'یادداشت تازه'));
    const tasks = await amin.get('/api/tasks?space=personal');
    assert.equal(tasks.data.count, 2);
    assert.ok(tasks.data.tasks.some((item) => item.title === 'خرید هدیه تولد' && item.assignee === 'امین'));

    const teamContacts = await amin.get(`/api/contacts?space=team:${family.id}`);
    assert.equal(teamContacts.data.count, 2);
    const teamTasks = await amin.get(`/api/tasks?space=team:${family.id}`);
    assert.equal(teamTasks.data.count, 3);
    assert.ok(teamTasks.data.tasks.some((item) => item.id === familyGiftTask.id && item.completed === true));

    const viaToken = await new Client('api').get(`/api/v1/tasks?space=team:${family.id}`, { token: teamToken });
    assert.equal(viaToken.status, 200);
    assert.equal(viaToken.data.count, 3);

    // A fresh login also works against the same database.
    const freshAmin = new Client('fresh');
    const login = await freshAmin.post('/api/auth/login', { email: 'amin@example.com', password: 'password123' });
    assert.equal(login.status, 200);
    assert.equal((await freshAmin.get('/api/contacts?space=personal')).data.count, 2);
    assert.equal((await freshAmin.get('/api/tokens')).data.tokens.length, 1);
  });

  console.log(`\n${passed} checks passed.`);
}

try {
  await run();
} catch (error) {
  console.error('\nSmoke test failed:', error);
  if (serverLog) console.error('\n--- server log ---\n' + serverLog.slice(-3000));
  process.exitCode = 1;
} finally {
  await stopServer().catch(() => {});
  for (const suffix of ['', '-shm', '-wal']) {
    try {
      fs.rmSync(`${DB_PATH}${suffix}`, { force: true });
    } catch {
      /* ignore cleanup errors */
    }
  }
}
