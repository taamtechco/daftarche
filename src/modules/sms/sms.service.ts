import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { SpacesService, Space } from '../spaces/spaces.service.js';
import { ApiError } from '../../common/api-error.js';
import { textField, singleLine, toLatinDigits, isValidIsoDateTime } from '../../common/utils.js';
import { ContactsService } from '../contacts/contacts.service.js';

const SMS_SELECT = `SELECT s.*, c.name AS contact_name, t.title AS task_title FROM sms_messages s LEFT JOIN contacts c ON c.id = s.contact_id LEFT JOIN tasks t ON t.id = s.task_id`;

@Injectable()
export class SmsService {
  constructor(private readonly prisma: PrismaService, private readonly spaces: SpacesService, private readonly contacts: ContactsService) {}
  private async all(sql: string, args: any[] = []) { return (await this.prisma.execute({ sql, args })).rows; }
  private async one(sql: string, args: any[] = []) { return (await this.prisma.execute({ sql, args })).rows[0] || null; }
  private async run(sql: string, args: any[] = []) { const r = await this.prisma.execute({ sql, args }); return { changes: Number(r.rowsAffected || 0), lastId: Number(r.lastInsertRowid || 0) }; }

  config() {
    const provider = singleLine(process.env.SMS_PROVIDER || '').toLowerCase();
    if (singleLine(process.env.SMS_WEBHOOK_URL || '')) return { configured: true, provider: 'webhook' };
    if (provider === 'kavenegar' && singleLine(process.env.KAVENEGAR_API_KEY || '')) return { configured: true, provider: 'kavenegar' };
    return { configured: false, provider: provider || 'none' };
  }

  smsJson(row: any) {
    return { id: Number(row.id), kind: row.kind || 'manual', sender: row.sender || 'panel', phone: row.phone, body: row.body, scheduled_at: row.scheduled_at, status: row.status, provider_id: row.provider_id || '', error: row.error || '', sent_at: row.sent_at || null, contact_id: row.contact_id === null || row.contact_id === undefined ? null : Number(row.contact_id), contact_name: row.contact_name || null, task_id: row.task_id === null || row.task_id === undefined ? null : Number(row.task_id), task_title: row.task_title || null, created_at: row.created_at, updated_at: row.updated_at };
  }

  async findRow(space: Space, id: number) {
    const filter = this.spaces.spaceFilter(space, 's');
    return this.one(`${SMS_SELECT} WHERE s.id = ? AND ${filter.sql}`, [id, ...filter.args]);
  }

  parseSmsPhone(raw: any, errors: Record<string, string>) {
    const phone = toLatinDigits(textField(raw, 'phone', 'شماره تلفن', { max: 40, required: true }, errors));
    if (phone && !errors.phone) {
      const digits = phone.replace(/\D/g, '');
      if (!/^[0-9+\-().\s]+$/.test(phone) || digits.length < 10) errors.phone = 'شماره تلفن برای پیامک معتبر نیست.';
    }
    return phone;
  }

