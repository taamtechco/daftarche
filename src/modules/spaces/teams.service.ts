import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import * as crypto from 'node:crypto';
import { singleLine, normalizeEmail, isValidEmail, textField } from '../../common/utils.js';
import { ApiError } from '../../common/api-error.js';

const INVITE_DAYS = 7;

@Injectable()
export class TeamsService {
  constructor(private readonly prisma: PrismaService) {}
  private async all(sql: string, args: any[] = []) { return (await this.prisma.execute({ sql, args })).rows; }
  private async one(sql: string, args: any[] = []) { return (await this.prisma.execute({ sql, args })).rows[0] || null; }
  private async run(sql: string, args: any[] = []) { const r = await this.prisma.execute({ sql, args }); return { changes: Number(r.rowsAffected || 0), lastId: Number(r.lastInsertRowid || 0) }; }

  teamJson(row: any) {
    return { id: Number(row.id), name: row.name, role: row.role, member_count: Number(row.member_count), created_at: row.created_at };
  }

  async teamForUser(userId: number, teamId: number) {
    return this.one(`SELECT t.id, t.name, t.created_at, m.role, (SELECT COUNT(*) FROM team_members mm WHERE mm.team_id = t.id) AS member_count FROM teams t JOIN team_members m ON m.team_id = t.id AND m.user_id = ? WHERE t.id = ?`, [userId, teamId]);
  }

  async listSpaces(userId: number) {
    const teams = await this.all(`SELECT t.id, t.name, t.created_at, m.role, (SELECT COUNT(*) FROM team_members mm WHERE mm.team_id = t.id) AS member_count FROM teams t JOIN team_members m ON m.team_id = t.id AND m.user_id = ? ORDER BY t.created_at ASC, t.id ASC`, [userId]);
    return [
      { key: 'personal', type: 'personal', name: 'فضای شخصی', role: 'owner', member_count: 1 },
      ...teams.map((row: any) => ({ key: `team:${Number(row.id)}`, type: 'team', id: Number(row.id), name: row.name, role: row.role, member_count: Number(row.member_count), created_at: row.created_at })),
    ];
  }

  async createTeam(userId: number, nameRaw: any) {
    const errors: Record<string, string> = {};
    const name = textField(nameRaw, 'name', 'نام تیم', { max: 80, required: true }, errors);
    if (Object.keys(errors).length) throw new ApiError(400, 'لطفاً خطاهای فرم را برطرف کنید.', errors);
    const now = new Date().toISOString();
    const result = await this.run('INSERT INTO teams (name, created_by, created_at) VALUES (?, ?, ?)', [name, userId, now]);
    await this.run('INSERT INTO team_members (team_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)', [result.lastId, userId, 'owner', now]);
    const team = await this.teamForUser(userId, result.lastId);
    return { team: this.teamJson(team), space: { key: `team:${result.lastId}`, type: 'team', name } };
  }

  async getTeam(userId: number, teamId: number, baseUrl: string) {
    const team = await this.teamForUser(userId, teamId);
    if (!team) throw new ApiError(404, 'تیم پیدا نشد یا شما عضو آن نیستید.');
    const members = await this.all(`SELECT u.id, u.name, u.email, m.role, m.joined_at FROM team_members m JOIN users u ON u.id = m.user_id WHERE m.team_id = ? ORDER BY CASE m.role WHEN 'owner' THEN 0 ELSE 1 END, m.joined_at ASC, u.id ASC`, [teamId]);
    const invites = await this.all(`SELECT i.id, i.email, i.token, i.created_at, i.expires_at, i.invited_by, u.name AS invited_by_name FROM team_invites i JOIN users u ON u.id = i.invited_by WHERE i.team_id = ? AND i.accepted_at IS NULL AND i.revoked_at IS NULL ORDER BY i.created_at DESC, i.id DESC`, [teamId]);
    return {
      team: this.teamJson(team),
      members: members.map((row: any) => ({ id: Number(row.id), name: row.name, email: row.email, role: row.role, joined_at: row.joined_at })),
      invites: invites.map((row: any) => ({ id: Number(row.id), email: row.email, token: row.token, url: `${baseUrl}/invite/${row.token}`, invited_by_name: row.invited_by_name, created_at: row.created_at, expires_at: new Date(Number(row.expires_at)).toISOString(), expired: Number(row.expires_at) <= Date.now() })),
    };
  }

