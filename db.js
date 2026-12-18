import { createClient } from '@libsql/client';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Open the database.
 *
 * - No env vars: a local SQLite file in ./data/app.db (or $DATA_DIR/app.db).
 * - TURSO_DATABASE_URL + TURSO_AUTH_TOKEN: hosted libSQL (Turso) for cloud deploys.
 * - DATABASE_URL: explicit libSQL/SQLite URL override (file:... or libsql://...).
 */
export async function openDatabase(options = {}) {
  let url = options.url || process.env.TURSO_DATABASE_URL || process.env.DATABASE_URL;
  if (!url) {
    const dir = path.resolve(process.env.DATA_DIR || 'data');
    fs.mkdirSync(dir, { recursive: true });
    url = `file:${path.join(dir, 'app.db')}`;
  }
  if (url.startsWith('file:') && !url.includes(':memory:')) {
    const filePath = url.slice('file:'.length).split('?')[0];
    fs.mkdirSync(path.dirname(path.resolve(filePath)), { recursive: true });
  }
  const authToken = options.authToken ?? process.env.TURSO_AUTH_TOKEN ?? undefined;
  const db = createClient({
    url,
    authToken: authToken || undefined,
    intMode: 'number',
  });

  const schema = [
    `CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS api_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      prefix TEXT NOT NULL,
      created_at TEXT NOT NULL,
      last_used_at TEXT,
      revoked_at TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS teams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS team_members (
      team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
      joined_at TEXT NOT NULL,
      PRIMARY KEY (team_id, user_id)
    )`,
    `CREATE TABLE IF NOT EXISTS team_invites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      email TEXT NOT NULL,
      token TEXT NOT NULL UNIQUE,
      invited_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      accepted_at TEXT,
      accepted_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      revoked_at TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS contacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      team_id INTEGER REFERENCES teams(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      company_role TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      tags TEXT NOT NULL DEFAULT '[]',
      created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      CHECK ((owner_user_id IS NOT NULL AND team_id IS NULL) OR (owner_user_id IS NULL AND team_id IS NOT NULL))
    )`,
    `CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      team_id INTEGER REFERENCES teams(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      due_date TEXT,
      contact_id INTEGER REFERENCES contacts(id) ON DELETE SET NULL,
      assignee TEXT NOT NULL DEFAULT '',
      completed INTEGER NOT NULL DEFAULT 0,
      completed_at TEXT,
      created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      CHECK ((owner_user_id IS NOT NULL AND team_id IS NULL) OR (owner_user_id IS NULL AND team_id IS NOT NULL))
    )`,
    `CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      team_id INTEGER REFERENCES teams(id) ON DELETE CASCADE,
      kind TEXT NOT NULL CHECK (kind IN ('task', 'project')),
      name TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#167a63',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      CHECK ((owner_user_id IS NOT NULL AND team_id IS NULL) OR (owner_user_id IS NULL AND team_id IS NOT NULL))
    )`,
    `CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      team_id INTEGER REFERENCES teams(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'planned',
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      tags TEXT NOT NULL DEFAULT '[]',
      due_date TEXT,
      contact_id INTEGER REFERENCES contacts(id) ON DELETE SET NULL,
      created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      CHECK ((owner_user_id IS NOT NULL AND team_id IS NULL) OR (owner_user_id IS NULL AND team_id IS NOT NULL))
    )`,
    `CREATE TABLE IF NOT EXISTS reminders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      team_id INTEGER REFERENCES teams(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      remind_at TEXT NOT NULL,
      only_me INTEGER NOT NULL DEFAULT 0,
      done INTEGER NOT NULL DEFAULT 0,
      created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      CHECK ((owner_user_id IS NOT NULL AND team_id IS NULL) OR (owner_user_id IS NULL AND team_id IS NOT NULL))
    )`,
    `CREATE TABLE IF NOT EXISTS sms_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      team_id INTEGER REFERENCES teams(id) ON DELETE CASCADE,
      contact_id INTEGER REFERENCES contacts(id) ON DELETE SET NULL,
      task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
      kind TEXT NOT NULL DEFAULT 'manual',
      phone TEXT NOT NULL,
      body TEXT NOT NULL,
      scheduled_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'scheduled',
      provider_id TEXT NOT NULL DEFAULT '',
      error TEXT NOT NULL DEFAULT '',
      sent_at TEXT,
      created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      CHECK ((owner_user_id IS NOT NULL AND team_id IS NULL) OR (owner_user_id IS NULL AND team_id IS NOT NULL))
    )`,
    `CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)`,
    `CREATE INDEX IF NOT EXISTS idx_api_tokens_user ON api_tokens(user_id)`,
    `CREATE INDEX IF NOT EXISTS idx_team_members_user ON team_members(user_id)`,
    `CREATE INDEX IF NOT EXISTS idx_team_invites_team ON team_invites(team_id)`,
    `CREATE INDEX IF NOT EXISTS idx_team_invites_email ON team_invites(email)`,
    `CREATE INDEX IF NOT EXISTS idx_contacts_owner ON contacts(owner_user_id)`,
    `CREATE INDEX IF NOT EXISTS idx_contacts_team ON contacts(team_id)`,
    `CREATE INDEX IF NOT EXISTS idx_tasks_owner ON tasks(owner_user_id)`,
    `CREATE INDEX IF NOT EXISTS idx_tasks_team ON tasks(team_id)`,
    `CREATE INDEX IF NOT EXISTS idx_categories_owner ON categories(owner_user_id)`,
    `CREATE INDEX IF NOT EXISTS idx_categories_team ON categories(team_id)`,
    `CREATE INDEX IF NOT EXISTS idx_projects_owner ON projects(owner_user_id)`,
    `CREATE INDEX IF NOT EXISTS idx_projects_team ON projects(team_id)`,
    `CREATE INDEX IF NOT EXISTS idx_reminders_owner ON reminders(owner_user_id)`,
    `CREATE INDEX IF NOT EXISTS idx_reminders_team ON reminders(team_id)`,
    `CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      team_id INTEGER REFERENCES teams(id) ON DELETE CASCADE,
      title TEXT NOT NULL DEFAULT '',
      content TEXT NOT NULL DEFAULT '',
      link TEXT NOT NULL DEFAULT '',
      image TEXT NOT NULL DEFAULT '',
      ai_qa TEXT NOT NULL DEFAULT '[]',
      created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      CHECK ((owner_user_id IS NOT NULL AND team_id IS NULL) OR (owner_user_id IS NULL AND team_id IS NOT NULL))
    )`,
    `CREATE INDEX IF NOT EXISTS idx_sms_owner ON sms_messages(owner_user_id)`,
    `CREATE INDEX IF NOT EXISTS idx_sms_team ON sms_messages(team_id)`,
    `CREATE INDEX IF NOT EXISTS idx_notes_owner ON notes(owner_user_id)`,
    `CREATE INDEX IF NOT EXISTS idx_notes_team ON notes(team_id)`,
  ];

  for (const sql of schema) {
    await db.execute(sql);
  }

  // Lightweight migrations for databases created by older versions.
  const taskColumns = new Set((await db.execute('PRAGMA table_info(tasks)')).rows.map((row) => row.name));
  const taskAdditions = [
    ['status', "TEXT NOT NULL DEFAULT 'todo'"],
    ['project_id', 'INTEGER REFERENCES projects(id) ON DELETE SET NULL'],
    ['category_id', 'INTEGER REFERENCES categories(id) ON DELETE SET NULL'],
    ['tags', "TEXT NOT NULL DEFAULT '[]'"],
    ['notify_on_status_change', 'INTEGER NOT NULL DEFAULT 0'],
    ['status_sms_template', "TEXT NOT NULL DEFAULT ''"],
  ];
  for (const [name, definition] of taskAdditions) {
    if (!taskColumns.has(name)) await db.execute(`ALTER TABLE tasks ADD COLUMN ${name} ${definition}`);
  }
  await db.execute("UPDATE tasks SET status = 'done' WHERE completed = 1 AND status = 'todo'");

  return db;
}
