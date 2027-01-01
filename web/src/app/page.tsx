'use client';

import { useSession } from '../hooks/useSession';
import AuthScreen from '../components/AuthScreen';
import TabbedShell from '../components/TabbedShell';

export default function Home() {
  const { user, loading, login, logout } = useSession();

  if (loading) return <main className="shell">در حال بارگذاری…</main>;
  if (!user) return <AuthScreen onLogin={login} />;
  return <TabbedShell onLogout={logout} />;
}