'use client';

import { useState } from 'react';

export default function AuthScreen({ onLogin }: { onLogin: (email: string, password: string) => Promise<{ status: number; data: any }> }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  return (
    <main className="shell">
      <h1>ورود</h1>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setErr(null);
          setLoading(true);
          const res = await onLogin(email, password);
          setLoading(false);
          if (res.status !== 200) setErr(res.data?.error || 'ورود ناموفق بود.');
        }}
      >
        <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ایمیل" />
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="رمز عبور" />
        <button type="submit" disabled={loading}>{loading ? '...' : 'ورود'}</button>
        {err && <p>{err}</p>}
      </form>
    </main>
  );
}