import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

const TABLES_WITH_ID = new Set([
  'users', 'api_tokens', 'teams', 'team_invites', 'contacts', 'tasks',
  'categories', 'projects', 'reminders', 'sms_messages', 'notes',
]);

function toPgSql(sql: string) {
  let index = 0;
  return sql.replace(/\?/g, () => `$${++index}`);
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect();
  }
  async onModuleDestroy() {
    await this.$disconnect();
  }

  async execute({ sql, args = [] }: { sql: string; args?: any[] }) {
    const text = String(sql || '').trim();
    const pgSql = toPgSql(text);
    const insert = /^INSERT\s+INTO\s+"?([a-z_]+)"?/i.exec(text);
    const wantsId =
      !!insert && TABLES_WITH_ID.has(insert[1].toLowerCase()) && !/returning\s+/i.test(text);

    if (/^(SELECT|WITH)\b/i.test(text) || wantsId) {
      const statement = wantsId ? `${pgSql} RETURNING id` : pgSql;
      const rows = await this.$queryRawUnsafe(statement, ...args);
      return {
        rows: Array.isArray(rows) ? rows : [],
        rowsAffected: wantsId ? 1 : (Array.isArray(rows) ? rows.length : 0),
        lastInsertRowid: wantsId ? Number((rows as any)[0]?.id || 0) : 0,
      };
    }

    const affected = await this.$executeRawUnsafe(pgSql, ...args);
    return { rows: [], rowsAffected: Number(affected || 0), lastInsertRowid: 0 };
  }
}