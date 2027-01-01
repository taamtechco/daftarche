import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { SpacesService, Space } from '../spaces/spaces.service.js';
import { ApiError } from '../../common/api-error.js';
import { textField, singleLine } from '../../common/utils.js';

@Injectable()
export class NotesService {
  constructor(private readonly prisma: PrismaService, private readonly spaces: SpacesService) {}
  private async all(sql: string, args: any[] = []) { return (await this.prisma.execute({ sql, args })).rows; }
  private async one(sql: string, args: any[] = []) { return (await this.prisma.execute({ sql, args })).rows[0] || null; }
  private async run(sql: string, args: any[] = []) { const r = await this.prisma.execute({ sql, args }); return { changes: Number(r.rowsAffected || 0), lastId: Number(r.lastInsertRowid || 0) }; }

  noteJson(row: any) {
    let qa: any = [];
    try { qa = JSON.parse(row.ai_qa || '[]'); } catch { qa = []; }
    if (!Array.isArray(qa)) qa = [];
    return { id: Number(row.id), title: row.title || '', content: row.content || '', link: row.link || '', image: row.image || '', ai_qa: qa, created_at: row.created_at, updated_at: row.updated_at, created_by: row.created_by_name || row.created_by };
  }

  async findRow(space: Space, id: number) {
    const filter = this.spaces.spaceFilter(space, 'n');
    return this.one(`SELECT n.*, u.name AS created_by_name FROM notes n JOIN users u ON u.id = n.created_by WHERE n.id = ? AND ${filter.sql}`, [id, ...filter.args]);
  }

  parseInput(body: any, partial: boolean) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ApiError(400, 'بدنه درخواست باید یک شیء JSON باشد.');
    const errors: Record<string, string> = {};
    const out: any = {};
    const has = (k: string) => Object.prototype.hasOwnProperty.call(body, k);
    if (!partial || has('title')) out.title = textField(body.title, 'title', 'عنوان', { max: 200, required: !partial }, errors);
    if (!partial || has('content')) out.content = textField(body.content, 'content', 'متن', { max: 20000, multiline: true }, errors);
    if (!partial || has('link')) {
      const raw = body.link;
      if (raw === undefined || raw === null || raw === '') out.link = '';
      else { const v = singleLine(raw); if (v && !/^https?:\/\//i.test(v)) errors.link = 'لینک باید با http:// یا https:// شروع شود.'; else out.link = v; }
    }
    if (!partial || has('image')) {
      const raw = body.image;
      if (raw === undefined || raw === null || raw === '') out.image = '';
      else { const v = String(raw); if (v.length > 2500000) errors.image = 'حجم عکس بیش از حد مجاز است.'; else out.image = v; }
    }
    if (partial && has('ai_qa')) {
      if (!Array.isArray(body.ai_qa)) errors.ai_qa = 'ai_qa باید آرایه باشد.';
      else out.ai_qa = JSON.stringify(body.ai_qa);
    }
    if (Object.keys(errors).length) throw new ApiError(400, 'لطفاً خطاهای فرم را برطرف کنید.', errors);
    return out;
  }

  async list(space: Space) {
    const filter = this.spaces.spaceFilter(space, 'n');
    const rows = await this.all(`SELECT n.*, u.name AS created_by_name FROM notes n JOIN users u ON u.id = n.created_by WHERE ${filter.sql} ORDER BY n.updated_at DESC, n.id DESC`, filter.args);
    return rows.map((r: any) => this.noteJson(r));
  }

  async create(space: Space, body: any, userId: number) {
    const values = this.parseInput(body || {}, false);
    const now = new Date().toISOString();
    const result = await this.run(`INSERT INTO notes (owner_user_id, team_id, title, content, link, image, ai_qa, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [space.ownerUserId, space.teamId, values.title || '', values.content || '', values.link || '', values.image || '', '[]', userId, now, now]);
    const note = this.noteJson(await this.findRow(space, result.lastId));
    return note;
  }

  async get(space: Space, id: number) {
    const row = await this.findRow(space, id);
    if (!row) throw new ApiError(404, 'یادداشت پیدا نشد.');
    return this.noteJson(row);
  }

  async update(space: Space, id: number, body: any) {
    const existing = await this.findRow(space, id);
    if (!existing) throw new ApiError(404, 'یادداشت پیدا نشد.');
    const values = this.parseInput(body || {}, true);
    const keys = Object.keys(values);
    if (keys.length) {
      const sets = keys.map((k) => `${k} = ?`).join(', ');
      await this.run(`UPDATE notes SET ${sets}, updated_at = ? WHERE id = ?`, [...keys.map((k) => values[k]), new Date().toISOString(), id]);
    }
    const note = this.noteJson(await this.findRow(space, id));
    return note;
  }

  async delete(space: Space, id: number) {
    const existing = await this.findRow(space, id);
    if (!existing) throw new ApiError(404, 'یادداشت پیدا نشد.');
    await this.run('DELETE FROM notes WHERE id = ?', [id]);
    return;
  }
}