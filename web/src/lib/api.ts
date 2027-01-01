export async function api(path: string, init?: RequestInit) {
  const res = await fetch(path, {
    ...init,
    headers: { Accept: 'application/json', ...(init?.headers || {}) },
    credentials: 'include',
  });
  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try { data = JSON.parse(text); } catch { data = text; }
  }
  return { status: res.status, data, text, res };
}