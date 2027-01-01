import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ApiError } from '../../common/api-error.js';
import * as crypto from 'node:crypto';

@Injectable()
export class TokensService {
  constructor(private readonly prisma: PrismaService) {}
  private async all(sql: string, args: any[] = []) { return (await this.prisma.execute({ sql, args })).rows; }
  private async one(sql: string, args: any[] = []) { return (await this.prisma.execute({ sql, args })).rows[0] || null; }
  private async run(sql: string, args: any[] = []) { const r = await this.prisma.execute({ sql, args }); return { changes: Number(r.rowsAffected || 0), lastId: Number(r.lastInsertRowid || 0) }; }

  async list(userId: number) {
    const rows = await this.all(`SELECT id, name, prefix, created_at, last_used_at FROM api_tokens WHERE user_id = ? AND revoked_at IS NULL ORDER BY created_at DESC, id DESC`, [userId]);
    return rows.map((row: any) => ({ id: Number(row.id), name: row.name, prefix: row.prefix, created_at: row.created_at, last_used_at: row.last_used_at || null }));
  }

  async create(userId: number, nameInput: any) {
    let name = String(nameInput ?? '').replace(/\s+/g, ' ').trim();
    if (!name) name = 'Buffy';
    if (name.length > 60) throw new ApiError(400, 'نام توکن نباید بیشتر از ۶۰ کاراکتر باشد.', { name: 'نام توکن طولانی است.' });
    const active: any = await this.one('SELECT COUNT(*) AS total FROM api_tokens WHERE user_id = ? AND revoked_at IS NULL', [userId]);
    if (Number(active?.total || 0) >= 20) throw new ApiError(400, 'حداکثر ۲۰ توکن فعال می‌توانید بسازید. توکن‌های قدیمی را لغو کنید.');
    const token = `af_${crypto.randomBytes(24).toString('base64url')}`;
    const created = new Date().toISOString();
    const prefix = token.slice(0, 10);
    const result = await this.run('INSERT INTO api_tokens (user_id, name, token_hash, prefix, created_at) VALUES (?, ?, ?, ?, ?)', [userId, name, crypto.createHash('sha256').update(token).digest('hex'), prefix, created]);
    return { token, token_info: { id: result.lastId, name, prefix, created_at: created, last_used_at: null } };
  }

  async revoke(userId: number, id: number) {
    const existing = await this.one('SELECT id FROM api_tokens WHERE id = ? AND user_id = ?', [id, userId]);
    if (!existing) throw new ApiError(404, 'توکن پیدا نشد.');
    await this.run('UPDATE api_tokens SET revoked_at = COALESCE(revoked_at, ?) WHERE id = ? AND user_id = ?', [new Date().toISOString(), id, userId]);
    return { ok: true };
  }
}