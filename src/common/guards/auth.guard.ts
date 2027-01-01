import { CanActivate, ExecutionContext, HttpException, Injectable } from '@nestjs/common';
import { FastifyRequest } from 'fastify';
import { PrismaService } from '../../prisma/prisma.service.js';
import * as crypto from 'node:crypto';

function sha256(v: string) { return crypto.createHash('sha256').update(v).digest('hex'); }
function cookieToken(req: any) {
  const m = /(?:^|;\s*)af_session=([^;]+)/.exec(req.headers?.cookie || '');
  return m ? decodeURIComponent(m[1]) : '';
}
function requestPath(req: any): string {
  return String(req?.url || req?.raw?.url || '').split('?')[0];
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<any>();
    const isV1 = requestPath(req).startsWith('/api/v1');
    if (isV1) {
      const match = /^Bearer\s+(.+)$/i.exec(String(req.headers.authorization || '').trim());
      if (!match || !match[1].trim()) throw new HttpException({ error: 'توکن API را در هدر Authorization با قالب «Bearer <token>» بفرستید.' }, 401);
      const row: any = (await this.prisma.execute({
        sql: `SELECT t.id AS token_id, t.user_id AS token_user_id, t.revoked_at, u.name AS user_name, u.email AS user_email, u.created_at AS user_created_at FROM api_tokens t JOIN users u ON u.id = t.user_id WHERE t.token_hash = ?`,
        args: [sha256(match[1].trim())],
      })).rows[0];
      if (!row || row.revoked_at) throw new HttpException({ error: 'توکن API معتبر نیست یا لغو شده است.' }, 401);
      await this.prisma.execute({ sql: 'UPDATE api_tokens SET last_used_at = ? WHERE id = ?', args: [new Date().toISOString(), Number(row.token_id)] });
      (req as any).user = { id: Number(row.token_user_id), name: row.user_name, email: row.user_email, created_at: row.user_created_at };
      (req as any).apiTokenId = Number(row.token_id);
      return true;
    }
    const token = cookieToken(req);
    if (!token) throw new HttpException({ error: 'برای ادامه باید وارد حساب خود شوید.' }, 401);
    const row: any = (await this.prisma.execute({
      sql: `SELECT u.id, u.name, u.email, u.created_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?`,
      args: [sha256(token), Date.now()],
    })).rows[0];
    if (!row) throw new HttpException({ error: 'برای ادامه باید وارد حساب خود شوید.' }, 401);
    (req as any).user = { id: Number(row.id), name: row.name, email: row.email, created_at: row.created_at };
    return true;
  }
}