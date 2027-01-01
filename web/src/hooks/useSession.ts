'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';

export type SessionUser = { id: number; name: string; email: string };

export function useSession() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api('/api/auth/me').then((res) => {
      if (!active) return;
      if (res.status === 200) setUser((res.data as any).user);
      else setUser(null);
      setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const login = async (email: string, password: string) => {
    const res = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
    if (res.status === 200) setUser((res.data as any).user);
    return res;
  };

  const register = async (name: string, email: string, password: string) => {
    const res = await api('/api/auth/register', { method: 'POST', body: JSON.stringify({ name, email, password }) });
    if (res.status === 200 || res.status === 201) {
      // auto login
      const l = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
      if (l.status === 200) setUser((l.data as any).user);
      return l.status === 200 ? l : res;
    }
    return res;
  };

  const logout = async () => {
    await api('/api/auth/logout', { method: 'POST' });
    setUser(null);
  };

  return { user, loading, login, register, logout };
}