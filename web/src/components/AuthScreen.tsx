'use client';

import { useState } from 'react';
import Icon from './Icon';

export default function AuthScreen({ onLogin, onRegister }: { onLogin: (email: string, password: string) => Promise<{ status: number; data: any }>; onRegister: (name: string, email: string, password: string) => Promise<{ status: number; data: any }> }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    const res = mode === 'login' ? await onLogin(email, password) : await onRegister(name, email, password);
    setLoading(false);
    if (res.status !== 200 && res.status !== 201) setErr((res.data as any)?.error || 'ناموفق بود.');
  };

  return (
    <div className="auth">
      <div className="auth-wrap">
        <div className="auth-brand">
          <div className="brand-mark brand-mark-lg" aria-hidden="true">
            <svg viewBox="0 0 24 24"><rect x="4.5" y="2.8" width="15" height="18.4" rx="4.2" fill="#fff"/><circle cx="12" cy="9.6" r="2.35" fill="#167a63"/><path d="M8.1 16.5c.45-2.15 1.85-3.3 3.9-3.3s3.45 1.15 3.9 3.3" fill="#167a63"/></svg>
          </div>
          <h1>دفترچه</h1>
          <p>مخاطبان و کارها، ساده و همیشه همراه</p>
        </div>
        <div className="auth-card">
          <div className="segmented" role="tablist">
            <button type="button" className={mode === 'login' ? 'is-active' : ''} onClick={() => setMode('login')}>ورود</button>
            <button type="button" className={mode === 'register' ? 'is-active' : ''} onClick={() => setMode('register')}>ثبت‌نام</button>
          </div>
          <form onSubmit={submit} noValidate>
            {mode === 'register' && (
              <div className="field">
                <label>نام</label>
                <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="مثلاً امین" />
              </div>
            )}
            <div className="field">
              <label>ایمیل</label>
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" dir="ltr" inputMode="email" autoComplete="email" maxLength={254} placeholder="name@example.com" />
            </div>
            <div className="field">
              <label>رمز عبور</label>
              <div className="password-wrap">
                <input value={password} onChange={(e) => setPassword(e.target.value)} type={showPw ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} maxLength={200} placeholder="رمز عبور" />
                <button type="button" className="pw-toggle" onClick={() => setShowPw((v) => !v)} aria-label="نمایش رمز عبور">
                  <Icon name={showPw ? 'eyeOff' : 'eye'} />
                </button>
              </div>
              {mode === 'register' && <p className="helper">رمز عبور باید حداقل ۸ کاراکتر باشد.</p>}
            </div>
            {err && <div className="form-error" role="alert">{err}</div>}
            <button type="submit" className="btn btn-primary btn-block" disabled={loading}>{loading ? '...' : mode === 'login' ? 'ورود به دفترچه' : 'ساخت حساب'}</button>
          </form>
          <p className="auth-foot">اطلاعات هر حساب فقط برای خودتان است.</p>
        </div>
      </div>
    </div>
  );
}