  async createInvite(userId: number, userEmail: string, teamId: number, emailRaw: any, baseUrl: string) {
    const team = await this.teamForUser(userId, teamId);
    if (!team) throw new ApiError(404, 'تیم پیدا نشد یا شما عضو آن نیستید.');
    const email = normalizeEmail(emailRaw);
    if (!isValidEmail(email)) throw new ApiError(400, 'ایمیل معتبر وارد کنید.', { email: 'ایمیل معتبر وارد کنید.' });
    if (email === userEmail) throw new ApiError(400, 'نمی‌توانید خودتان را به تیم دعوت کنید.', { email: 'این ایمیل متعلق به خود شماست.' });
    const existingUser: any = await this.one('SELECT id FROM users WHERE email = ?', [email]);
    if (existingUser) {
      const membership = await this.one('SELECT 1 AS found FROM team_members WHERE team_id = ? AND user_id = ?', [teamId, existingUser.id]);
      if (membership) throw new ApiError(409, 'این فرد از قبل عضو تیم است.', { email: 'این ایمیل از قبل عضو تیم است.' });
    }
    const now = Date.now();
    const created = new Date().toISOString();
    await this.run('UPDATE team_invites SET revoked_at = ? WHERE team_id = ? AND email = ? AND accepted_at IS NULL AND revoked_at IS NULL', [created, teamId, email]);
    const token = crypto.randomBytes(24).toString('base64url');
    const expiresAt = now + INVITE_DAYS * 24 * 60 * 60 * 1000;
    const result = await this.run('INSERT INTO team_invites (team_id, email, token, invited_by, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)', [teamId, email, token, userId, created, expiresAt]);
    return { invite: { id: result.lastId, email, token, url: `${baseUrl}/invite/${token}`, invited_by_name: (await this.one('SELECT name FROM users WHERE id = ?', [userId]))?.name, created_at: created, expires_at: new Date(expiresAt).toISOString(), expired: false } };
  }

  async revokeInvite(userId: number, teamId: number, inviteId: number) {
    const team = await this.teamForUser(userId, teamId);
    if (!team) throw new ApiError(404, 'تیم پیدا نشد یا شما عضو آن نیستید.');
    const invite = await this.one('SELECT id FROM team_invites WHERE id = ? AND team_id = ?', [inviteId, teamId]);
    if (!invite) throw new ApiError(404, 'دعوت‌نامه پیدا نشد.');
    await this.run('UPDATE team_invites SET revoked_at = COALESCE(revoked_at, ?) WHERE id = ?', [new Date().toISOString(), inviteId]);
    return { ok: true };
  }

  async inviteByToken(token: string) {
    if (typeof token !== 'string' || !token || token.length > 200) return null;
    return this.one(`SELECT i.*, t.name AS team_name, u.name AS invited_by_name FROM team_invites i JOIN teams t ON t.id = i.team_id JOIN users u ON u.id = i.invited_by WHERE i.token = ?`, [token]);
  }

  inviteBlockReason(invite: any) {
    if (invite.accepted_at) return { status: 410, message: 'این دعوت‌نامه قبلاً پذیرفته شده است.' };
    if (invite.revoked_at) return { status: 410, message: 'این دعوت‌نامه لغو شده است.' };
    if (Number(invite.expires_at) <= Date.now()) return { status: 410, message: 'این دعوت‌نامه منقضی شده است. از عضو تیم بخواهید دعوت تازه‌ای بفرستد.' };
    return null;
  }

  async acceptInvite(userId: number, userEmail: string, token: string) {
    const invite = await this.inviteByToken(token);
    if (!invite) throw new ApiError(404, 'دعوت‌نامه پیدا نشد.');
    const blocked = this.inviteBlockReason(invite);
    if (blocked) throw new ApiError(blocked.status, blocked.message);
    if (invite.email !== userEmail) throw new ApiError(403, `این دعوت‌نامه برای ${invite.email} صادر شده است. با همان ایمیل وارد شوید.`);
    const existing = await this.one('SELECT role FROM team_members WHERE team_id = ? AND user_id = ?', [invite.team_id, userId]);
    if (!existing) await this.run('INSERT INTO team_members (team_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)', [invite.team_id, userId, 'member', new Date().toISOString()]);
    await this.run('UPDATE team_invites SET accepted_at = ?, accepted_by = ? WHERE id = ?', [new Date().toISOString(), userId, invite.id]);
    const team = await this.teamForUser(userId, Number(invite.team_id));
    return { team: this.teamJson(team), already_member: Boolean(existing) };
  }

  async pendingInvitesForUser(user: any) {
    const rows = await this.all(`SELECT i.token, i.email, i.created_at, i.expires_at, i.team_id, t.name AS team_name, u.name AS invited_by_name FROM team_invites i JOIN teams t ON t.id = i.team_id JOIN users u ON u.id = i.invited_by WHERE i.email = ? AND i.accepted_at IS NULL AND i.revoked_at IS NULL AND i.expires_at > ? ORDER BY i.created_at DESC, i.id DESC`, [user.email, Date.now()]);
    return rows.map((row: any) => ({ token: row.token, email: row.email, team_id: Number(row.team_id), team_name: row.team_name, invited_by_name: row.invited_by_name, created_at: row.created_at, expires_at: new Date(Number(row.expires_at)).toISOString() }));
  }
}