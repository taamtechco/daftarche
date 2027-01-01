'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';

type Note = { id: number; title: string; body: string };

export default function NotesScreen() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editBody, setEditBody] = useState('');

  const load = () => {
    api('/api/notes?space=personal').then((res) => {
      if (res.status === 200) setNotes((res.data as any)?.notes || []);
      else setError('بارگذاری یادداشت‌ها ناموفق بود.');
    });
  };
  useEffect(load, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const res = await api('/api/notes?space=personal', { method: 'POST', body: JSON.stringify({ title, body }) });
    if (res.status === 201) { setTitle(''); setBody(''); load(); }
    else setError((res.data as any)?.error || 'ایجاد ناموفق بود.');
  };

  const remove = async (id: number) => {
    const res = await api(`/api/notes/${id}?space=personal`, { method: 'DELETE' });
    if (res.status === 200 || res.status === 204) load();
    else setError((res.data as any)?.error || 'حذف ناموفق بود.');
  };

  const saveEdit = async (id: number) => {
    const res = await api(`/api/notes/${id}?space=personal`, { method: 'PATCH', body: JSON.stringify({ title: editTitle, body: editBody }) });
    if (res.status === 200) { setEditingId(null); load(); }
    else setError((res.data as any)?.error || 'ویرایش ناموفق بود.');
  };

  return (
    <section className="card-list" aria-live="polite">
      {error && <p>{error}</p>}
      <form onSubmit={create} className="inline-form">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="عنوان" />
        <input value={body} onChange={(e) => setBody(e.target.value)} placeholder="متن" />
        <button type="submit">افزودن</button>
      </form>
      {notes.length === 0 && !error && <p className="empty-state">یادداشتی ثبت نشده است.</p>}
      <ul>
        {notes.map((n) => (
          <li key={n.id}>
            {editingId === n.id ? (
              <>
                <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
                <input value={editBody} onChange={(e) => setEditBody(e.target.value)} />
                <button onClick={() => saveEdit(n.id)}>ذخیره</button>
                <button onClick={() => setEditingId(null)}>لغو</button>
              </>
            ) : (
              <>
                <strong>{n.title}</strong>
                <p>{n.body}</p>
                <button onClick={() => { setEditingId(n.id); setEditTitle(n.title); setEditBody(n.body); }}>ویرایش</button>
                <button onClick={() => remove(n.id)}>حذف</button>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}