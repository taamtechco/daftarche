import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { SpacesService, Space } from '../spaces/spaces.service.js';
import { ApiError } from '../../common/api-error.js';
import { textField, singleLine, parseTags, normSearch, isValidIsoDate } from '../../common/utils.js';
import { ContactsService } from '../contacts/contacts.service.js';
import { ProjectsService } from '../projects/projects.service.js';
import { CategoriesService } from '../categories/categories.service.js';

const TASK_STATUSES = ['todo', 'in_progress', 'waiting', 'done', 'cancelled'];
const TASK_STATUS_LABELS: Record<string, string> = { todo: 'برای انجام', in_progress: 'در حال انجام', waiting: 'در انتظار', done: 'انجام‌شده', cancelled: 'لغو شده' };

function statusOf(row: any) { if (TASK_STATUSES.includes(row.status)) return row.status; return row.completed ? 'done' : 'todo'; }
function defaultStatusSms(row: any, statusKey: string) { const name = row.contact_name ? `${row.contact_name} عزیز، ` : ''; const project = row.project_name ? ` (پروژه ${row.project_name})` : ''; return `سلام ${name}وضعیت «${row.title}»${project} به «${TASK_STATUS_LABELS[statusKey] || statusKey}» تغییر کرد.`; }
function renderStatusSms(template: string, row: any, statusKey: string) { const source = singleLine(template) ? template : defaultStatusSms(row, statusKey); const vars: Record<string, string> = { '{name}': row.contact_name || '', '{task}': row.title || '', '{project}': row.project_name || '', '{status}': TASK_STATUS_LABELS[statusKey] || statusKey }; let text = String(source); for (const [key, value] of Object.entries(vars)) text = text.split(key).join(value); return text.trim().slice(0, 1000); }
function taskSort(a: any, b: any) { if (a.completed !== b.completed) return a.completed ? 1 : -1; if (a.completed) return String(b.completed_at || '').localeCompare(String(a.completed_at || '')) || b.id - a.id; if (a.due_date !== b.due_date) { if (!a.due_date) return 1; if (!b.due_date) return -1; return a.due_date.localeCompare(b.due_date); } return String(b.created_at || '').localeCompare(String(a.created_at || '')) || b.id - a.id; }

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService, private readonly spaces: SpacesService, private readonly contacts: ContactsService, private readonly projects: ProjectsService, private readonly categories: CategoriesService) {}
  private async all(sql: string, args: any[] = []) { return (await this.prisma.execute({ sql, args })).rows; }
  private async one(sql: string, args: any[] = []) { return (await this.prisma.execute({ sql, args })).rows[0] || null; }
  private async run(sql: string, args: any[] = []) { const r = await this.prisma.execute({ sql, args }); return { changes: Number(r.rowsAffected || 0), lastId: Number(r.lastInsertRowid || 0) }; }

  private TASK_SELECT = `SELECT t.*, c.name AS contact_name, c.phone AS contact_phone, p.name AS project_name, k.name AS category_name, k.color AS category_color FROM tasks t LEFT JOIN contacts c ON c.id = t.contact_id LEFT JOIN projects p ON p.id = t.project_id LEFT JOIN categories k ON k.id = t.category_id`;

  taskJson(row: any) {
    const status = statusOf(row);
    let tags: string[] = [];
    try { const parsed = JSON.parse(row.tags || '[]'); if (Array.isArray(parsed)) tags = parsed.filter((t: any) => typeof t === 'string'); } catch { tags = []; }
    return {
      id: Number(row.id), title: row.title, due_date: row.due_date || null,
      contact_id: row.contact_id === null || row.contact_id === undefined ? null : Number(row.contact_id),
      contact_name: row.contact_name || null, contact_phone: row.contact_phone || null,
      assignee: row.assignee || '', completed: status === 'done', completed_at: row.completed_at || null,
      status, project_id: row.project_id === null || row.project_id === undefined ? null : Number(row.project_id),
      project_name: row.project_name || null,
      category_id: row.category_id === null || row.category_id === undefined ? null : Number(row.category_id),
      category_name: row.category_name || null, category_color: row.category_color || null,
      tags, notify_on_status_change: Boolean(row.notify_on_status_change),
      status_sms_template: row.status_sms_template || '', status_sms_default: defaultStatusSms(row, status),
      created_at: row.created_at, updated_at: row.updated_at,
    };
  }

  async findRow(space: Space, id: number) {
    const filter = this.spaces.spaceFilter(space, 't');
    return this.one(`${this.TASK_SELECT} WHERE t.id = ? AND ${filter.sql}`, [id, ...filter.args]);
  }

  async parseInput(body: any, space: Space, partial: boolean) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ApiError(400, 'بدنه درخواست باید یک شیء JSON باشد.');
    const errors: Record<string, string> = {};
    const out: any = {};
    const has = (k: string) => Object.prototype.hasOwnProperty.call(body, k);
    if (!partial || has('title')) out.title = textField(body.title, 'title', 'عنوان کار', { max: 160, required: true }, errors);
    if (!partial || has('due_date')) {
      const rawDue = body.due_date;
      if (rawDue === undefined || rawDue === null || rawDue === '') out.due_date = null;
      else if (typeof rawDue !== 'string' || !isValidIsoDate(rawDue.trim())) { errors.due_date = 'تاریخ سررسید باید به شکل YYYY-MM-DD و یک تاریخ واقعی باشد.'; out.due_date = null; }
      else out.due_date = rawDue.trim();
    }
    if (!partial || has('assignee')) out.assignee = textField(body.assignee, 'assignee', 'مسئول انجام', { max: 80 }, errors);
    if (!partial || has('contact_id')) {
      const rawContact = body.contact_id;
      if (rawContact === undefined || rawContact === null || rawContact === '') out.contact_id = null;
      else {
        const numeric = typeof rawContact === 'number' ? rawContact : /^[1-9]\d{0,14}$/.test(String(rawContact)) ? Number(rawContact) : NaN;
        if (!Number.isInteger(numeric) || numeric <= 0) { errors.contact_id = 'شناسه مخاطب معتبر نیست.'; out.contact_id = null; }
        else {
          const contact = await this.contacts.findRow(space, numeric);
          if (!contact) { errors.contact_id = 'مخاطب انتخاب‌شده در این فضا پیدا نشد.'; out.contact_id = null; }
          else out.contact_id = numeric;
        }
      }
    }
    if (!partial || has('status')) {
      const status = has('status') ? singleLine(body.status) : 'todo';
      if (!TASK_STATUSES.includes(status)) errors.status = 'وضعیت کار باید todo، in_progress، waiting، done یا cancelled باشد.';
      else out.status = status;
    }
    if (partial && has('completed')) {
      if (typeof body.completed !== 'boolean') errors.completed = 'وضعیت انجام باید true یا false باشد.';
      else out.completed = body.completed ? 1 : 0;
    }
    if (!partial || has('project_id')) {
      const raw = body.project_id;
      if (raw === undefined || raw === null || raw === '') out.project_id = null;
      else {
        const numeric = Number(raw);
        const project = Number.isInteger(numeric) && numeric > 0 ? await this.projects.findRow(space, numeric) : null;
        if (!project) errors.project_id = 'پروژه انتخاب‌شده در این فضا پیدا نشد.';
        else out.project_id = numeric;
      }
    }
    if (!partial || has('category_id')) {
      const raw = body.category_id;
      if (raw === undefined || raw === null || raw === '') out.category_id = null;
      else {
        const numeric = Number(raw);
        const category = Number.isInteger(numeric) && numeric > 0 ? await this.categories.findRow(space, numeric) : null;
        if (!category || category.kind !== 'task') errors.category_id = 'دسته‌بندی کار در این فضا پیدا نشد.';
        else out.category_id = numeric;
      }
    }
    if (!partial || has('tags')) out.tags = JSON.stringify(parseTags(body.tags, errors));
    if (!partial || has('notify_on_status_change')) {
      if (has('notify_on_status_change') && typeof body.notify_on_status_change !== 'boolean') errors.notify_on_status_change = 'notify_on_status_change باید true یا false باشد.';
      else out.notify_on_status_change = body.notify_on_status_change ? 1 : 0;
    }
    if (!partial || has('status_sms_template')) out.status_sms_template = textField(body.status_sms_template, 'status_sms_template', 'متن پیامک وضعیت', { max: 1000, multiline: true }, errors);
    if (Object.keys(errors).length) throw new ApiError(400, 'لطفاً خطاهای فرم را برطرف کنید.', errors);
    return out;
  }

  parseStatus(raw: any) {
    if (raw === undefined || raw === null || raw === '' || raw === 'all') return 'all';
    if (raw === 'open' || raw === 'done' || TASK_STATUSES.includes(raw)) return raw;
    throw new ApiError(400, 'وضعیت باید all، open، done یا یکی از وضعیت‌های کار باشد.');
  }

  async list(space: Space, opts: { status?: any; q?: any; projectId?: any; categoryId?: any; tag?: any } = {}) {
    const filter = this.spaces.spaceFilter(space, 't');
    const rows = await this.all(`${this.TASK_SELECT} WHERE ${filter.sql}`, filter.args);
    let tasks = rows.map((r: any) => this.taskJson(r)).sort(taskSort);
    const status = this.parseStatus(opts.status);
    if (status === 'open') tasks = tasks.filter((t: any) => t.status !== 'done' && t.status !== 'cancelled');
    else if (status === 'done') tasks = tasks.filter((t: any) => t.status === 'done');
    else if (TASK_STATUSES.includes(status)) tasks = tasks.filter((t: any) => t.status === status);
    if (opts.projectId !== '' && opts.projectId !== undefined && opts.projectId !== null) tasks = tasks.filter((t: any) => String(t.project_id) === String(opts.projectId));
    if (opts.categoryId !== '' && opts.categoryId !== undefined && opts.categoryId !== null) tasks = tasks.filter((t: any) => String(t.category_id) === String(opts.categoryId));
    const wantedTag = singleLine(opts.tag).toLocaleLowerCase('fa');
    if (wantedTag) tasks = tasks.filter((t: any) => t.tags.some((v: string) => v.toLocaleLowerCase('fa') === wantedTag));
    const query = typeof opts.q === 'string' ? opts.q.trim() : '';
    if (query) {
      const needle = normSearch(query);
      tasks = tasks.filter((t: any) => normSearch([t.title, t.assignee, t.contact_name || '', t.contact_phone || '', t.project_name || '', t.category_name || '', t.tags.join(' ')].join(' ')).includes(needle));
    }
    return tasks;
  }

  async create(space: Space, body: any, userId: number) {
    const values = await this.parseInput(body || {}, space, false);
    // validate status field default
    if (values.status === undefined) values.status = 'todo';
    if (values.completed === undefined) values.completed = 0;
    const now = new Date().toISOString();
    const newStatus = values.status;
    const completed = newStatus === 'done' ? 1 : 0;
    const completedAt = newStatus === 'done' ? now : null;
    const result = await this.run(`INSERT INTO tasks (owner_user_id, team_id, title, due_date, contact_id, assignee, completed, completed_at, status, project_id, category_id, tags, notify_on_status_change, status_sms_template, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [space.ownerUserId, space.teamId, values.title, values.due_date, values.contact_id, values.assignee, completed, completedAt, newStatus, values.project_id, values.category_id, values.tags, values.notify_on_status_change || 0, values.status_sms_template || '', userId, now, now]);
    const row = await this.findRow(space, result.lastId);
    return this.taskJson(row);
  }

  async get(space: Space, id: number) {
    const row = await this.findRow(space, id);
    if (!row) throw new ApiError(404, 'کار پیدا نشد.');
    return this.taskJson(row);
  }

  async update(space: Space, id: number, body: any, userId: number, smsSenderPref?: string) {
    const existing = await this.findRow(space, id);
    if (!existing) throw new ApiError(404, 'کار پیدا نشد.');
    const has = (k: string) => Object.prototype.hasOwnProperty.call(body || {}, k);
    const values = await this.parseInput(body || {}, space, true);
    const existingStatus = statusOf(existing);
    let newStatus = existingStatus;
    if (has('status') && values.status) newStatus = values.status;
    else if (has('completed')) newStatus = existingStatus === 'cancelled' ? 'cancelled' : values.completed ? 'done' : 'todo';
    delete values.status;
    delete values.completed;

    const now = new Date().toISOString();
    const sets: string[] = [];
    const args: any[] = [];
    for (const [key, value] of Object.entries(values)) { sets.push(`${key} = ?`); args.push(value); }
    sets.push('status = ?', 'completed = ?');
    args.push(newStatus, newStatus === 'done' ? 1 : 0);
    if (newStatus === 'done' && existingStatus !== 'done') { sets.push('completed_at = ?'); args.push(now); }
    else if (newStatus !== 'done' && existingStatus === 'done') { sets.push('completed_at = ?'); args.push(null); }
    sets.push('updated_at = ?');
    args.push(now, id);
    await this.run(`UPDATE tasks SET ${sets.join(', ')} WHERE id = ?`, args);

    const row = await this.findRow(space, id);
    let smsQueued: number | null = null;
    if (newStatus !== existingStatus && Boolean(row.notify_on_status_change) && row.contact_id && singleLine(row.contact_phone || '')) {
      const text = renderStatusSms(row.status_sms_template || '', row, newStatus);
      if (text) {
        const sender = (body?.sms_sender === 'phone') ? 'phone' : 'panel';
        smsQueued = await this.queueSms(space, userId, Number(row.contact_id), id, 'task_status', sender, row.contact_phone, text, now);
      }
    }
    return { task: this.taskJson(row), sms_queued: smsQueued };
  }

  async delete(space: Space, id: number) {
    const existing = await this.findRow(space, id);
    if (!existing) throw new ApiError(404, 'کار پیدا نشد.');
    const now = new Date().toISOString();
    await this.run('UPDATE sms_messages SET task_id = NULL, updated_at = ? WHERE task_id = ?', [now, id]);
    await this.run('DELETE FROM tasks WHERE id = ?', [id]);
    return { ok: true };
  }

  private async queueSms(space: Space, userId: number, contactId: number, taskId: number, kind: string, sender: string, phone: string, body: string, scheduledAt: string) {
    const now = new Date().toISOString();
    const smsSender = sender === 'phone' ? 'phone' : 'panel';
    const result = await this.run(`INSERT INTO sms_messages (owner_user_id, team_id, contact_id, task_id, kind, sender, phone, body, scheduled_at, status, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', ?, ?, ?)`,
      [space.ownerUserId, space.teamId, contactId, taskId, kind, smsSender, phone, body, scheduledAt || now, userId, now, now]);
    if (smsSender !== 'phone') {
      // dispatch handled by legacy timer; no-op here
    }
    return result.lastId;
  }
}