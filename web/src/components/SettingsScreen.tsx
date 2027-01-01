'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import Icon from './Icon';

export default function SettingsScreen({ user, spaces, onLogout, onManageTeam, onCreateTeam, reload }: any) {
  const [tokens, setTokens] = useState<any[]>([]);
  const [tokenName, setTokenName] = useState('');
  const [newToken, setNewToken] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [categories, setCategories] = useState<any[]>([]);

  const loadTokens = async () => {
    const res = await api('/api/tokens');
    if (res.status === 200) setTokens((res.data as any)?.tokens || []);
  };
  const loadCats = async () => {
    const res = await api('/api/categories?space=personal');
    if (res.status === 200) setCategories((res.data as any)?.categories || []);
  };
  useEffect(() => { loadTokens(); loadCats(); }, []);

  const createToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenName.trim()) return;
    const res = await api('/api/tokens', { method: 'POST', body: JSON.stringify({ name: tokenName.trim() }) });
    if (res.status === 201) {
      setNewToken((res.data as any)?.token || (res.data as any)?.value || null);
      setTokenName('');
      loadTokens();
    } else setErr((res.data as any)?.error || 'ناموفق بود.');
  };
  const revokeToken = async (id: number) => {
    await api(`/api/tokens/${id}`, { method: 'DELETE' });
    loadTokens();
  };

  const teams = (spaces || []).filter((s: any) => s.type !== 'personal');

  return (
    <section className="card-list">
      <div className="card profile-card">
        <div className="avatar" aria-hidden="true">{(user.name || user.email || '?').trim().charAt(0)}</div>
        <div className="profile-info">
          <p className="profile-name">{user.name || user.email}</p>
          <p className="profile-email">{user.email}</p>
        </div>
        <span className="profile-badge">Buffy</span>
      </div>

      <section className="settings-section">
        <div className="section-head">
          <div><h2>دسته‌بندی‌ها</h2><p>دسته‌بندی کارها و پروژه‌ها</p></div>
        </div>
        <div className="card">
          {categories.length === 0 && <p className="helper">دسته‌بندی‌ای ثبت نشده است.</p>}
          <ul>
            {categories.map((c: any) => (
              <li key={c.id} className="cat-row">
                <span className="cat-dot" style={{ background: c.color }} />
                <span>{c.name}</span>
                <span className="helper">({c.kind === 'task' ? 'کار' : 'پروژه'})</span>
              </li>
            ))}
          </ul>
          <p className="helper">دسته‌بندی‌ها را از بخش «دسته‌ها» مدیریت کنید.</p>
        </div>
      </section>

      <section className="settings-section">
        <div className="section-head">
          <div><h2>تیم‌ها و اشتراک‌گذاری</h2><p>مخاطبان و کارهای مشترک با دوستان</p></div>
          <button type="button" className="btn btn-soft btn-small" onClick={onCreateTeam}>+ تیم جدید</button>
        </div>
        <div className="card">
          {teams.length === 0 && <p className="helper">تیمی ندارید.</p>}
          <ul>
            {teams.map((t: any) => (
              <li key={t.key} className="team-row">
                <div className="team-icon" aria-hidden="true"><Icon name="users" /></div>
                <div className="team-info">
                  <strong>{t.name}</strong>
                  <span>{t.role || 'عضو'}</span>
                </div>
                <button type="button" className="btn btn-ghost btn-small" onClick={() => onManageTeam(Number(String(t.key).split(':')[1]))}>مدیریت</button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="settings-section">
        <div className="section-head">
          <div><h2>دسترسی Buffy به API</h2><p>Buffy با این توکن از طریق HTTP مخاطبان و کارهای شما را می‌خواند.</p></div>
        </div>
        <div className="card api-card">
          <div className="api-base">
            <span>آدرس پایه API</span>
            <code dir="ltr">{typeof window !== 'undefined' ? window.location.origin : ''}</code>
          </div>
          <form className="inline-form" onSubmit={createToken}>
            <input value={tokenName} onChange={(e) => setTokenName(e.target.value)} placeholder="نام توکن، مثلاً Buffy" />
            <button type="submit" className="btn btn-primary">ساخت توکن</button>
          </form>
          {err && <p className="field-error">{err}</p>}
          {newToken && (
            <div className="new-token">
              <p className="new-token-warn">توکن (فقط یک بار نمایش داده می‌شود):</p>
              <div className="token-value">
                <code dir="ltr">{newToken}</code>
                <button type="button" className="btn btn-soft btn-small" onClick={() => navigator.clipboard?.writeText(newToken)}>کپی</button>
              </div>
            </div>
          )}
          <div className="token-list">
            {tokens.map((t: any) => (
              <div key={t.id} className="token-row">
                <div className="token-info">
                  <strong>{t.name}</strong>
                  <span className="token-prefix">{t.prefix}…</span>
                  <span className="token-meta">{t.created_at ? new Date(t.created_at).toLocaleDateString('fa-IR') : ''}</span>
                </div>
                <button type="button" className="btn btn-ghost btn-small" onClick={() => revokeToken(t.id)}>لغو</button>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="settings-section">
        <h2>نصب روی گوشی</h2>
        <div className="card install-card">
          <p>دفترچه را می‌توانید مثل یک برنامه روی صفحه اصلی گوشی نصب کنید.</p>
          <a className="btn btn-primary" href="/download/daftarche-android.apk" download>دانلود اپ اندروید (APK)</a>
        </div>
      </section>

      <button type="button" className="btn btn-danger-outline btn-block" onClick={onLogout}>خروج از حساب</button>
    </section>
  );
}
