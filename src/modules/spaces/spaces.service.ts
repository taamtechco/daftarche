import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ApiError } from '../../common/api-error.js';

export type Space = { key: string; type: 'personal' | 'team'; teamId: number | null; ownerUserId: number | null; userId: number; role: string; name?: string };

@Injectable()
export class SpacesService {
  constructor(private readonly prisma: PrismaService) {}

  parseSpaceKey(raw: any) {
    if (raw === undefined || raw === null) return { type: 'personal' as const };
    if (typeof raw !== 'string') throw new ApiError(400, 'فضای انتخاب‌شده معتبر نیست. از personal یا team:<id> استفاده کنید.');
    const value = raw.trim();
    if (!value || value === 'personal') return { type: 'personal' as const };
    const match = /^team:([1-9]\d{0,14})$/.exec(value);
    if (!match) throw new ApiError(400, 'فضای انتخاب‌شده معتبر نیست. از personal یا team:<id> استفاده کنید.');
    return { type: 'team' as const, teamId: Number(match[1]) };
  }

  async resolveSpace(user: any, raw: any): Promise<Space> {
    const parsed = this.parseSpaceKey(raw);
    if (parsed.type === 'personal') {
      return { key: 'personal', type: 'personal', teamId: null, ownerUserId: Number(user.id), userId: Number(user.id), role: 'owner' };
    }
    const row: any = (await this.prisma.execute({
      sql: `SELECT t.id, t.name, t.created_at, m.role FROM teams t JOIN team_members m ON m.team_id = t.id AND m.user_id = ? WHERE t.id = ?`,
      args: [user.id, parsed.teamId],
    })).rows[0];
    if (!row) throw new ApiError(404, 'این فضا پیدا نشد یا دسترسی به آن ندارید.');
    return { key: `team:${Number(row.id)}`, type: 'team', teamId: Number(row.id), ownerUserId: null, userId: Number(user.id), role: row.role, name: row.name };
  }

  spaceFilter(space: Space, alias = '') {
    const prefix = alias ? `${alias}.` : '';
    if (space.type === 'personal') return { sql: `${prefix}owner_user_id = ?`, args: [space.ownerUserId] };
    return { sql: `${prefix}team_id = ?`, args: [space.teamId] };
  }
}