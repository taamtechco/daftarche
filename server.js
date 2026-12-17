import express from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openDatabase } from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, 'public');

const SESSION_DAYS = 30;
const INVITE_DAYS = 7;
const SCRYPT_KEYLEN = 64;
const MAX_TAGS = 12;

/* ------------------------------------------------------------------ */
/* Errors and small utilities                                          */
/* ------------------------------------------------------------------ */

class ApiError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

function fa(value) {
  return String(value).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
}

function nowIso() {
  return new Date().toISOString();
}

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function newToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('base64url');
}

function toLatinDigits(value) {
  return String(value ?? '')
    .replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)));
}

function singleLine(value) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

function multiLine(value) {
  return typeof value === 'string'
    ? value.replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
    : '';
}

function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function isValidEmail(email) {
  return typeof email === 'string' && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/** Case/script-insensitive text used only for search matching. */
function normSearch(value) {
  return toLatinDigits(String(value ?? '').toLowerCase())
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[أإآ]/g, 'ا')
    .replace(/[ۀة]/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/[\u064B-\u065F\u0670\u200c\u200f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

function verifyPassword(password, stored) {
  try {
    const [scheme, salt, hash] = String(stored).split('$');
    if (scheme !== 'scrypt' || !salt || !hash) return false;
    const expected = Buffer.from(hash, 'hex');
    const actual = crypto.scryptSync(password, salt, expected.length);
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

const DUMMY_HASH = hashPassword('not-a-real-password');

function parseCookies(header) {
  const out = {};
  for (const part of String(header || '').split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    const key = part.slice(0, index).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(part.slice(index + 1).trim());
    } catch {
      out[key] = part.slice(index + 1).trim();
    }
  }
  return out;
}

function isValidIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (y < 1900 || y > 2200) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function parseTags(raw, errors) {
  let list;
  if (raw === undefined || raw === null) list = [];
  else if (Array.isArray(raw)) list = raw;
  else if (typeof raw === 'string') list = raw.split(/[,،]/);
  else {
    errors.tags = 'برچسب‌ها باید فهرستی از متن‌ها باشند.';
    return [];
  }

  const tags = [];
  const seen = new Set();
  for (const item of list) {
    if (typeof item !== 'string') {
      errors.tags = 'هر برچسب باید متن باشد.';
      return [];
    }
    const tag = singleLine(item).replace(/^#+/, '').trim();
    if (!tag) continue;
    if (tag.length > 30) {
      errors.tags = 'هر برچسب نباید بیشتر از ۳۰ کاراکتر باشد.';
      return [];
    }
    const key = tag.toLocaleLowerCase('fa');
    if (!seen.has(key)) {
      seen.add(key);
      tags.push(tag);
    }
  }
  if (tags.length > MAX_TAGS) {
    errors.tags = `حداکثر ${fa(MAX_TAGS)} برچسب می‌توانید ثبت کنید.`;
    return [];
  }
  return tags;
}

function textField(raw, name, label, { max, multiline = false, required = false }, errors) {
  let value = raw;
  if (value === undefined || value === null) value = '';
  if (typeof value !== 'string') {
    errors[name] = `${label} باید متن باشد.`;
    return '';
  }
  value = multiline ? multiLine(value) : singleLine(value);
  if (required && !value) {
    errors[name] = `${label} را وارد کنید.`;
  } else if (value.length > max) {
    errors[name] = `${label} نباید بیشتر از ${fa(max)} کاراکتر باشد.`;
  }
  return value;
}

/* ------------------------------------------------------------------ */
/* Database helpers                                                    */
/* ------------------------------------------------------------------ */

function createStore(db) {
  async function all(sql, args = []) {
    const result = await db.execute({ sql, args });
    return result.rows;
  }
  async function one(sql, args = []) {
    const result = await db.execute({ sql, args });
    return result.rows[0] || null;
  }
  async function run(sql, args = []) {
    const result = await db.execute({ sql, args });
    return {
      changes: Number(result.rowsAffected || 0),
      lastId: Number(result.lastInsertRowid || 0),
    };
  }
  return { all, one, run };
}

function spaceFilter(space, alias = '') {
  const prefix = alias ? `${alias}.` : '';
  if (space.type === 'personal') {
    return { sql: `${prefix}owner_user_id = ?`, args: [space.ownerUserId] };
  }
  return { sql: `${prefix}team_id = ?`, args: [space.teamId] };
}

function publicUser(user) {
  return {
    id: Number(user.id),
    name: user.name,
    email: user.email,
    created_at: user.created_at,
  };
}

function contactJson(row) {
  let tags = [];
  try {
    const parsed = JSON.parse(row.tags || '[]');
    if (Array.isArray(parsed)) tags = parsed.filter((tag) => typeof tag === 'string');
  } catch {
    tags = [];
  }
  return {
    id: Number(row.id),
    name: row.name,
    phone: row.phone || '',
    company_role: row.company_role || '',
    notes: row.notes || '',
    tags,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function taskJson(row) {
  return {
    id: Number(row.id),
    title: row.title,
    due_date: row.due_date || null,
    contact_id: row.contact_id === null || row.contact_id === undefined ? null : Number(row.contact_id),
    contact_name: row.contact_name || null,
    contact_phone: row.contact_phone || null,
    assignee: row.assignee || '',
    completed: Boolean(row.completed),
    completed_at: row.completed_at || null,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function teamJson(row) {
  return {
    id: Number(row.id),
    name: row.name,
    role: row.role,
    member_count: Number(row.member_count),
    created_at: row.created_at,
  };
}

function taskSort(a, b) {
  if (a.completed !== b.completed) return a.completed ? 1 : -1;
  if (a.completed) {
    return String(b.completed_at || '').localeCompare(String(a.completed_at || '')) || b.id - a.id;
  }
  if (a.due_date !== b.due_date) {
    if (!a.due_date) return 1;
    if (!b.due_date) return -1;
    return a.due_date.localeCompare(b.due_date);
  }
  return String(b.created_at || '').localeCompare(String(a.created_at || '')) || b.id - a.id;
}

function makeApp(db) {
  const { all, one, run } = createStore(db);
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  /* -------------------------- security headers -------------------------- */

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    );
    next();
  });

  app.use(express.json({ limit: '100kb' }));

  // The JSON API is not cached, and cookie-authenticated writes must come from this site.
  app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.headers.authorization && req.headers.origin) {
      let originHost = '';
      try {
        originHost = new URL(req.headers.origin).host.toLowerCase();
      } catch {
        originHost = '';
      }
      // Proxies (preview tunnels, some PaaS routers) may rewrite Host, so accept any
      // hostname the app is legitimately served from, or a browser-certified same-origin fetch.
      const allowedHosts = new Set();
      const addHost = (value) => {
        const host = String(value || '').split(',')[0].trim().toLowerCase();
        if (host) allowedHosts.add(host);
      };
      addHost(req.headers['x-forwarded-host']);
      addHost(req.headers.host);
      try {
        if (process.env.PUBLIC_BASE_URL) addHost(new URL(process.env.PUBLIC_BASE_URL).host);
      } catch {
        /* ignore a malformed PUBLIC_BASE_URL */
      }
      for (const item of String(process.env.ALLOWED_ORIGINS || '').split(',')) {
        try {
          if (item.trim()) addHost(new URL(item.trim()).host);
        } catch {
          /* ignore a malformed entry */
        }
      }
      const browserSameOrigin = String(req.headers['sec-fetch-site'] || '').toLowerCase() === 'same-origin';
      if (!originHost || (!allowedHosts.has(originHost) && !browserSameOrigin)) {
        return res.status(403).json({ error: 'درخواست از مبدأ نامعتبر رد شد.' });
      }
    }
    next();
  });

  const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

  /* ----------------------------- auth helpers ---------------------------- */

  function setSessionCookie(req, res, token) {
    const parts = [
      `af_session=${token}`,
      'Path=/',
      'HttpOnly',
      'SameSite=Lax',
      `Max-Age=${SESSION_DAYS * 24 * 60 * 60}`,
    ];
    if (req.secure) parts.push('Secure');
    res.setHeader('Set-Cookie', parts.join('; '));
  }

  function clearSessionCookie(req, res) {
    const parts = ['af_session=', 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
    if (req.secure) parts.push('Secure');
    res.setHeader('Set-Cookie', parts.join('; '));
  }

  async function createSession(req, res, userId) {
    const token = newToken(32);
    const now = Date.now();
    await run('DELETE FROM sessions WHERE expires_at <= ?', [now]);
    await run('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)', [
      sha256(token),
      userId,
      now + SESSION_DAYS * 24 * 60 * 60 * 1000,
      nowIso(),
    ]);
    setSessionCookie(req, res, token);
  }

  async function sessionUser(req) {
    const token = parseCookies(req.headers.cookie).af_session;
    if (!token) return null;
    const row = await one(
      `SELECT u.id, u.name, u.email, u.created_at
         FROM sessions s JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ? AND s.expires_at > ?`,
      [sha256(token), Date.now()],
    );
    return row || null;
  }

  const requireAuth = ah(async (req, res, next) => {
    const user = await sessionUser(req);
    if (!user) throw new ApiError(401, 'برای ادامه باید وارد حساب خود شوید.');
    req.user = user;
    next();
  });

  const requireToken = ah(async (req, res, next) => {
    const match = /^Bearer\s+(.+)$/i.exec(String(req.headers.authorization || '').trim());
    if (!match || !match[1].trim()) {
      throw new ApiError(401, 'توکن API را در هدر Authorization با قالب «Bearer <token>» بفرستید.');
    }
    const row = await one(
      `SELECT t.id AS token_id, t.user_id AS token_user_id, t.revoked_at,
              u.name AS user_name, u.email AS user_email, u.created_at AS user_created_at
         FROM api_tokens t JOIN users u ON u.id = t.user_id
        WHERE t.token_hash = ?`,
      [sha256(match[1].trim())],
    );
    if (!row || row.revoked_at) {
      throw new ApiError(401, 'توکن API معتبر نیست یا لغو شده است.');
    }
    await run('UPDATE api_tokens SET last_used_at = ? WHERE id = ?', [nowIso(), Number(row.token_id)]);
    req.user = {
      id: Number(row.token_user_id),
      name: row.user_name,
      email: row.user_email,
      created_at: row.user_created_at,
    };
    req.apiTokenId = Number(row.token_id);
    next();
  });

  // Small in-memory guard against password guessing. Good enough for one small server.
  const authBuckets = new Map();
  function authLimiter(req, res, next) {
    const now = Date.now();
    const windowMs = 15 * 60 * 1000;
    const max = 40;
    if (authBuckets.size > 5000) {
      for (const [key, bucket] of authBuckets) if (bucket.reset <= now) authBuckets.delete(key);
    }
    const key = req.ip || 'unknown';
    let bucket = authBuckets.get(key);
    if (!bucket || bucket.reset <= now) {
      bucket = { count: 0, reset: now + windowMs };
      authBuckets.set(key, bucket);
    }
    bucket.count += 1;
    if (bucket.count > max) {
      return res.status(429).json({ error: 'تلاش‌های زیادی انجام شد. کمی بعد دوباره امتحان کنید.' });
    }
    next();
  }

  /* ----------------------------- space helpers --------------------------- */

  function parseSpaceKey(raw) {
    if (raw === undefined || raw === null) return { type: 'personal' };
    if (typeof raw !== 'string') {
      throw new ApiError(400, 'فضای انتخاب‌شده معتبر نیست. از personal یا team:<id> استفاده کنید.');
    }
    const value = raw.trim();
    if (!value || value === 'personal') return { type: 'personal' };
    const match = /^team:([1-9]\d{0,14})$/.exec(value);
    if (!match) {
      throw new ApiError(400, 'فضای انتخاب‌شده معتبر نیست. از personal یا team:<id> استفاده کنید.');
    }
    return { type: 'team', teamId: Number(match[1]) };
  }

  async function resolveSpace(user, raw) {
    const parsed = parseSpaceKey(raw);
    if (parsed.type === 'personal') {
      return {
        key: 'personal',
        type: 'personal',
        teamId: null,
        ownerUserId: Number(user.id),
        userId: Number(user.id),
        role: 'owner',
      };
    }
    const row = await one(
      `SELECT t.id, t.name, t.created_at, m.role
         FROM teams t JOIN team_members m ON m.team_id = t.id AND m.user_id = ?
        WHERE t.id = ?`,
      [user.id, parsed.teamId],
    );
    if (!row) throw new ApiError(404, 'این فضا پیدا نشد یا دسترسی به آن ندارید.');
    return {
      key: `team:${Number(row.id)}`,
      type: 'team',
      teamId: Number(row.id),
      ownerUserId: null,
      userId: Number(user.id),
      role: row.role,
      name: row.name,
    };
  }

  async function listSpaces(userId) {
    const teams = await all(
      `SELECT t.id, t.name, t.created_at, m.role,
              (SELECT COUNT(*) FROM team_members mm WHERE mm.team_id = t.id) AS member_count
         FROM teams t JOIN team_members m ON m.team_id = t.id AND m.user_id = ?
        ORDER BY t.created_at ASC, t.id ASC`,
      [userId],
    );
    return [
      {
        key: 'personal',
        type: 'personal',
        name: 'فضای شخصی',
        role: 'owner',
        member_count: 1,
      },
      ...teams.map((row) => ({
        key: `team:${Number(row.id)}`,
        type: 'team',
        id: Number(row.id),
        name: row.name,
        role: row.role,
        member_count: Number(row.member_count),
        created_at: row.created_at,
      })),
    ];
  }

  async function teamForUser(userId, teamId) {
    return one(
      `SELECT t.id, t.name, t.created_at, m.role,
              (SELECT COUNT(*) FROM team_members mm WHERE mm.team_id = t.id) AS member_count
         FROM teams t JOIN team_members m ON m.team_id = t.id AND m.user_id = ?
        WHERE t.id = ?`,
      [userId, teamId],
    );
  }

  function idParam(raw) {
    const value = String(raw ?? '');
    if (!/^[1-9]\d{0,14}$/.test(value)) throw new ApiError(404, 'مورد درخواستی پیدا نشد.');
    return Number(value);
  }

  function publicBaseUrl(req) {
    const configured = singleLine(process.env.PUBLIC_BASE_URL || '').replace(/\/+$/, '');
    if (configured) return configured;
    return `${req.protocol}://${req.get('host')}`;
  }

  /* --------------------------- invite helpers ---------------------------- */

  async function inviteByToken(token) {
    if (typeof token !== 'string' || !token || token.length > 200) return null;
    return one(
      `SELECT i.*, t.name AS team_name, u.name AS invited_by_name
         FROM team_invites i
         JOIN teams t ON t.id = i.team_id
         JOIN users u ON u.id = i.invited_by
        WHERE i.token = ?`,
      [token],
    );
  }

  function inviteBlockReason(invite, now = Date.now()) {
    if (invite.accepted_at) return { status: 410, message: 'این دعوت‌نامه قبلاً پذیرفته شده است.' };
    if (invite.revoked_at) return { status: 410, message: 'این دعوت‌نامه لغو شده است.' };
    if (Number(invite.expires_at) <= now) return { status: 410, message: 'این دعوت‌نامه منقضی شده است. از عضو تیم بخواهید دعوت تازه‌ای بفرستد.' };
    return null;
  }

  async function pendingInvitesForUser(user) {
    const rows = await all(
      `SELECT i.token, i.email, i.created_at, i.expires_at, i.team_id,
              t.name AS team_name, u.name AS invited_by_name
         FROM team_invites i
         JOIN teams t ON t.id = i.team_id
         JOIN users u ON u.id = i.invited_by
        WHERE i.email = ? AND i.accepted_at IS NULL AND i.revoked_at IS NULL AND i.expires_at > ?
        ORDER BY i.created_at DESC, i.id DESC`,
      [user.email, Date.now()],
    );
    return rows.map((row) => ({
      token: row.token,
      email: row.email,
      team_id: Number(row.team_id),
      team_name: row.team_name,
      invited_by_name: row.invited_by_name,
      created_at: row.created_at,
      expires_at: new Date(Number(row.expires_at)).toISOString(),
    }));
  }

  /* --------------------------- contacts logic ---------------------------- */

  function parseContactInput(body, { partial = false } = {}) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new ApiError(400, 'بدنه درخواست باید یک شیء JSON باشد.');
    }
    const errors = {};
    const out = {};
    const has = (key) => Object.prototype.hasOwnProperty.call(body, key);

    if (!partial || has('name')) {
      out.name = textField(body.name, 'name', 'نام', { max: 100, required: true }, errors);
    }
    if (!partial || has('phone')) {
      let phone = textField(body.phone, 'phone', 'شماره تلفن', { max: 40 }, errors);
      phone = toLatinDigits(phone);
      if (phone && !errors.phone) {
        const digits = phone.replace(/\D/g, '');
        if (!/^[0-9+\-().\s]+$/.test(phone) || digits.length < 3) {
          errors.phone = 'شماره تلفن معتبر نیست.';
        }
      }
      out.phone = phone;
    }
    if (!partial || has('company_role')) {
      out.company_role = textField(body.company_role, 'company_role', 'شرکت یا سمت', { max: 120 }, errors);
    }
    if (!partial || has('notes')) {
      out.notes = textField(body.notes, 'notes', 'یادداشت', { max: 2000, multiline: true }, errors);
    }
    if (!partial || has('tags')) {
      out.tags = JSON.stringify(parseTags(body.tags, errors));
    }
    if (Object.keys(errors).length) throw new ApiError(400, 'لطفاً خطاهای فرم را برطرف کنید.', errors);
    return out;
  }

  async function findContactRow(space, id) {
    const filter = spaceFilter(space, 'c');
    return one(`SELECT c.* FROM contacts c WHERE c.id = ? AND ${filter.sql}`, [id, ...filter.args]);
  }

  async function listContacts(space, q) {
    const filter = spaceFilter(space, 'c');
    const rows = await all(`SELECT c.* FROM contacts c WHERE ${filter.sql} ORDER BY c.created_at DESC`, filter.args);
    let contacts = rows.map(contactJson);
    contacts.sort((a, b) => a.name.localeCompare(b.name, 'fa') || a.id - b.id);
    const query = typeof q === 'string' ? q.trim() : '';
    if (query) {
      const needle = normSearch(query);
      contacts = contacts.filter((contact) =>
        normSearch(
          [contact.name, contact.phone, contact.company_role, contact.notes, contact.tags.join(' ')].join(' '),
        ).includes(needle),
      );
    }
    return contacts;
  }

  /* ---------------------------- tasks logic ------------------------------ */

  async function parseTaskInput(body, space, { partial = false } = {}) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new ApiError(400, 'بدنه درخواست باید یک شیء JSON باشد.');
    }
    const errors = {};
    const out = {};
    const has = (key) => Object.prototype.hasOwnProperty.call(body, key);

    if (!partial || has('title')) {
      out.title = textField(body.title, 'title', 'عنوان کار', { max: 160, required: true }, errors);
    }
    if (!partial || has('due_date')) {
      const rawDue = body.due_date;
      if (rawDue === undefined || rawDue === null || rawDue === '') {
        out.due_date = null;
      } else if (typeof rawDue !== 'string' || !isValidIsoDate(rawDue.trim())) {
        errors.due_date = 'تاریخ سررسید باید به شکل YYYY-MM-DD و یک تاریخ واقعی باشد.';
        out.due_date = null;
      } else {
        out.due_date = rawDue.trim();
      }
    }
    if (!partial || has('assignee')) {
      out.assignee = textField(body.assignee, 'assignee', 'مسئول انجام', { max: 80 }, errors);
    }
    if (!partial || has('contact_id')) {
      const rawContact = body.contact_id;
      if (rawContact === undefined || rawContact === null || rawContact === '') {
        out.contact_id = null;
      } else {
        const numeric = typeof rawContact === 'number' ? rawContact : /^[1-9]\d{0,14}$/.test(String(rawContact)) ? Number(rawContact) : NaN;
        if (!Number.isInteger(numeric) || numeric <= 0) {
          errors.contact_id = 'شناسه مخاطب معتبر نیست.';
          out.contact_id = null;
        } else {
          const contact = await findContactRow(space, numeric);
          if (!contact) {
            errors.contact_id = 'مخاطب انتخاب‌شده در این فضا پیدا نشد.';
            out.contact_id = null;
          } else {
            out.contact_id = numeric;
          }
        }
      }
    }
    if (partial && has('completed')) {
      if (typeof body.completed !== 'boolean') {
        errors.completed = 'وضعیت انجام باید true یا false باشد.';
      } else {
        out.completed = body.completed ? 1 : 0;
      }
    }
    if (Object.keys(errors).length) throw new ApiError(400, 'لطفاً خطاهای فرم را برطرف کنید.', errors);
    return out;
  }

  async function findTaskRow(space, id) {
    const filter = spaceFilter(space, 't');
    return one(
      `SELECT t.*, c.name AS contact_name, c.phone AS contact_phone
         FROM tasks t LEFT JOIN contacts c ON c.id = t.contact_id
        WHERE t.id = ? AND ${filter.sql}`,
      [id, ...filter.args],
    );
  }

  function parseStatus(raw) {
    if (raw === undefined || raw === null || raw === '' || raw === 'all') return 'all';
    if (raw === 'open' || raw === 'done') return raw;
    throw new ApiError(400, 'وضعیت باید open، done یا all باشد.');
  }

  async function listTasks(space, { status = 'all', q = '' } = {}) {
    const filter = spaceFilter(space, 't');
    const rows = await all(
      `SELECT t.*, c.name AS contact_name, c.phone AS contact_phone
         FROM tasks t LEFT JOIN contacts c ON c.id = t.contact_id
        WHERE ${filter.sql}`,
      filter.args,
    );
    let tasks = rows.map(taskJson).sort(taskSort);
    if (status === 'open') tasks = tasks.filter((task) => !task.completed);
    else if (status === 'done') tasks = tasks.filter((task) => task.completed);
    const query = typeof q === 'string' ? q.trim() : '';
    if (query) {
      const needle = normSearch(query);
      tasks = tasks.filter((task) =>
        normSearch([task.title, task.assignee, task.contact_name || '', task.contact_phone || ''].join(' ')).includes(needle),
      );
    }
    return tasks;
  }

  /* ============================== WEB AUTH =============================== */

  app.post(
    '/api/auth/register',
    authLimiter,
    ah(async (req, res) => {
      const body = req.body || {};
      const errors = {};
      const name = textField(body.name, 'name', 'نام', { max: 80, required: true }, errors);
      const email = normalizeEmail(body.email);
      if (!isValidEmail(email)) errors.email = 'ایمیل معتبر وارد کنید.';
      const password = typeof body.password === 'string' ? body.password : '';
      if (password.length < 8) errors.password = 'رمز عبور باید حداقل ۸ کاراکتر باشد.';
      else if (password.length > 200) errors.password = 'رمز عبور بیش از حد طولانی است.';
      if (Object.keys(errors).length) throw new ApiError(400, 'لطفاً خطاهای فرم را برطرف کنید.', errors);

      const existing = await one('SELECT id FROM users WHERE email = ?', [email]);
      if (existing) {
        throw new ApiError(409, 'این ایمیل قبلاً ثبت شده است. وارد شوید.', { email: 'این ایمیل قبلاً ثبت شده است.' });
      }
      let userId;
      try {
        const result = await run('INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)', [
          name,
          email,
          hashPassword(password),
          nowIso(),
        ]);
        userId = result.lastId;
      } catch (error) {
        if (/unique/i.test(String(error?.message || ''))) {
          throw new ApiError(409, 'این ایمیل قبلاً ثبت شده است. وارد شوید.', { email: 'این ایمیل قبلاً ثبت شده است.' });
        }
        throw error;
      }
      await createSession(req, res, userId);
      const user = await one('SELECT id, name, email, created_at FROM users WHERE id = ?', [userId]);
      res.status(201).json({ user: publicUser(user) });
    }),
  );

  app.post(
    '/api/auth/login',
    authLimiter,
    ah(async (req, res) => {
      const body = req.body || {};
      const email = normalizeEmail(body.email);
      const password = typeof body.password === 'string' ? body.password : '';
      const row = isValidEmail(email) ? await one('SELECT * FROM users WHERE email = ?', [email]) : null;
      let valid = false;
      if (password.length <= 200) {
        if (row) valid = verifyPassword(password, row.password_hash);
        else verifyPassword(password, DUMMY_HASH);
      }
      if (!row || !valid) throw new ApiError(401, 'ایمیل یا رمز عبور درست نیست.');
      await createSession(req, res, Number(row.id));
      res.json({ user: publicUser(row) });
    }),
  );

  app.post(
    '/api/auth/logout',
    ah(async (req, res) => {
      const token = parseCookies(req.headers.cookie).af_session;
      if (token) await run('DELETE FROM sessions WHERE token_hash = ?', [sha256(token)]);
      clearSessionCookie(req, res);
      res.json({ ok: true });
    }),
  );

  app.get(
    '/api/auth/me',
    requireAuth,
    ah(async (req, res) => {
      res.json({ user: publicUser(req.user) });
    }),
  );

  app.get(
    '/api/bootstrap',
    requireAuth,
    ah(async (req, res) => {
      const spaces = await listSpaces(Number(req.user.id));
      const pendingInvites = await pendingInvitesForUser(req.user);
      res.json({ user: publicUser(req.user), spaces, pending_invites: pendingInvites });
    }),
  );

  /* ============================== INVITES ================================ */

  app.get(
    '/api/invites/:token',
    ah(async (req, res) => {
      const invite = await inviteByToken(req.params.token);
      if (!invite) throw new ApiError(404, 'دعوت‌نامه پیدا نشد.');
      const blocked = inviteBlockReason(invite);
      if (blocked) throw new ApiError(blocked.status, blocked.message);
      res.json({
        team_name: invite.team_name,
        email: invite.email,
        invited_by_name: invite.invited_by_name,
        expires_at: new Date(Number(invite.expires_at)).toISOString(),
      });
    }),
  );

  app.post(
    '/api/invites/:token/accept',
    requireAuth,
    ah(async (req, res) => {
      const invite = await inviteByToken(req.params.token);
      if (!invite) throw new ApiError(404, 'دعوت‌نامه پیدا نشد.');
      const blocked = inviteBlockReason(invite);
      if (blocked) throw new ApiError(blocked.status, blocked.message);
      if (invite.email !== req.user.email) {
        throw new ApiError(403, `این دعوت‌نامه برای ${invite.email} صادر شده است. با همان ایمیل وارد شوید.`);
      }
      const existing = await one('SELECT role FROM team_members WHERE team_id = ? AND user_id = ?', [
        invite.team_id,
        req.user.id,
      ]);
      if (!existing) {
        await run('INSERT INTO team_members (team_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)', [
          invite.team_id,
          req.user.id,
          'member',
          nowIso(),
        ]);
      }
      await run('UPDATE team_invites SET accepted_at = ?, accepted_by = ? WHERE id = ?', [
        nowIso(),
        req.user.id,
        invite.id,
      ]);
      const team = await teamForUser(Number(req.user.id), Number(invite.team_id));
      res.json({ team: teamJson(team), already_member: Boolean(existing) });
    }),
  );

  /* ================================ TEAMS ================================ */

  app.post(
    '/api/teams',
    requireAuth,
    ah(async (req, res) => {
      const errors = {};
      const name = textField(req.body?.name, 'name', 'نام تیم', { max: 80, required: true }, errors);
      if (Object.keys(errors).length) throw new ApiError(400, 'لطفاً خطاهای فرم را برطرف کنید.', errors);
      const now = nowIso();
      const result = await run('INSERT INTO teams (name, created_by, created_at) VALUES (?, ?, ?)', [
        name,
        req.user.id,
        now,
      ]);
      await run('INSERT INTO team_members (team_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)', [
        result.lastId,
        req.user.id,
        'owner',
        now,
      ]);
      const team = await teamForUser(Number(req.user.id), result.lastId);
      res.status(201).json({
        team: teamJson(team),
        space: { key: `team:${result.lastId}`, type: 'team', name },
      });
    }),
  );

  app.get(
    '/api/teams/:id',
    requireAuth,
    ah(async (req, res) => {
      const teamId = idParam(req.params.id);
      const team = await teamForUser(Number(req.user.id), teamId);
      if (!team) throw new ApiError(404, 'تیم پیدا نشد یا شما عضو آن نیستید.');
      const members = await all(
        `SELECT u.id, u.name, u.email, m.role, m.joined_at
           FROM team_members m JOIN users u ON u.id = m.user_id
          WHERE m.team_id = ?
          ORDER BY CASE m.role WHEN 'owner' THEN 0 ELSE 1 END, m.joined_at ASC, u.id ASC`,
        [teamId],
      );
      const invites = await all(
        `SELECT i.id, i.email, i.token, i.created_at, i.expires_at, i.invited_by, u.name AS invited_by_name
           FROM team_invites i JOIN users u ON u.id = i.invited_by
          WHERE i.team_id = ? AND i.accepted_at IS NULL AND i.revoked_at IS NULL
          ORDER BY i.created_at DESC, i.id DESC`,
        [teamId],
      );
      res.json({
        team: teamJson(team),
        members: members.map((row) => ({
          id: Number(row.id),
          name: row.name,
          email: row.email,
          role: row.role,
          joined_at: row.joined_at,
        })),
        invites: invites.map((row) => ({
          id: Number(row.id),
          email: row.email,
          token: row.token,
          url: `${publicBaseUrl(req)}/invite/${row.token}`,
          invited_by_name: row.invited_by_name,
          created_at: row.created_at,
          expires_at: new Date(Number(row.expires_at)).toISOString(),
          expired: Number(row.expires_at) <= Date.now(),
        })),
      });
    }),
  );

  app.post(
    '/api/teams/:id/invites',
    requireAuth,
    ah(async (req, res) => {
      const teamId = idParam(req.params.id);
      const team = await teamForUser(Number(req.user.id), teamId);
      if (!team) throw new ApiError(404, 'تیم پیدا نشد یا شما عضو آن نیستید.');
      const email = normalizeEmail(req.body?.email);
      if (!isValidEmail(email)) {
        throw new ApiError(400, 'ایمیل معتبر وارد کنید.', { email: 'ایمیل معتبر وارد کنید.' });
      }
      if (email === req.user.email) {
        throw new ApiError(400, 'نمی‌توانید خودتان را به تیم دعوت کنید.', { email: 'این ایمیل متعلق به خود شماست.' });
      }
      const existingUser = await one('SELECT id FROM users WHERE email = ?', [email]);
      if (existingUser) {
        const membership = await one('SELECT 1 AS found FROM team_members WHERE team_id = ? AND user_id = ?', [
          teamId,
          existingUser.id,
        ]);
        if (membership) {
          throw new ApiError(409, 'این فرد از قبل عضو تیم است.', { email: 'این ایمیل از قبل عضو تیم است.' });
        }
      }
      const now = Date.now();
      const created = nowIso();
      // A fresh link replaces any older pending link for the same email and team.
      await run(
        'UPDATE team_invites SET revoked_at = ? WHERE team_id = ? AND email = ? AND accepted_at IS NULL AND revoked_at IS NULL',
        [created, teamId, email],
      );
      const token = newToken(24);
      const expiresAt = now + INVITE_DAYS * 24 * 60 * 60 * 1000;
      const result = await run(
        'INSERT INTO team_invites (team_id, email, token, invited_by, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
        [teamId, email, token, req.user.id, created, expiresAt],
      );
      res.status(201).json({
        invite: {
          id: result.lastId,
          email,
          token,
          url: `${publicBaseUrl(req)}/invite/${token}`,
          invited_by_name: req.user.name,
          created_at: created,
          expires_at: new Date(expiresAt).toISOString(),
          expired: false,
        },
      });
    }),
  );

  app.delete(
    '/api/teams/:id/invites/:inviteId',
    requireAuth,
    ah(async (req, res) => {
      const teamId = idParam(req.params.id);
      const inviteId = idParam(req.params.inviteId);
      const team = await teamForUser(Number(req.user.id), teamId);
      if (!team) throw new ApiError(404, 'تیم پیدا نشد یا شما عضو آن نیستید.');
      const invite = await one('SELECT id FROM team_invites WHERE id = ? AND team_id = ?', [inviteId, teamId]);
      if (!invite) throw new ApiError(404, 'دعوت‌نامه پیدا نشد.');
      await run('UPDATE team_invites SET revoked_at = COALESCE(revoked_at, ?) WHERE id = ?', [nowIso(), inviteId]);
      res.json({ ok: true });
    }),
  );

  /* ======================= CONTACTS (web + JSON API) ===================== */

  const contactsList = ah(async (req, res) => {
    const space = await resolveSpace(req.user, req.query.space);
    const contacts = await listContacts(space, req.query.q);
    res.json({ space: space.key, contacts, count: contacts.length });
  });

  const contactsCreate = ah(async (req, res) => {
    const space = await resolveSpace(req.user, req.query.space);
    const values = parseContactInput(req.body || {}, { partial: false });
    const now = nowIso();
    const result = await run(
      `INSERT INTO contacts (owner_user_id, team_id, name, phone, company_role, notes, tags, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        space.ownerUserId,
        space.teamId,
        values.name,
        values.phone,
        values.company_role,
        values.notes,
        values.tags,
        req.user.id,
        now,
        now,
      ],
    );
    const contact = contactJson(await findContactRow(space, result.lastId));
    res.status(201).json({ contact });
  });

  const contactsGet = ah(async (req, res) => {
    const space = await resolveSpace(req.user, req.query.space);
    const id = idParam(req.params.id);
    const row = await findContactRow(space, id);
    if (!row) throw new ApiError(404, 'مخاطب پیدا نشد.');
    res.json({ contact: contactJson(row) });
  });

  const contactsUpdate = ah(async (req, res) => {
    const space = await resolveSpace(req.user, req.query.space);
    const id = idParam(req.params.id);
    const existing = await findContactRow(space, id);
    if (!existing) throw new ApiError(404, 'مخاطب پیدا نشد.');
    const values = parseContactInput(req.body || {}, { partial: true });
    const keys = Object.keys(values);
    if (keys.length) {
      const sets = keys.map((key) => `${key} = ?`).join(', ');
      await run(`UPDATE contacts SET ${sets}, updated_at = ? WHERE id = ?`, [
        ...keys.map((key) => values[key]),
        nowIso(),
        id,
      ]);
    }
    const row = await findContactRow(space, id);
    res.json({ contact: contactJson(row) });
  });

  const contactsDelete = ah(async (req, res) => {
    const space = await resolveSpace(req.user, req.query.space);
    const id = idParam(req.params.id);
    const existing = await findContactRow(space, id);
    if (!existing) throw new ApiError(404, 'مخاطب پیدا نشد.');
    // Unlink tasks first, so this works even when a database has foreign keys disabled.
    await run('UPDATE tasks SET contact_id = NULL, updated_at = ? WHERE contact_id = ?', [nowIso(), id]);
    await run('DELETE FROM contacts WHERE id = ?', [id]);
    res.json({ ok: true });
  });

  /* ======================== TASKS (web + JSON API) ======================= */

  const tasksList = ah(async (req, res) => {
    const space = await resolveSpace(req.user, req.query.space);
    const status = parseStatus(req.query.status);
    const tasks = await listTasks(space, { status, q: req.query.q });
    res.json({ space: space.key, tasks, count: tasks.length });
  });

  const tasksCreate = ah(async (req, res) => {
    const space = await resolveSpace(req.user, req.query.space);
    const values = await parseTaskInput(req.body || {}, space, { partial: false });
    const now = nowIso();
    const result = await run(
      `INSERT INTO tasks (owner_user_id, team_id, title, due_date, contact_id, assignee, completed, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
      [
        space.ownerUserId,
        space.teamId,
        values.title,
        values.due_date,
        values.contact_id,
        values.assignee,
        req.user.id,
        now,
        now,
      ],
    );
    const task = taskJson(await findTaskRow(space, result.lastId));
    res.status(201).json({ task });
  });

  const tasksGet = ah(async (req, res) => {
    const space = await resolveSpace(req.user, req.query.space);
    const id = idParam(req.params.id);
    const row = await findTaskRow(space, id);
    if (!row) throw new ApiError(404, 'کار پیدا نشد.');
    res.json({ task: taskJson(row) });
  });

  const tasksUpdate = ah(async (req, res) => {
    const space = await resolveSpace(req.user, req.query.space);
    const id = idParam(req.params.id);
    const existing = await findTaskRow(space, id);
    if (!existing) throw new ApiError(404, 'کار پیدا نشد.');
    const values = await parseTaskInput(req.body || {}, space, { partial: true });
    const sets = [];
    const args = [];
    for (const [key, value] of Object.entries(values)) {
      sets.push(`${key} = ?`);
      args.push(value);
    }
    if (Object.prototype.hasOwnProperty.call(values, 'completed') && Boolean(existing.completed) !== Boolean(values.completed)) {
      sets.push('completed_at = ?');
      args.push(values.completed ? nowIso() : null);
    }
    if (sets.length) {
      sets.push('updated_at = ?');
      args.push(nowIso(), id);
      await run(`UPDATE tasks SET ${sets.join(', ')} WHERE id = ?`, args);
    }
    const row = await findTaskRow(space, id);
    res.json({ task: taskJson(row) });
  });

  const tasksDelete = ah(async (req, res) => {
    const space = await resolveSpace(req.user, req.query.space);
    const id = idParam(req.params.id);
    const existing = await findTaskRow(space, id);
    if (!existing) throw new ApiError(404, 'کار پیدا نشد.');
    await run('DELETE FROM tasks WHERE id = ?', [id]);
    res.json({ ok: true });
  });

  // Web app routes (cookie session).
  app.get('/api/contacts', requireAuth, contactsList);
  app.post('/api/contacts', requireAuth, contactsCreate);
  app.get('/api/contacts/:id', requireAuth, contactsGet);
  app.patch('/api/contacts/:id', requireAuth, contactsUpdate);
  app.delete('/api/contacts/:id', requireAuth, contactsDelete);

  app.get('/api/tasks', requireAuth, tasksList);
  app.post('/api/tasks', requireAuth, tasksCreate);
  app.get('/api/tasks/:id', requireAuth, tasksGet);
  app.patch('/api/tasks/:id', requireAuth, tasksUpdate);
  app.delete('/api/tasks/:id', requireAuth, tasksDelete);

  /* ============================== API TOKENS ============================= */

  app.get(
    '/api/tokens',
    requireAuth,
    ah(async (req, res) => {
      const rows = await all(
        `SELECT id, name, prefix, created_at, last_used_at
           FROM api_tokens
          WHERE user_id = ? AND revoked_at IS NULL
          ORDER BY created_at DESC, id DESC`,
        [req.user.id],
      );
      res.json({
        tokens: rows.map((row) => ({
          id: Number(row.id),
          name: row.name,
          prefix: row.prefix,
          created_at: row.created_at,
          last_used_at: row.last_used_at || null,
        })),
      });
    }),
  );

  app.post(
    '/api/tokens',
    requireAuth,
    ah(async (req, res) => {
      let name = singleLine(req.body?.name ?? '');
      if (!name) name = 'Buffy';
      if (name.length > 60) {
        throw new ApiError(400, 'نام توکن نباید بیشتر از ۶۰ کاراکتر باشد.', { name: 'نام توکن طولانی است.' });
      }
      const active = await one('SELECT COUNT(*) AS total FROM api_tokens WHERE user_id = ? AND revoked_at IS NULL', [
        req.user.id,
      ]);
      if (Number(active.total) >= 20) {
        throw new ApiError(400, 'حداکثر ۲۰ توکن فعال می‌توانید بسازید. توکن‌های قدیمی را لغو کنید.');
      }
      const token = `af_${newToken(24)}`;
      const created = nowIso();
      const prefix = token.slice(0, 10);
      const result = await run(
        'INSERT INTO api_tokens (user_id, name, token_hash, prefix, created_at) VALUES (?, ?, ?, ?, ?)',
        [req.user.id, name, sha256(token), prefix, created],
      );
      res.status(201).json({
        token,
        token_info: {
          id: result.lastId,
          name,
          prefix,
          created_at: created,
          last_used_at: null,
        },
      });
    }),
  );

  app.delete(
    '/api/tokens/:id',
    requireAuth,
    ah(async (req, res) => {
      const id = idParam(req.params.id);
      const existing = await one('SELECT id FROM api_tokens WHERE id = ? AND user_id = ?', [id, req.user.id]);
      if (!existing) throw new ApiError(404, 'توکن پیدا نشد.');
      await run('UPDATE api_tokens SET revoked_at = COALESCE(revoked_at, ?) WHERE id = ? AND user_id = ?', [
        nowIso(),
        id,
        req.user.id,
      ]);
      res.json({ ok: true });
    }),
  );

  /* ============================== JSON API v1 ============================ */

  // Friendly, unauthenticated description for whoever opens the API root.
  app.get('/api/v1', (req, res) => {
    res.json({
      name: 'Daftarche JSON API',
      version: 'v1',
      authentication: 'Send Authorization: Bearer <token>. Create a token in the app under Settings.',
      base_url: publicBaseUrl(req),
      spaces: 'Every space-scoped request accepts ?space=personal (default) or ?space=team:<id>.',
      endpoints: [
        'GET /api/v1/me',
        'GET /api/v1/contacts?space=personal&q=',
        'POST /api/v1/contacts?space=personal',
        'GET /api/v1/contacts/:id?space=personal',
        'PATCH /api/v1/contacts/:id?space=personal',
        'DELETE /api/v1/contacts/:id?space=personal',
        'GET /api/v1/tasks?space=personal&status=all|open|done&q=',
        'POST /api/v1/tasks?space=personal',
        'GET /api/v1/tasks/:id?space=personal',
        'PATCH /api/v1/tasks/:id?space=personal',
        'DELETE /api/v1/tasks/:id?space=personal',
      ],
    });
  });

  app.use('/api/v1', requireToken);

  app.get(
    '/api/v1/me',
    ah(async (req, res) => {
      res.json({ user: publicUser(req.user), spaces: await listSpaces(Number(req.user.id)) });
    }),
  );

  app.get('/api/v1/contacts', contactsList);
  app.post('/api/v1/contacts', contactsCreate);
  app.get('/api/v1/contacts/:id', contactsGet);
  app.patch('/api/v1/contacts/:id', contactsUpdate);
  app.delete('/api/v1/contacts/:id', contactsDelete);

  app.get('/api/v1/tasks', tasksList);
  app.post('/api/v1/tasks', tasksCreate);
  app.get('/api/v1/tasks/:id', tasksGet);
  app.patch('/api/v1/tasks/:id', tasksUpdate);
  app.delete('/api/v1/tasks/:id', tasksDelete);

  /* ============================ HEALTH + STATIC ========================== */

  app.get(
    '/healthz',
    ah(async (req, res) => {
      await one('SELECT 1 AS ok');
      res.json({ ok: true });
    }),
  );

  app.use(
    express.static(PUBLIC_DIR, {
      setHeaders(res, filePath) {
        if (filePath.endsWith('sw.js')) {
          res.setHeader('Cache-Control', 'no-cache');
          res.setHeader('Service-Worker-Allowed', '/');
        } else if (/\.(woff2|png|svg|ico|webmanifest)$/.test(filePath)) {
          res.setHeader('Cache-Control', 'public, max-age=86400');
        } else {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    }),
  );

  // Client-side routes: the app reads the invite token from the URL.
  const sendIndex = (req, res) => res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
  app.get('/', sendIndex);
  app.get('/invite/:token', sendIndex);

  app.use((req, res) => {
    if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'مسیر API پیدا نشد.' });
    res.status(404).type('text/plain').send('پیدا نشد');
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err instanceof ApiError) {
      if (err.status === 401 && req.path.startsWith('/api/v1')) {
        res.setHeader('WWW-Authenticate', 'Bearer');
      }
      const payload = { error: err.message };
      if (err.fields) payload.fields = err.fields;
      return res.status(err.status).json(payload);
    }
    if (err?.type === 'entity.too.large') {
      return res.status(413).json({ error: 'حجم درخواست بیش از حد مجاز است.' });
    }
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      return res.status(400).json({ error: 'ساختار JSON درخواست درست نیست.' });
    }
    console.error('[daftarche] unexpected error:', err);
    return res.status(500).json({ error: 'خطای غیرمنتظره‌ای در سرور رخ داد. کمی بعد دوباره امتحان کنید.' });
  });

  return app;
}

export async function startServer(options = {}) {
  const db = options.db || (await openDatabase());
  const app = makeApp(db);
  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || '0.0.0.0';
  const server = app.listen(port, host, () => {
    console.log(`[daftarche] listening on http://${host}:${port}`);
  });
  const shutdown = () => {
    server.close(() => {
      try {
        db.close();
      } catch {
        /* ignore close errors during shutdown */
      }
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 5000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
  return { app, server, db };
}

const isMain =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMain) {
  startServer().catch((error) => {
    console.error('[daftarche] failed to start:', error);
    process.exit(1);
  });
}

export { makeApp };