  async parseInput(body: any, space: Space, partial: boolean, existing: any) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ApiError(400, 'بدنه درخواست باید یک شیء JSON باشد.');
    const errors: Record<string, string> = {};
    const out: any = {};
    const has = (k: string) => Object.prototype.hasOwnProperty.call(body, k);
    if (!partial || has('contact_id')) {
      const raw = body.contact_id;
      if (raw === undefined || raw === null || raw === '') out.contact_id = null;
      else {
        const numeric = Number(raw);
        const contact = Number.isInteger(numeric) && numeric > 0 ? await this.contacts.findRow(space, numeric) : null;
        if (!contact) errors.contact_id = 'مخاطب انتخاب‌شده در این فضا پیدا نشد.';
        else { out.contact_id = numeric; if (!has('phone') || !singleLine(body.phone)) out.phone = contact.phone || ''; }
      }
    }
    if (has('phone') && singleLine(body.phone)) out.phone = this.parseSmsPhone(body.phone, errors);
    else if (!partial && !out.phone) out.phone = '';
    if (!partial && !errors.phone && !singleLine(out.phone)) errors.phone = 'شماره تلفن گیرنده را وارد کنید یا مخاطب دارای شماره انتخاب کنید.';
    if (!partial || has('body')) out.body = textField(body.body, 'body', 'متن پیامک', { max: 1000, multiline: true, required: true }, errors);
    if (!partial || has('scheduled_at')) {
      if (!has('scheduled_at') || body.scheduled_at === null || body.scheduled_at === '') out.scheduled_at = new Date().toISOString();
      else if (!isValidIsoDateTime(body.scheduled_at)) errors.scheduled_at = 'زمان ارسال باید به شکل ISO و یک زمان واقعی باشد.';
      else out.scheduled_at = new Date(body.scheduled_at).toISOString();
    }
    if (has('sender')) {
      const sender = singleLine(body.sender).toLowerCase();
      if (!['panel', 'phone'].includes(sender)) errors.sender = 'روش ارسال باید panel یا phone باشد.';
      else out.sender = sender;
    }
    if (Object.keys(errors).length) throw new ApiError(400, 'لطفاً خطاهای فرم را برطرف کنید.', errors);
    return out;
  }

  async list(space: Space, status = 'all', contactId = '') {
    const filter = this.spaces.spaceFilter(space, 's');
    const rows = await this.all(`${SMS_SELECT} WHERE ${filter.sql} ORDER BY s.scheduled_at DESC, s.id DESC`, filter.args);
    let messages = rows.map((r: any) => this.smsJson(r));
    if (status && status !== 'all') messages = messages.filter((item: any) => item.status === status);
    if (contactId !== '' && contactId !== undefined && contactId !== null) messages = messages.filter((item: any) => String(item.contact_id) === String(contactId));
    return messages;
  }

  async queue(space: Space, userId: number, contactId: number | null, kind: string, sender: string, phone: string, body: string, scheduledAt: string, taskId: number | null = null) {
    const now = new Date().toISOString();
    const smsSender = sender === 'phone' ? 'phone' : 'panel';
    const result = await this.run(`INSERT INTO sms_messages (owner_user_id, team_id, contact_id, task_id, kind, sender, phone, body, scheduled_at, status, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', ?, ?, ?)`,
      [space.ownerUserId, space.teamId, contactId, taskId, kind, smsSender, phone, body, scheduledAt || now, userId, now, now]);
    return result.lastId;
  }

  async create(space: Space, body: any, userId: number) {
    const values = await this.parseInput(body || {}, space, false, null);
    const id = await this.queue(space, userId, values.contact_id ?? null, 'manual', values.sender || 'panel', values.phone, values.body, values.scheduled_at);
    return this.smsJson(await this.findRow(space, id));
  }

  async get(space: Space, id: number) {
    const row = await this.findRow(space, id);
    if (!row) throw new ApiError(404, 'پیامک پیدا نشد.');
    return this.smsJson(row);
  }

  async update(space: Space, id: number, body: any) {
    const existing = await this.findRow(space, id);
    if (!existing) throw new ApiError(404, 'پیامک پیدا نشد.');
    if (existing.status !== 'scheduled') throw new ApiError(409, 'فقط پیامک زمان‌بندی‌شده را می‌توان ویرایش کرد.');
    const values = await this.parseInput(body || {}, space, true, existing);
    const keys = Object.keys(values);
    if (keys.length) await this.run(`UPDATE sms_messages SET ${keys.map((k) => `${k} = ?`).join(', ')}, updated_at = ? WHERE id = ?`, [...keys.map((k) => values[k]), new Date().toISOString(), id]);
    return this.smsJson(await this.findRow(space, id));
  }

  async cancel(space: Space, id: number) {
    const existing = await this.findRow(space, id);
    if (!existing) throw new ApiError(404, 'پیامک پیدا نشد.');
    if (existing.status !== 'scheduled') throw new ApiError(409, 'فقط پیامک زمان‌بندی‌شده را می‌توان لغو کرد.');
    await this.run("UPDATE sms_messages SET status = 'canceled', updated_at = ? WHERE id = ?", [new Date().toISOString(), id]);
    return this.smsJson(await this.findRow(space, id));
  }

  async retry(space: Space, id: number, body: any) {
    const existing = await this.findRow(space, id);
    if (!existing) throw new ApiError(404, 'پیامک پیدا نشد.');
    if (!['failed', 'canceled'].includes(existing.status)) throw new ApiError(409, 'این پیامک قابل ارسال دوباره نیست.');
    const raw = body?.scheduled_at;
    if (raw !== undefined && raw !== null && raw !== '' && !isValidIsoDateTime(raw)) throw new ApiError(400, 'زمان ارسال باید به شکل ISO و یک زمان واقعی باشد.');
    const scheduledAt = raw ? new Date(raw).toISOString() : new Date().toISOString();
    await this.run("UPDATE sms_messages SET status = 'scheduled', scheduled_at = ?, error = '', provider_id = '', sent_at = NULL, updated_at = ? WHERE id = ?", [scheduledAt, new Date().toISOString(), id]);
    return this.smsJson(await this.findRow(space, id));
  }

  async markSent(space: Space, id: number, body: any) {
    const existing = await this.findRow(space, id);
    if (!existing) throw new ApiError(404, 'پیامک پیدا نشد.');
    if ((existing.sender || 'panel') !== 'phone') throw new ApiError(409, 'این پیامک برای ارسال با گوشی ثبت نشده است.');
    if (existing.status !== 'scheduled') throw new ApiError(409, 'فقط پیامک زمان‌بندی‌شده را می‌توان ارسال‌شده علامت زد.');
    const now = new Date().toISOString();
    const providerId = singleLine(body?.provider_id || 'phone').slice(0, 80) || 'phone';
    await this.run("UPDATE sms_messages SET status = 'sent', sent_at = ?, provider_id = ?, error = '', updated_at = ? WHERE id = ?", [now, providerId, now, id]);
    return this.smsJson(await this.findRow(space, id));
  }

  async markFailed(space: Space, id: number, body: any) {
    const existing = await this.findRow(space, id);
    if (!existing) throw new ApiError(404, 'پیامک پیدا نشد.');
    if ((existing.sender || 'panel') !== 'phone') throw new ApiError(409, 'این پیامک برای ارسال با گوشی ثبت نشده است.');
    if (existing.status !== 'scheduled') throw new ApiError(409, 'فقط پیامک زمان‌بندی‌شده را می‌توان ناموفق علامت زد.');
    const message = singleLine(body?.error || 'ارسال با گوشی ناموفق بود.').slice(0, 300) || 'ارسال با گوشی ناموفق بود.';
    await this.run("UPDATE sms_messages SET status = 'failed', error = ?, updated_at = ? WHERE id = ?", [message, new Date().toISOString(), id]);
    return this.smsJson(await this.findRow(space, id));
  }

  async dispatch(limit = 20) {
    const cfg = this.config();
    if (!cfg.configured) return { sent: 0, failed: 0, configured: false };
    let sent = 0; let failed = 0;
    const rows = await this.all("SELECT * FROM sms_messages WHERE status = 'scheduled' AND sender = 'panel' AND scheduled_at <= ? ORDER BY scheduled_at ASC, id ASC LIMIT ?", [new Date().toISOString(), limit]);
    for (const row of rows) {
      const result = await this.sendViaProvider({ phone: row.phone, body: row.body });
      if (result.ok) { sent += 1; await this.run("UPDATE sms_messages SET status = 'sent', sent_at = ?, provider_id = ?, error = '', updated_at = ? WHERE id = ?", [new Date().toISOString(), result.providerId || '', new Date().toISOString(), row.id]); }
      else { failed += 1; await this.run("UPDATE sms_messages SET status = 'failed', error = ?, updated_at = ? WHERE id = ? AND status = 'scheduled'", [singleLine(result.error || 'ارسال ناموفق بود.').slice(0, 300), new Date().toISOString(), row.id]); }
    }
    return { sent, failed, configured: true };
  }

  private async sendViaProvider({ phone, body }: { phone: string; body: string }) {
    const cfg = this.config();
    if (!cfg.configured) return { ok: false, error: 'سرویس پیامک در سرور تنظیم نشده است.' };
    try {
      if (cfg.provider === 'kavenegar') {
        const form = new URLSearchParams();
        form.set('receptor', phone); form.set('message', body);
        if (singleLine(process.env.KAVENEGAR_SENDER || '')) form.set('sender', singleLine(process.env.KAVENEGAR_SENDER));
        const res = await fetch(`https://api.kavenegar.com/v1/${encodeURIComponent(String(process.env.KAVENEGAR_API_KEY).trim())}/sms/send.json`, { method: 'POST', body: form });
        const data: any = await res.json().catch(() => ({}));
        if (data?.return?.status === 200) return { ok: true, providerId: String(data?.entries?.[0]?.messageid || '') };
        return { ok: false, error: String(data?.return?.message || 'ارسال ناموفق بود.') };
      }
      const res = await fetch(singleLine(process.env.SMS_WEBHOOK_URL), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone, body }) });
      if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
      const data: any = await res.json().catch(() => ({}));
      return { ok: true, providerId: String(data?.id || '') };
    } catch (e: any) { return { ok: false, error: String(e?.message || e) }; }
  }

  async remove(space: Space, id: number) {
    const existing = await this.findRow(space, id);
    if (!existing) throw new ApiError(404, 'پیامک پیدا نشد.');
    await this.run('DELETE FROM sms_messages WHERE id = ?', [id]);
    return { ok: true };
  }
}