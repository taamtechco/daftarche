import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import * as crypto from 'node:crypto';

const SESSION_DAYS = 30;
const SCRYPT_KEYLEN = 64;

function sha256(value: string) { return crypto.createHash('sha256').update(value).digest('hex'); }
function newToken(bytes = 32) { return crypto.randomBytes(bytes).toString('base64url'); }
function hashPassword(password: string) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return `scrypt$${salt}$${hash}`;
}
function verifyPassword(password: string, stored: string) {
  try {
    const [scheme, salt, hash] = String(stored).split('$');
    if (scheme !== 'scrypt' || !salt || !hash) return false;
    const expected = Buffer.from(hash, 'hex');
    const actual = crypto.scryptSync(password, salt, expected.length);
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  } catch { return false; }
}
function nowIso() { return new Date().toISOString(); }
function normalizeEmail(v: any) { return typeof v === 'string' ? v.trim().toLowerCase() : ''; }
function isValidEmail(e: string) { return typeof e === 'string' && e.length <= 254 && /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(e); }

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async register(name: string, email: string, password: string) {
    const ne = normalizeEmail(email);
    if (!name || !ne || !password) throw new Error('missing');
    if (!isValidEmail(ne)) throw new Error('bad email');
    if (password.length < 8) throw new Error('short password');
    const existing = await this.prisma.execute({ sql: 'SELECT id FROM users WHERE email = ?', args: [ne] });
    if (existing.rows.length) throw new Error('duplicate');
    const res = await this.prisma.execute({
      sql: 'INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)',
      args: [name.trim(), ne, hashPassword(password), nowIso()],
    });
    return { id: Number(res.lastInsertRowid), name: name.trim(), email: ne, created_at: nowIso() };
  }

  async login(email: string, password: string) {
    const ne = normalizeEmail(email);
    const row: any = (await this.prisma.execute({ sql: 'SELECT id, name, email, password_hash, created_at FROM users WHERE email = ?', args: [ne] })).rows[0];
    if (!row || !verifyPassword(password, row.password_hash)) throw new Error('invalid');
    const token = newToken(32);
    const now = Date.now();
    await this.prisma.execute({ sql: 'DELETE FROM sessions WHERE expires_at <= ?', args: [now] });
    await this.prisma.execute({
      sql: 'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
      args: [sha256(token), Number(row.id), now + SESSION_DAYS * 24 * 60 * 60 * 1000, nowIso()],
    });
    return { token, user: { id: Number(row.id), name: row.name, email: row.email, created_at: row.created_at } };
  }

  async sessionUser(token: string) {
    if (!token) return null;
    const row: any = (await this.prisma.execute({
      sql: `SELECT u.id, u.name, u.email, u.created_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?`,
      args: [sha256(token), Date.now()],
    })).rows[0];
    return row ? { id: Number(row.id), name: row.name, email: row.email, created_at: row.created_at } : null;
  }

  async logout(token: string) {
    if (token) await this.prisma.execute({ sql: 'DELETE FROM sessions WHERE token_hash = ?', args: [sha256(token)] });
  }
}