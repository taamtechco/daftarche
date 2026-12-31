import { PrismaClient } from '@prisma/client';

/**
 * Open the server database (PostgreSQL via Prisma Postgres).
 *
 * The connection string comes from DATABASE_URL. It must never be committed.
 * The schema itself lives in prisma/schema.prisma and is applied with
 * `prisma migrate deploy` (also run by `npm start`).
 *
 * The existing API code talks to a small SQL store interface
 * (`execute({ sql, args })` with `?` placeholders). This module keeps that
 * interface on top of Prisma Client, so every route keeps working unchanged.
 */
export async function openDatabase(options = {}) {
  const url = options.url || process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL is not set. Add your Prisma Postgres connection string to the environment.');
  }

  const prisma = new PrismaClient({
    datasources: { db: { url } },
    log: ['error'],
  });
  await prisma.$connect();

  const { execute } = createExecutor(prisma);
  return {
    prisma,
    execute,
    async close() {
      await prisma.$disconnect();
    },
  };
}

/** Tables whose primary key is an auto-incrementing `id` column. */
const TABLES_WITH_ID = new Set([
  'users',
  'api_tokens',
  'teams',
  'team_invites',
  'contacts',
  'tasks',
  'categories',
  'projects',
  'reminders',
  'sms_messages',
  'notes',
]);

/** Convert SQLite-style `?` placeholders to PostgreSQL `$1, $2, ...`. */
function toPgSql(sql) {
  let index = 0;
  return sql.replace(/\?/g, () => `$${++index}`);
}

function createExecutor(prisma) {
  async function execute({ sql, args = [] }) {
    const text = String(sql || '').trim();
    const pgSql = toPgSql(text);
    const insert = /^INSERT\s+INTO\s+"?([a-z_]+)"?/i.exec(text);
    const wantsId =
      insert && TABLES_WITH_ID.has(insert[1].toLowerCase()) && !/returning\s+/i.test(text);

    if (/^(SELECT|WITH)\b/i.test(text) || wantsId) {
      const statement = wantsId ? `${pgSql} RETURNING id` : pgSql;
      const rows = await prisma.$queryRawUnsafe(statement, ...args);
      return {
        rows: Array.isArray(rows) ? rows : [],
        rowsAffected: wantsId ? 1 : (Array.isArray(rows) ? rows.length : 0),
        lastInsertRowid: wantsId ? Number(rows[0]?.id || 0) : 0,
      };
    }

    const affected = await prisma.$executeRawUnsafe(pgSql, ...args);
    return {
      rows: [],
      rowsAffected: Number(affected || 0),
      lastInsertRowid: 0,
    };
  }

  return { execute };
}
