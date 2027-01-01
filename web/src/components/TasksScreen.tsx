'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';

type Task = { id: number; title: string; status: string };

export default function TasksScreen() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');

  const load = () => {
    api('/api/tasks?space=personal').then((res) => {
      if (res.status === 200) setTasks((res.data as any)?.tasks || []);
      else setError('بارگذاری کارها ناموفق بود.');
    });
  };
  useEffect(load, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const res = await api('/api/tasks?space=personal', { method: 'POST', body: JSON.stringify({ title }) });
    if (res.status === 201) { setTitle(''); load(); }
    else setError((res.data as any)?.error || 'ایجاد ناموفق بود.');
  };

  const remove = async (id: number) => {
    const res = await api(`/api/tasks/${id}?space=personal`, { method: 'DELETE' });
    if (res.status === 200 || res.status === 204) load();
    else setError((res.data as any)?.error || 'حذف ناموفق بود.');
  };

  const saveEdit = async (id: number) => {
    const res = await api(`/api/tasks/${id}?space=personal`, { method: 'PATCH', body: JSON.stringify({ title: editTitle }) });
    if (res.status === 200) { setEditingId(null); load(); }
    else setError((res.data as any)?.error || 'ویرایش ناموفق بود.');
  };

  return (
    <section className="card-list" aria-live="polite">
      {error && <p>{error}</p>}
      <form onSubmit={create} className="inline-form">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="عنوان کار" />
        <button type="submit">افزودن</button>
      </form>
      {tasks.length === 0 && !error && <p className="empty-state">کاری ثبت نشده است.</p>}
      <ul>
        {tasks.map((t) => (
          <li key={t.id}>
            {editingId === t.id ? (
              <>
                <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
                <button onClick={() => saveEdit(t.id)}>ذخیره</button>
                <button onClick={() => setEditingId(null)}>لغو</button>
              </>
            ) : (
              <>
                {t.title} — {t.status}
                <button onClick={() => { setEditingId(t.id); setEditTitle(t.title); }}>ویرایش</button>
                <button onClick={() => remove(t.id)}>حذف</button>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}