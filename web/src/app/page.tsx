'use client';

import { useSession } from '../hooks/useSession';
import AuthScreen from '../components/AuthScreen';
import MainApp from '../components/MainApp';

export default function Home() {
  const { user, loading, login, register, logout } = useSession();

  if (loading) return <div className="boot"><div className="spinner" /><p className="boot-text">در حال بارگذاری…</p></div>;
  if (!user) return <AuthScreen onLogin={login} onRegister={register} />;
  return <MainApp user={user} onLogout={logout} />;
}
