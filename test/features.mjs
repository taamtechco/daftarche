// Focused API test for the Android-app features: categories, projects, task statuses,
// SMS scheduling, task-status SMS and reminders. Uses a temporary SQLite file.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { startTestDatabase } from './testdb.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.FEATURES_PORT || 3198);
const BASE = `http://127.0.0.1:${PORT}`;
let testDb = null;
let server = null;
let log = '';

async function start() {
  server = spawn(process.execPath, ['dist/main.js'], {
    cwd: ROOT,
    env: {
      ...process.env,
      PORT: String(PORT),
      HOST: '127.0.0.1',
      DATABASE_URL: testDb.url,
      TURSO_DATABASE_URL: '',
      TURSO_AUTH_TOKEN: '',
      TURSO_DATABASE_URL: '',
      SMS_PROVIDER: '',
      SMS_WEBHOOK_URL: '',
      KAVENEGAR_API_KEY: '',
      PUBLIC_BASE_URL: BASE,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout.on('data', (c) => (log += c));
  server.stderr.on('data', (c) => (log += c));
  for (let i = 0; i < 150; i += 1) {
    try {
      if ((await fetch(`${BASE}/healthz`)).ok) return;
    } catch {}
    await sleep(100);
  }
  throw new Error(`server did not start:\n${log}`);
}

async function stop() {
  if (!server || server.exitCode !== null) return;
  server.kill('SIGTERM');
  const timeout = sleep(4000).then(() => 'timeout');
  if ((await Promise.race([once(server, 'exit'), timeout])) === 'timeout') {
    server.kill('SIGKILL');
    await once(server, 'exit');
  }
}

class Client {
  constructor() {
    this.cookie = '';
  }
  async req(method, pathname, body, token) {
    const headers = { Accept: 'application/json' };
    if (this.cookie) headers.Cookie = this.cookie;
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(`${BASE}${pathname}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const setCookie = res.headers.get('set-cookie') || '';
    const m = /af_session=([^;]+)/.exec(setCookie);
    if (m) this.cookie = `af_session=${m[1]}`;
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {}
    return { status: res.status, data };
  }
  get(p, token) { return this.req('GET', p, undefined, token); }
  post(p, b, token) { return this.req('POST', p, b, token); }
  patch(p, b, token) { return this.req('PATCH', p, b, token); }
  delete(p, token) { return this.req('DELETE', p, undefined, token); }
}

let passed = 0;
async function step(name, fn) {
  await fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

async function run() {
  console.log(`Daftarche feature test — ${BASE}`);
  testDb = await startTestDatabase('features');
  await start();
  const c = new Client();
  assert.equal((await c.post('/api/auth/register', { name: 'تست', email: 'features@example.com', password: 'password123' })).status, 201);
  const token = (await c.post('/api/tokens', { name: 'Android' })).data.token;
  const api = (method, p, b) => c.req(method, p, b, token);
  const q = 'space=personal';

  const contact = await api('POST', `/api/v1/contacts?${q}`, { name: 'مریم رضایی', phone: '09121234567' });
  assert.equal(contact.status, 201);
  const contactId = contact.data.contact.id;

  let taskCatId;
  let projectCatId;
  let projectId;
  let taskId;
  let reminderId;
  let smsId;

  await step('creates separate task and project categories', async () => {
    const t = await api('POST', `/api/v1/categories?${q}`, { kind: 'task', name: 'فروش', color: '#167a63' });
    assert.equal(t.status, 201);
    taskCatId = t.data.category.id;
    const p = await api('POST', `/api/v1/categories?${q}`, { kind: 'project', name: 'محصول', color: '#2563eb' });
    assert.equal(p.status, 201);
    projectCatId = p.data.category.id;
    assert.equal((await api('GET', `/api/v1/categories?${q}&kind=task`, undefined)).data.count, 1);
    assert.equal((await api('POST', `/api/v1/categories?${q}`, { kind: 'other', name: 'بد' })).status, 400);
    assert.equal((await api('POST', `/api/v1/categories?${q}`, { kind: 'task', color: '#2563eb' })).status, 400);
  });

  await step('creates a project with category, tags, status and progress', async () => {
    const bad = await api('POST', `/api/v1/projects?${q}`, { name: 'بد', category_id: taskCatId, tags: ['x'] });
    assert.equal(bad.status, 400);
    assert.ok(bad.data.fields.category_id);
    const res = await api('POST', `/api/v1/projects?${q}`, { name: 'اپ موبایل', description: 'نسخه اندروید', status: 'active', category_id: projectCatId, tags: ['فلاتر', 'اندروید'] });
    assert.equal(res.status, 201);
    projectId = res.data.project.id;
    assert.equal(res.data.project.category_name, 'محصول');
    assert.deepEqual(res.data.project.tags, ['فلاتر', 'اندروید']);
    const list = await api('GET', `/api/v1/projects?${q}&status=active&category_id=${projectCatId}&tag=${encodeURIComponent('فلاتر')}`);
    assert.equal(list.data.count, 1);
  });

  await step('creates a task with project, category, tags, status and SMS template', async () => {
    const res = await api('POST', `/api/v1/tasks?${q}`, {
      title: 'تماس با مشتری',
      due_date: '2026-12-25',
      contact_id: contactId,
      project_id: projectId,
      category_id: projectCatId,
      status: 'in_progress',
      tags: ['فوری'],
      notify_on_status_change: true,
      status_sms_template: '{name} عزیز، «{task}» در پروژه {project} اکنون {status} است.',
    });
    assert.equal(res.status, 400);
    assert.ok(res.data.fields.category_id, 'a project category cannot be used for a task');
    const ok = await api('POST', `/api/v1/tasks?${q}`, {
      title: 'تماس با مشتری',
      due_date: '2026-12-25',
      contact_id: contactId,
      project_id: projectId,
      category_id: taskCatId,
      status: 'in_progress',
      tags: ['فوری'],
      notify_on_status_change: true,
      status_sms_template: '{name} عزیز، «{task}» در پروژه {project} اکنون {status} است.',
    });
    assert.equal(ok.status, 201);
    taskId = ok.data.task.id;
    assert.equal(ok.data.task.status, 'in_progress');
    assert.equal(ok.data.task.project_name, 'اپ موبایل');
    assert.equal(ok.data.task.category_name, 'فروش');
    assert.deepEqual(ok.data.task.tags, ['فوری']);
    assert.equal(ok.data.task.notify_on_status_change, true);
    const list = await api('GET', `/api/v1/tasks?${q}&status=in_progress&project_id=${projectId}&category_id=${taskCatId}&tag=${encodeURIComponent('فوری')}`);
    assert.equal(list.data.count, 1);
    const project = await api('GET', `/api/v1/projects/${projectId}?${q}`);
    assert.equal(project.data.project.task_total, 1);
    assert.equal(project.data.project.task_done, 0);
  });

  await step('changing task status queues an editable rendered SMS once', async () => {
    const done = await api('PATCH', `/api/v1/tasks/${taskId}?${q}`, { status: 'done' });
    assert.equal(done.status, 200);
    assert.equal(done.data.task.status, 'done');
    assert.equal(done.data.task.completed, true);
    assert.ok(done.data.sms_queued);
    const again = await api('PATCH', `/api/v1/tasks/${taskId}?${q}`, { status: 'done' });
    assert.equal(again.data.sms_queued, null, 'same status does not send another SMS');
    const sms = await api('GET', `/api/v1/sms?${q}&status=scheduled`);
    assert.equal(sms.data.count, 1);
    assert.equal(sms.data.sms.configured, false);
    assert.equal(sms.data.messages[0].kind, 'task_status');
    assert.equal(sms.data.messages[0].phone, '09121234567');
    assert.equal(sms.data.messages[0].task_id, taskId);
    assert.match(sms.data.messages[0].body, /مریم رضایی/);
    assert.match(sms.data.messages[0].body, /تماس با مشتری/);
    assert.match(sms.data.messages[0].body, /اپ موبایل/);
    assert.match(sms.data.messages[0].body, /انجام‌شده/);
  });

  await step('reopening a task works through status and legacy completed fields', async () => {
    const reopened = await api('PATCH', `/api/v1/tasks/${taskId}?${q}`, { completed: false });
    assert.equal(reopened.data.task.status, 'todo');
    assert.equal(reopened.data.task.completed, false);
    assert.equal(reopened.data.task.completed_at, null);
    const doneLegacy = await api('PATCH', `/api/v1/tasks/${taskId}?${q}`, { completed: true });
    assert.equal(doneLegacy.data.task.status, 'done');
    const tasks = await api('GET', `/api/v1/tasks?${q}&status=done`);
    assert.equal(tasks.data.count, 1);
    const open = await api('GET', `/api/v1/tasks?${q}&status=open`);
    assert.equal(open.data.count, 0);
    const project = await api('GET', `/api/v1/projects/${projectId}?${q}`);
    assert.equal(project.data.project.task_done, 1);
  });

  await step('supports cancelled task status without counting it as open or done', async () => {
    const created = await api('POST', `/api/v1/tasks?${q}`, { title: 'کار لغو شدنی', due_date: '2026-12-26' });
    assert.equal(created.status, 201);
    const id = created.data.task.id;
    const cancelled = await api('PATCH', `/api/v1/tasks/${id}?${q}`, { status: 'cancelled' });
    assert.equal(cancelled.status, 200);
    assert.equal(cancelled.data.task.status, 'cancelled');
    assert.equal(cancelled.data.task.completed, false);
    assert.equal(cancelled.data.task.completed_at, null);
    const byStatus = await api('GET', `/api/v1/tasks?${q}&status=cancelled`);
    assert.equal(byStatus.data.count, 1);
    assert.equal(byStatus.data.tasks[0].id, id);
    const open = await api('GET', `/api/v1/tasks?${q}&status=open`);
    assert.equal(open.data.count, 0);
    assert.ok(!open.data.tasks.some((task) => task.id === id));
    const doneList = await api('GET', `/api/v1/tasks?${q}&status=done`);
    assert.ok(!doneList.data.tasks.some((task) => task.id === id));
    // The quick complete toggle must not revive or complete a cancelled task.
    const toggle = await api('PATCH', `/api/v1/tasks/${id}?${q}`, { completed: true });
    assert.equal(toggle.status, 200);
    assert.equal(toggle.data.task.status, 'cancelled');
    assert.equal(toggle.data.task.completed, false);
    const toggleBack = await api('PATCH', `/api/v1/tasks/${id}?${q}`, { completed: false });
    assert.equal(toggleBack.data.task.status, 'cancelled');
    // Changing the status explicitly works again.
    const reopened = await api('PATCH', `/api/v1/tasks/${id}?${q}`, { status: 'todo' });
    assert.equal(reopened.data.task.status, 'todo');
    assert.equal(reopened.data.task.completed, false);
    assert.equal((await api('GET', `/api/v1/tasks?${q}&status=open`)).data.count, 1);
    assert.equal((await api('DELETE', `/api/v1/tasks/${id}?${q}`)).status, 200);
    const bad = await api('PATCH', `/api/v1/tasks/${taskId}?${q}`, { status: 'nope' });
    assert.equal(bad.status, 400);
    assert.match(bad.data.fields.status, /cancelled/);
  });

  await step('creates, updates, filters and deletes reminders', async () => {
    const future = new Date(Date.now() + 3600_000).toISOString();
    const bad = await api('POST', `/api/v1/reminders?${q}`, { title: 'بدون زمان' });
    assert.equal(bad.status, 400);
    const created = await api('POST', `/api/v1/reminders?${q}`, { title: 'پیگیری قرارداد', note: 'با تیم فروش', remind_at: future, only_me: true });
    assert.equal(created.status, 201);
    reminderId = created.data.reminder.id;
    assert.equal(created.data.reminder.only_me, true);
    assert.equal(created.data.reminder.done, false);
    const openList = await api('GET', `/api/v1/reminders?${q}&status=open`);
    assert.equal(openList.data.count, 1);
    const done = await api('PATCH', `/api/v1/reminders/${reminderId}?${q}`, { done: true });
    assert.equal(done.data.reminder.done, true);
    assert.equal((await api('GET', `/api/v1/reminders?${q}&status=done`)).data.count, 1);
    assert.equal((await api('PATCH', `/api/v1/reminders/${reminderId}?${q}`, { remind_at: 'not-a-date' })).status, 400);
  });

  await step('schedules, edits, cancels, retries and deletes manual SMS', async () => {
    const future = new Date(Date.now() + 7200_000).toISOString();
    const future2 = new Date(Date.now() + 9000_000).toISOString();
    const bad = await api('POST', `/api/v1/sms?${q}`, { contact_id: contactId });
    assert.equal(bad.status, 400, 'body is required');
    const created = await api('POST', `/api/v1/sms?${q}`, { contact_id: contactId, body: 'سلام مریم، فردا تماس می‌گیرم.', scheduled_at: future });
    assert.equal(created.status, 201);
    smsId = created.data.message.id;
    assert.equal(created.data.message.phone, '09121234567');
    assert.equal(created.data.message.status, 'scheduled');
    assert.equal(created.data.sms.configured, false);
    const edited = await api('PATCH', `/api/v1/sms/${smsId}?${q}`, { body: 'سلام مریم، پس‌فردا تماس می‌گیرم.', scheduled_at: future2 });
    assert.equal(edited.status, 200);
    assert.match(edited.data.message.body, /پس‌فردا/);
    const canceled = await api('POST', `/api/v1/sms/${smsId}/cancel?${q}`);
    assert.equal(canceled.data.message.status, 'canceled');
    assert.equal((await api('PATCH', `/api/v1/sms/${smsId}?${q}`, { body: 'نه' })).status, 409);
    const retried = await api('POST', `/api/v1/sms/${smsId}/retry?${q}`, { scheduled_at: future2 });
    assert.equal(retried.data.message.status, 'scheduled');
    assert.equal((await api('POST', `/api/v1/sms?${q}`, { phone: '123', body: 'کوتاه' })).status, 400);
    const list = await api('GET', `/api/v1/sms?${q}&status=scheduled`);
    // Three task-status SMS (done, reopen, done) plus the rescheduled manual one.
    assert.equal(list.data.count, 4);
  });

  await step('sends SMS with the phone SIM (sender=phone) and reports the result', async () => {
    const now = new Date().toISOString();
    const created = await api('POST', `/api/v1/sms?${q}`, { phone: '09120001111', body: 'پیامک با گوشی من', scheduled_at: now, sender: 'phone' });
    assert.equal(created.status, 201);
    assert.equal(created.data.message.sender, 'phone');
    assert.equal(created.data.message.status, 'scheduled');
    const id = created.data.message.id;
    // The server SMS panel must not send a message that belongs to the phone.
    const dispatch = await api('POST', `/api/v1/sms/dispatch?${q}`, {});
    assert.equal(dispatch.data.result.sent, 0);
    let row = (await api('GET', `/api/v1/sms/${id}?${q}`)).data.message;
    assert.equal(row.status, 'scheduled');
    // A panel message cannot be marked sent through the phone endpoint.
    assert.equal((await api('POST', `/api/v1/sms/${smsId}/sent?${q}`, {})).status, 409);
    const sent = await api('POST', `/api/v1/sms/${id}/sent?${q}`, {});
    assert.equal(sent.status, 200);
    assert.equal(sent.data.message.status, 'sent');
    assert.equal(sent.data.message.provider_id, 'phone');
    assert.ok(sent.data.message.sent_at);
    const another = await api('POST', `/api/v1/sms?${q}`, { phone: '09120002222', body: 'ناموفق', scheduled_at: now, sender: 'phone' });
    const failed = await api('POST', `/api/v1/sms/${another.data.message.id}/failed?${q}`, { error: 'اعتبار سیم‌کارت تمام شد' });
    assert.equal(failed.status, 200);
    assert.equal(failed.data.message.status, 'failed');
    assert.match(failed.data.message.error, /اعتبار/);
    assert.equal((await api('POST', `/api/v1/sms?${q}`, { phone: '09120003333', body: 'x', sender: 'other' })).status, 400);
    assert.equal((await api('DELETE', `/api/v1/sms/${id}?${q}`)).status, 200);
    assert.equal((await api('DELETE', `/api/v1/sms/${another.data.message.id}?${q}`)).status, 200);
  });

  await step('deleting categories and projects keeps tasks with links cleared', async () => {
    assert.equal((await api('DELETE', `/api/v1/projects/${projectId}?${q}`)).status, 200);
    let task = (await api('GET', `/api/v1/tasks/${taskId}?${q}`)).data.task;
    assert.equal(task.project_id, null);
    assert.equal(task.project_name, null);
    assert.equal((await api('DELETE', `/api/v1/categories/${taskCatId}?${q}`)).status, 200);
    task = (await api('GET', `/api/v1/tasks/${taskId}?${q}`)).data.task;
    assert.equal(task.category_id, null);
    assert.equal(task.title, 'تماس با مشتری');
    assert.equal((await api('DELETE', `/api/v1/reminders/${reminderId}?${q}`)).status, 200);
    assert.equal((await api('DELETE', `/api/v1/sms/${smsId}?${q}`)).status, 200);
    assert.equal((await api('GET', `/api/v1/sms?${q}`)).data.count, 3, 'the manual SMS is gone; status SMS remain');
  });

  await step('all new endpoints reject unauthenticated and cross-user access', async () => {
    const anon = new Client();
    for (const p of ['/api/v1/projects', '/api/v1/categories', '/api/v1/reminders', '/api/v1/sms']) {
      assert.equal((await anon.get(p)).status, 401, p);
    }
    const other = new Client();
    assert.equal((await other.post('/api/auth/register', { name: 'دیگری', email: 'other@example.com', password: 'password123' })).status, 201);
    const otherToken = (await other.post('/api/tokens', { name: 'x' })).data.token;
    assert.equal((await other.get(`/api/v1/projects/${projectId}`, otherToken)).status, 404);
    assert.equal((await other.patch(`/api/v1/reminders/${reminderId}`, { done: true }, otherToken)).status, 404);
    assert.equal((await other.delete(`/api/v1/sms/${smsId}`, otherToken)).status, 404);
  });

  console.log(`\n${passed} feature checks passed.`);
}

try {
  await run();
} catch (error) {
  console.error('\nFeature test failed:', error);
  if (log) console.error('\n--- server log ---\n' + log.slice(-3000));
  process.exitCode = 1;
} finally {
  await stop().catch(() => {});
  if (testDb) await testDb.stop().catch(() => {});
}
