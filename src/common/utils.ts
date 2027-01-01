export const MAX_TAGS = 12;
export const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
export const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function toLatinDigits(value: any) {
  return String(value ?? '')
    .replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)));
}

export function normalizeEmail(value: any) { return typeof value === 'string' ? value.trim().toLowerCase() : ''; }
export function isValidEmail(email: any) { return typeof email === 'string' && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email); }

export function singleLine(value: any) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

export function multiLine(value: any) {
  return typeof value === 'string'
    ? value.replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
    : '';
}

export function normSearch(value: any) {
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

export function fa(n: number) { return String(n).replace(/\d/g, (d) => FA_DIGITS[Number(d)]); }

export function parseTags(raw: any, errors: Record<string, string>) {
  let list: any;
  if (raw === undefined || raw === null) list = [];
  else if (Array.isArray(raw)) list = raw;
  else if (typeof raw === 'string') list = raw.split(/[,،]/);
  else { errors.tags = 'برچسب‌ها باید فهرستی از متن‌ها باشند.'; return []; }

  const tags: string[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    if (typeof item !== 'string') { errors.tags = 'هر برچسب باید متن باشد.'; return []; }
    const tag = singleLine(item).replace(/^#+/, '').trim();
    if (!tag) continue;
    if (tag.length > 30) { errors.tags = `هر برچسب نباید بیشتر از ${fa(30)} کاراکتر باشد.`; return []; }
    const key = tag.toLocaleLowerCase('fa');
    if (!seen.has(key)) { seen.add(key); tags.push(tag); }
  }
  if (tags.length > MAX_TAGS) { errors.tags = `حداکثر ${fa(MAX_TAGS)} برچسب می‌توانید ثبت کنید.`; return []; }
  return tags;
}

export function isValidIsoDateTime(value: any) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value));
}

export function isValidIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (y < 1900 || y > 2200) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function textField(raw: any, name: string, label: string, opts: { max: number; multiline?: boolean; required?: boolean }, errors: Record<string, string>) {
  let value = raw;
  if (value === undefined || value === null) value = '';
  if (typeof value !== 'string') { errors[name] = `${label} باید متن باشد.`; return ''; }
  value = opts.multiline ? multiLine(value) : singleLine(value);
  if (opts.required && !value) errors[name] = `${label} را وارد کنید.`;
  else if (value.length > opts.max) errors[name] = `${label} نباید بیشتر از ${fa(opts.max)} کاراکتر باشد.`;
  return value;
}