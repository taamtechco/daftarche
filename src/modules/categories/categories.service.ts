import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { SpacesService, Space } from '../spaces/spaces.service.js';
import { ApiError } from '../../common/api-error.js';
import { textField, singleLine, normSearch } from '../../common/utils.js';

const COLORS = ['#167a63', '#2563eb', '#d97706', '#dc2626', '#7c3aed', '#0891b2', '#65a30d', '#db2777'];

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService, private readonly spaces: SpacesService) {}
  private async all(sql: string, args: any[] = []) { return (await this.prisma.execute({ sql, args })).rows; }
  private async one(sql: string, args: any[] = []) { return (await this.prisma.execute({ sql, args })).rows[0] || null; }
  private async run(sql: string, args: any[] = []) { const r = await this.prisma.execute({ sql, args }); return { changes: Number(r.rowsAffected || 0), lastId: Number(r.lastInsertRowid || 0) }; }

  categoryJson(row: any) { return { id: Number(row.id), kind: row.kind, name: row.name, color: row.color || COLORS[0], created_at: row.created_at, updated_at: row.updated_at }; }

  async findRow(space: Space, id: number) {
    const filter = this.spaces.spaceFilter(space, 'k');
    return this.one(`SELECT k.* FROM categories k WHERE k.id = ? AND ${filter.sql}`, [id, ...filter.args]);
  }

  parseInput(body: any, partial: boolean, fixedKind: string | null, existing: any) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ApiError(400, 'بدنه درخواست باید یک شیء JSON باشد.');
    const errors: Record<string, string> = {};
    const out: any = {};
    const has = (k: string) => Object.prototype.hasOwnProperty.call(body, k);
    if (!partial || has('kind')) {
      const kind = has('kind') ? singleLine(body.kind) : fixedKind;
      if (!['task', 'project'].includes(kind as string)) errors.kind = 'نوع دسته‌بندی باید task یا project باشد.';
      else out.kind = kind;
    } else if (existing) out.kind = existing.kind;
    if (!partial || has('name')) out.name = textField(body.name, 'name', 'نام دسته‌بندی', { max: 80, required: true }, errors);
    if (!partial || has('color')) {
      const color = singleLine(body.color || COLORS[0]);
      if (!/^#[0-9a-fA-F]{6}$/.test(color)) errors.color = 'رنگ باید کد شش‌رقمی مثل #167a63 باشد.';
      else out.color = color;
    }
    if (Object.keys(errors).length) throw new ApiError(400, 'لطفاً خطاهای فرم را برطرف کنید.', errors);
    return out;
  }

  async list(space: Space, kind = '', q = '') {
    const filter = this.spaces.spaceFilter(space, 'k');
    let rows = await this.all(`SELECT k.* FROM categories k WHERE ${filter.sql} ORDER BY k.name ASC, k.id ASC`, filter.args);
    if (kind) rows = rows.filter((r: any) => r.kind === kind);
    const query = singleLine(q);
    if (query) {
      const needle = normSearch(query);
      rows = rows.filter((r: any) => normSearch(r.name).includes(needle));
    }
    return rows.map((r: any) => this.categoryJson(r));
  }

  async create(space: Space, body: any, userId: number) {
    const values = this.parseInput(body || {}, false, null, null);
    const now = new Date().toISOString();
    const result = await this.run(`INSERT INTO categories (owner_user_id, team_id, kind, name, color, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [space.ownerUserId, space.teamId, values.kind, values.name, values.color, now, now]);
    const row = await this.findRow(space, result.lastId);
    return this.categoryJson(row);
  }

  async get(space: Space, id: number) {
    const row = await this.findRow(space, id);
    if (!row) throw new ApiError(404, 'دسته‌بندی پیدا نشد.');
    return this.categoryJson(row);
  }

  async update(space: Space, id: number, body: any) {
    const existing = await this.findRow(space, id);
    if (!existing) throw new ApiError(404, 'دسته‌بندی پیدا نشد.');
    const values = this.parseInput(body || {}, true, null, existing);
    const keys = Object.keys(values);
    if (keys.length) {
      const sets = keys.map((k) => `${k} = ?`).join(', ');
      await this.run(`UPDATE categories SET ${sets}, updated_at = ? WHERE id = ?`, [...keys.map((k) => values[k]), new Date().toISOString(), id]);
    }
    const row = await this.findRow(space, id);
    return this.categoryJson(row);
  }

  async delete(space: Space, id: number) {
    const existing = await this.findRow(space, id);
    if (!existing) throw new ApiError(404, 'دسته‌بندی پیدا نشد.');
    const now = new Date().toISOString();
    if (existing.kind === 'task') await this.run('UPDATE tasks SET category_id = NULL, updated_at = ? WHERE category_id = ?', [now, id]);
    else await this.run('UPDATE projects SET category_id = NULL, updated_at = ? WHERE category_id = ?', [now, id]);
    await this.run('DELETE FROM categories WHERE id = ?', [id]);
    return { ok: true };
  }
}