'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';

type Project = { id: number; name: string; status: string; progress?: number };

export default function ProjectsScreen() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');

  const load = () => {
    api('/api/projects?space=personal').then((res) => {
      if (res.status === 200) setProjects((res.data as any)?.projects || []);
      else setError('بارگذاری پروژه‌ها ناموفق بود.');
    });
  };
  useEffect(load, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const res = await api('/api/projects?space=personal', { method: 'POST', body: JSON.stringify({ name }) });
    if (res.status === 201) { setName(''); load(); }
    else setError((res.data as any)?.error || 'ایجاد ناموفق بود.');
  };

  const remove = async (id: number) => {
    const res = await api(`/api/projects/${id}?space=personal`, { method: 'DELETE' });
    if (res.status === 200 || res.status === 204) load();
    else setError((res.data as any)?.error || 'حذف ناموفق بود.');
  };

  const saveEdit = async (id: number) => {
    const res = await api(`/api/projects/${id}?space=personal`, { method: 'PATCH', body: JSON.stringify({ name: editName }) });
    if (res.status === 200) { setEditingId(null); load(); }
    else setError((res.data as any)?.error || 'ویرایش ناموفق بود.');
  };

  return (
    <section className="card-list" aria-live="polite">
      {error && <p>{error}</p>}
      <form onSubmit={create} className="inline-form">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="نام پروژه" />
        <button type="submit">افزودن</button>
      </form>
      {projects.length === 0 && !error && <p className="empty-state">پروژه‌ای ثبت نشده است.</p>}
      <ul>
        {projects.map((p) => (
          <li key={p.id}>
            {editingId === p.id ? (
              <>
                <input value={editName} onChange={(e) => setEditName(e.target.value)} />
                <button onClick={() => saveEdit(p.id)}>ذخیره</button>
                <button onClick={() => setEditingId(null)}>لغو</button>
              </>
            ) : (
              <>
                <strong>{p.name}</strong> — {p.status}{typeof p.progress === 'number' ? ` (${p.progress}%)` : ''}
                <button onClick={() => { setEditingId(p.id); setEditName(p.name); }}>ویرایش</button>
                <button onClick={() => remove(p.id)}>حذف</button>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}