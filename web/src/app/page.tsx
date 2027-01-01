'use client';

import { useState } from 'react';
import { useSession } from '../hooks/useSession';
import ContactsScreen from '../components/ContactsScreen';

export default function Home() {
  const { user, loading, login, logout } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);

  if (loading) return <main className="shell">در حال بارگذاری…</main>;
  if (!user) {
    return (
      <main className="shell">
        <h1>ورود</h1>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setErr(null);
            const res = await login(email, password);
            if (res.status !== 200) setErr((res.data as any)?.error || 'ورود ناموفق بود.');
          }}
        >
          <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ایمیل" />
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="رمز عبور" />
          <button type="submit">ورود</button>
          {err && <p>{err}</p>}
        </form>
      </main>
    );
  }
  return <ContactsScreen onLogout={logout} />;
}