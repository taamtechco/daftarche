export async function api(path: string, init?: RequestInit) {
  const headers: Record<string, string> = { Accept: 'application/json', ...(init?.headers as any || {}) };
  if (typeof init?.body === 'string' && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
  const res = await fetch(path, {
    ...init,
    headers,
    credentials: 'include',
  });
  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try { data = JSON.parse(text); } catch { data = text; }
  }
  return { status: res.status, data, text, res };
}