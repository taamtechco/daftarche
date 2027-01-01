import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { SpacesService, Space } from '../spaces/spaces.service.js';
import { ApiError } from '../../common/api-error.js';
import { toLatinDigits, normSearch, parseTags, textField, singleLine } from '../../common/utils.js';

@Injectable()
export class ContactsService {
  constructor(private readonly prisma: PrismaService, private readonly spaces: SpacesService) {}

  private async all(sql: string, args: any[] = []) { return (await this.prisma.execute({ sql, args })).rows; }
  private async one(sql: string, args: any[] = []) { return (await this.prisma.execute({ sql, args })).rows[0] || null; }
  private async run(sql: string, args: any[] = []) {
    const r = await this.prisma.execute({ sql, args });
    return { changes: Number(r.rowsAffected || 0), lastId: Number(r.lastInsertRowid || 0) };
  }

  contactJson(row: any) {
    let tags: string[] = [];
    try { const parsed = JSON.parse(row.tags || '[]'); if (Array.isArray(parsed)) tags = parsed.filter((t: any) => typeof t === 'string'); } catch { tags = []; }
    return { id: Number(row.id), name: row.name, phone: row.phone || '', company_role: row.company_role || '', notes: row.notes || '', tags, created_at: row.created_at, updated_at: row.updated_at };
  }

  parseContactInput(body: any, partial: boolean) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ApiError(400, 'بدنه درخواست باید یک شیء JSON باشد.');
    const errors: Record<string, string> = {};
    const out: any = {};
    const has = (k: string) => Object.prototype.hasOwnProperty.call(body, k);
    if (!partial || has('name')) out.name = textField(body.name, 'name', 'نام', { max: 100, required: true }, errors);
    if (!partial || has('phone')) {
      let phone = textField(body.phone, 'phone', 'شماره تلفن', { max: 40 }, errors);
      phone = toLatinDigits(phone);
      if (phone && !errors.phone) {
        const digits = phone.replace(/\D/g, '');
        if (!/^[0-9+\-().\s]+$/.test(phone) || digits.length < 3) errors.phone = 'شماره تلفن معتبر نیست.';
      }
      out.phone = phone;
    }
    if (!partial || has('company_role')) out.company_role = textField(body.company_role, 'company_role', 'شرکت یا سمت', { max: 120 }, errors);
    if (!partial || has('notes')) out.notes = textField(body.notes, 'notes', 'یادداشت', { max: 2000, multiline: true }, errors);
    if (!partial || has('tags')) out.tags = JSON.stringify(parseTags(body.tags, errors));
    if (Object.keys(errors).length) throw new ApiError(400, 'لطفاً خطاهای فرم را برطرف کنید.', errors);
    return out;
  }

  async list(space: Space, q: any) {
    const filter = this.spaces.spaceFilter(space, 'c');
    const rows = await this.all(`SELECT c.* FROM contacts c WHERE ${filter.sql} ORDER BY c.created_at DESC`, filter.args);
    let contacts = rows.map((r) => this.contactJson(r));
    contacts.sort((a, b) => a.name.localeCompare(b.name, 'fa') || a.id - b.id);
    const query = typeof q === 'string' ? q.trim() : '';
    if (query) {
      const needle = normSearch(query);
      contacts = contacts.filter((c) => normSearch([c.name, c.phone, c.company_role, c.notes, c.tags.join(' ')].join(' ')).includes(needle));
    }
    return contacts;
  }

  async findRow(space: Space, id: number) {
    const filter = this.spaces.spaceFilter(space, 'c');
    return this.one(`SELECT c.* FROM contacts c WHERE c.id = ? AND ${filter.sql}`, [id, ...filter.args]);
  }

  async create(space: Space, body: any, userId: number) {
    const values = this.parseContactInput(body || {}, false);
    const now = new Date().toISOString();
    const result = await this.run(
      `INSERT INTO contacts (owner_user_id, team_id, name, phone, company_role, notes, tags, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [space.ownerUserId, space.teamId, values.name, values.phone, values.company_role, values.notes, values.tags, userId, now, now],
    );
    const row = await this.findRow(space, result.lastId);
    return this.contactJson(row);
  }

  async get(space: Space, id: number) {
    const row = await this.findRow(space, id);
    if (!row) throw new ApiError(404, 'مخاطب پیدا نشد.');
    return this.contactJson(row);
  }

  async update(space: Space, id: number, body: any) {
    const existing = await this.findRow(space, id);
    if (!existing) throw new ApiError(404, 'مخاطب پیدا نشد.');
    const values = this.parseContactInput(body || {}, true);
    const keys = Object.keys(values);
    if (keys.length) {
      const sets = keys.map((k) => `${k} = ?`).join(', ');
      await this.run(`UPDATE contacts SET ${sets}, updated_at = ? WHERE id = ?`, [...keys.map((k) => values[k]), new Date().toISOString(), id]);
    }
    const row = await this.findRow(space, id);
    return this.contactJson(row);
  }

  async delete(space: Space, id: number) {
    const existing = await this.findRow(space, id);
    if (!existing) throw new ApiError(404, 'مخاطب پیدا نشد.');
    const now = new Date().toISOString();
    await this.run('UPDATE tasks SET contact_id = NULL, updated_at = ? WHERE contact_id = ?', [now, id]);
    await this.run('UPDATE projects SET contact_id = NULL, updated_at = ? WHERE contact_id = ?', [now, id]);
    await this.run('UPDATE sms_messages SET contact_id = NULL, updated_at = ? WHERE contact_id = ?', [now, id]);
    await this.run('DELETE FROM contacts WHERE id = ?', [id]);
    return { ok: true };
  }
}