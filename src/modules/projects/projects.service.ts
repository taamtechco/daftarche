import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { SpacesService, Space } from '../spaces/spaces.service.js';
import { ApiError } from '../../common/api-error.js';
import { textField, singleLine, parseTags, normSearch } from '../../common/utils.js';
import { ContactsService } from '../contacts/contacts.service.js';
import { CategoriesService } from '../categories/categories.service.js';

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService, private readonly spaces: SpacesService, private readonly contacts: ContactsService, private readonly categories: CategoriesService) {}
  private async all(sql: string, args: any[] = []) { return (await this.prisma.execute({ sql, args })).rows; }
  private async one(sql: string, args: any[] = []) { return (await this.prisma.execute({ sql, args })).rows[0] || null; }
  private async run(sql: string, args: any[] = []) { const r = await this.prisma.execute({ sql, args }); return { changes: Number(r.rowsAffected || 0), lastId: Number(r.lastInsertRowid || 0) }; }

  private PROJECT_SELECT = `SELECT p.*, k.name AS category_name, k.color AS category_color, c.name AS contact_name, c.phone AS contact_phone, (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.status != 'cancelled') AS task_total, (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.status = 'done') AS task_done FROM projects p LEFT JOIN categories k ON k.id = p.category_id LEFT JOIN contacts c ON c.id = p.contact_id`;

  projectJson(row: any) {
    let tags: string[] = [];
    try { const parsed = JSON.parse(row.tags || '[]'); if (Array.isArray(parsed)) tags = parsed.filter((t: any) => typeof t === 'string'); } catch { tags = []; }
    return {
      id: Number(row.id), name: row.name, description: row.description || '', status: row.status || 'planned',
      category_id: row.category_id === null || row.category_id === undefined ? null : Number(row.category_id),
      category_name: row.category_name || null, category_color: row.category_color || null,
      tags, due_date: row.due_date || null,
      contact_id: row.contact_id === null || row.contact_id === undefined ? null : Number(row.contact_id),
      contact_name: row.contact_name || null, contact_phone: row.contact_phone || null,
      task_total: Number(row.task_total || 0), task_done: Number(row.task_done || 0),
      created_at: row.created_at, updated_at: row.updated_at,
    };
  }

  async findRow(space: Space, id: number) {
    const filter = this.spaces.spaceFilter(space, 'p');
    return this.one(`${this.PROJECT_SELECT} WHERE p.id = ? AND ${filter.sql}`, [id, ...filter.args]);
  }

  async parseInput(body: any, space: Space, partial: boolean) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ApiError(400, 'بدنه درخواست باید یک شیء JSON باشد.');
    const errors: Record<string, string> = {};
    const out: any = {};
    const has = (k: string) => Object.prototype.hasOwnProperty.call(body, k);
    if (!partial || has('name')) out.name = textField(body.name, 'name', 'نام پروژه', { max: 120, required: true }, errors);
    if (!partial || has('description')) out.description = textField(body.description, 'description', 'توضیحات', { max: 2000, multiline: true }, errors);
    if (!partial || has('status')) {
      const status = has('status') ? singleLine(body.status) : 'planned';
      if (!['planned', 'active', 'on_hold', 'done'].includes(status)) errors.status = 'وضعیت پروژه باید planned، active، on_hold یا done باشد.';
      else out.status = status;
    }
    if (!partial || has('due_date')) {
      const rawDue = body.due_date;
      if (rawDue === undefined || rawDue === null || rawDue === '') out.due_date = null;
      else if (typeof rawDue !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(rawDue.trim())) errors.due_date = 'تاریخ سررسید باید به شکل YYYY-MM-DD و یک تاریخ واقعی باشد.';
      else out.due_date = rawDue.trim();
    }
    if (!partial || has('tags')) out.tags = JSON.stringify(parseTags(body.tags, errors));
    if (!partial || has('category_id')) {
      const raw = body.category_id;
      if (raw === undefined || raw === null || raw === '') out.category_id = null;
      else {
        const numeric = Number(raw);
        const category = Number.isInteger(numeric) && numeric > 0 ? await this.categories.findRow(space, numeric) : null;
        if (!category || category.kind !== 'project') errors.category_id = 'دسته‌بندی پروژه در این فضا پیدا نشد.';
        else out.category_id = numeric;
      }
    }
    if (!partial || has('contact_id')) {
      const raw = body.contact_id;
      if (raw === undefined || raw === null || raw === '') out.contact_id = null;
      else {
        const numeric = Number(raw);
        const contact = Number.isInteger(numeric) && numeric > 0 ? await this.contacts.findRow(space, numeric) : null;
        if (!contact) errors.contact_id = 'مخاطب انتخاب‌شده در این فضا پیدا نشد.';
        else out.contact_id = numeric;
      }
    }
    if (Object.keys(errors).length) throw new ApiError(400, 'لطفاً خطاهای فرم را برطرف کنید.', errors);
    return out;
  }

  async list(space: Space, status = 'all', q = '', categoryId = '', tag = '') {
    const filter = this.spaces.spaceFilter(space, 'p');
    const rows = await this.all(`${this.PROJECT_SELECT} WHERE ${filter.sql}`, filter.args);
    let projects = rows.map((r: any) => this.projectJson(r));
    if (status && status !== 'all') projects = projects.filter((p: any) => p.status === status);
    if (categoryId !== '' && categoryId !== undefined && categoryId !== null) projects = projects.filter((p: any) => String(p.category_id) === String(categoryId));
    const wantedTag = singleLine(tag).toLocaleLowerCase('fa');
    if (wantedTag) projects = projects.filter((p: any) => p.tags.some((v: string) => v.toLocaleLowerCase('fa') === wantedTag));
    const query = typeof q === 'string' ? q.trim() : '';
    if (query) {
      const needle = normSearch(query);
      projects = projects.filter((p: any) => normSearch([p.name, p.description, p.tags.join(' ')].join(' ')).includes(needle));
    }
    return projects;
  }

  async create(space: Space, body: any, userId: number) {
    const values = await this.parseInput(body || {}, space, false);
    const now = new Date().toISOString();
    const result = await this.run(`INSERT INTO projects (owner_user_id, team_id, name, description, status, category_id, tags, due_date, contact_id, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [space.ownerUserId, space.teamId, values.name, values.description, values.status, values.category_id, values.tags, values.due_date, values.contact_id, userId, now, now]);
    const row = await this.findRow(space, result.lastId);
    return this.projectJson(row);
  }

  async get(space: Space, id: number) {
    const row = await this.findRow(space, id);
    if (!row) throw new ApiError(404, 'پروژه پیدا نشد.');
    return this.projectJson(row);
  }

  async update(space: Space, id: number, body: any) {
    const existing = await this.findRow(space, id);
    if (!existing) throw new ApiError(404, 'پروژه پیدا نشد.');
    const values = await this.parseInput(body || {}, space, true);
    const keys = Object.keys(values);
    if (keys.length) {
      const sets = keys.map((k) => `${k} = ?`).join(', ');
      await this.run(`UPDATE projects SET ${sets}, updated_at = ? WHERE id = ?`, [...keys.map((k) => values[k]), new Date().toISOString(), id]);
    }
    const row = await this.findRow(space, id);
    return this.projectJson(row);
  }

  async delete(space: Space, id: number) {
    const existing = await this.findRow(space, id);
    if (!existing) throw new ApiError(404, 'پروژه پیدا نشد.');
    const now = new Date().toISOString();
    await this.run('UPDATE tasks SET project_id = NULL, updated_at = ? WHERE project_id = ?', [now, id]);
    await this.run('DELETE FROM projects WHERE id = ?', [id]);
    return { ok: true };
  }
}