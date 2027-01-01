'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';

type Reminder = { id: number; title: string; due_at: string; status: string };

export default function RemindersScreen() {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [dueAt, setDueAt] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');

  const load = () => {
    api('/api/reminders?space=personal').then((res) => {
      if (res.status === 200) setReminders((res.data as any)?.reminders || []);
      else setError('بارگذاری یادآورها ناموفق بود.');
    });
  };
  useEffect(load, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const res = await api('/api/reminders?space=personal', { method: 'POST', body: JSON.stringify({ title, due_at: dueAt || new Date().toISOString() }) });
    if (res.status === 201) { setTitle(''); setDueAt(''); load(); }
    else setError((res.data as any)?.error || 'ایجاد ناموفق بود.');
  };

  const remove = async (id: number) => {
    const res = await api(`/api/reminders/${id}?space=personal`, { method: 'DELETE' });
    if (res.status === 200 || res.status === 204) load();
    else setError((res.data as any)?.error || 'حذف ناموفق بود.');
  };

  const saveEdit = async (id: number) => {
    const res = await api(`/api/reminders/${id}?space=personal`, { method: 'PATCH', body: JSON.stringify({ title: editTitle }) });
    if (res.status === 200) { setEditingId(null); load(); }
    else setError((res.data as any)?.error || 'ویرایش ناموفق بود.');
  };

  return (
    <section className="card-list" aria-live="polite">
      {error && <p>{error}</p>}
      <form onSubmit={create} className="inline-form">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="عنوان یادآور" />
        <input value={dueAt} onChange={(e) => setDueAt(e.target.value)} placeholder="زمان (ISO)" />
        <button type="submit">افزودن</button>
      </form>
      {reminders.length === 0 && !error && <p className="empty-state">یادآوری ثبت نشده است.</p>}
      <ul>
        {reminders.map((r) => (
          <li key={r.id}>
            {editingId === r.id ? (
              <>
                <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
                <button onClick={() => saveEdit(r.id)}>ذخیره</button>
                <button onClick={() => setEditingId(null)}>لغو</button>
              </>
            ) : (
              <>
                <strong>{r.title}</strong> — {r.status} ({r.due_at})
                <button onClick={() => { setEditingId(r.id); setEditTitle(r.title); }}>ویرایش</button>
                <button onClick={() => remove(r.id)}>حذف</button>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}