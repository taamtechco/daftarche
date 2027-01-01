import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { SpacesService, Space } from '../spaces/spaces.service.js';
import { ApiError } from '../../common/api-error.js';
import { textField, singleLine, isValidIsoDateTime } from '../../common/utils.js';

@Injectable()
export class RemindersService {
  constructor(private readonly prisma: PrismaService, private readonly spaces: SpacesService) {}
  private async all(sql: string, args: any[] = []) { return (await this.prisma.execute({ sql, args })).rows; }
  private async one(sql: string, args: any[] = []) { return (await this.prisma.execute({ sql, args })).rows[0] || null; }
  private async run(sql: string, args: any[] = []) { const r = await this.prisma.execute({ sql, args }); return { changes: Number(r.rowsAffected || 0), lastId: Number(r.lastInsertRowid || 0) }; }

  reminderJson(row: any) {
    return { id: Number(row.id), title: row.title, note: row.note || '', remind_at: row.remind_at, only_me: Boolean(row.only_me), done: Boolean(row.done), created_by: Number(row.created_by), created_by_name: row.created_by_name || '', created_at: row.created_at, updated_at: row.updated_at };
  }

  async findRow(space: Space, id: number) {
    const filter = this.spaces.spaceFilter(space, 'r');
    return this.one(`SELECT r.*, u.name AS created_by_name FROM reminders r JOIN users u ON u.id = r.created_by WHERE r.id = ? AND ${filter.sql}`, [id, ...filter.args]);
  }

  parseInput(body: any, space: Space, partial: boolean) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ApiError(400, 'بدنه درخواست باید یک شیء JSON باشد.');
    const errors: Record<string, string> = {};
    const out: any = {};
    const has = (k: string) => Object.prototype.hasOwnProperty.call(body, k);
    if (!partial || has('title')) out.title = textField(body.title, 'title', 'عنوان یادآور', { max: 160, required: true }, errors);
    if (!partial || has('note')) out.note = textField(body.note, 'note', 'توضیح', { max: 1000, multiline: true }, errors);
    if (!partial || has('remind_at')) {
      if (!isValidIsoDateTime(body.remind_at)) errors.remind_at = 'زمان یادآور باید به شکل ISO و یک زمان واقعی باشد.';
      else out.remind_at = new Date(body.remind_at).toISOString();
    }
    if (!partial || has('only_me')) {
      if (has('only_me') && typeof body.only_me !== 'boolean') errors.only_me = 'only_me باید true یا false باشد.';
      else out.only_me = has('only_me') ? (body.only_me ? 1 : 0) : (space.type === 'personal' ? 1 : 0);
    }
    if (partial && has('done')) {
      if (typeof body.done !== 'boolean') errors.done = 'done باید true یا false باشد.';
      else out.done = body.done ? 1 : 0;
    }
    if (Object.keys(errors).length) throw new ApiError(400, 'لطفاً خطاهای فرم را برطرف کنید.', errors);
    return out;
  }

  async list(space: Space, status = 'all') {
    const filter = this.spaces.spaceFilter(space, 'r');
    const rows = await this.all(`SELECT r.*, u.name AS created_by_name FROM reminders r JOIN users u ON u.id = r.created_by WHERE ${filter.sql} ORDER BY r.remind_at ASC, r.id ASC`, filter.args);
    let reminders = rows.map((r: any) => this.reminderJson(r));
    if (status === 'open') reminders = reminders.filter((item: any) => !item.done);
    else if (status === 'done') reminders = reminders.filter((item: any) => item.done);
    return reminders;
  }

  async create(space: Space, body: any, userId: number) {
    const values = await this.parseInput(body || {}, space, false);
    const now = new Date().toISOString();
    const result = await this.run(`INSERT INTO reminders (owner_user_id, team_id, title, note, remind_at, only_me, done, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
      [space.ownerUserId, space.teamId, values.title, values.note, values.remind_at, values.only_me, userId, now, now]);
    return this.reminderJson(await this.findRow(space, result.lastId));
  }

  async get(space: Space, id: number) {
    const row = await this.findRow(space, id);
    if (!row) throw new ApiError(404, 'یادآور پیدا نشد.');
    return this.reminderJson(row);
  }

  async update(space: Space, id: number, body: any) {
    const existing = await this.findRow(space, id);
    if (!existing) throw new ApiError(404, 'یادآور پیدا نشد.');
    const values = await this.parseInput(body || {}, space, true);
    const keys = Object.keys(values);
    if (keys.length) {
      await this.run(`UPDATE reminders SET ${keys.map((k) => `${k} = ?`).join(', ')}, updated_at = ? WHERE id = ?`, [...keys.map((k) => values[k]), new Date().toISOString(), id]);
    }
    return this.reminderJson(await this.findRow(space, id));
  }

  async delete(space: Space, id: number) {
    const existing = await this.findRow(space, id);
    if (!existing) throw new ApiError(404, 'یادآور پیدا نشد.');
    await this.run('DELETE FROM reminders WHERE id = ?', [id]);
    return { ok: true };
  }
}