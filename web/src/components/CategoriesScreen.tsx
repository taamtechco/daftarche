'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';

type Category = { id: number; name: string; kind: string };

export default function CategoriesScreen() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [kind, setKind] = useState('task');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');

  const load = () => {
    api('/api/categories?space=personal').then((res) => {
      if (res.status === 200) setCategories((res.data as any)?.categories || []);
      else setError('بارگذاری دسته‌ها ناموفق بود.');
    });
  };
  useEffect(load, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const res = await api('/api/categories?space=personal', { method: 'POST', body: JSON.stringify({ name, kind }) });
    if (res.status === 201) { setName(''); load(); }
    else setError((res.data as any)?.error || 'ایجاد ناموفق بود.');
  };

  const remove = async (id: number) => {
    const res = await api(`/api/categories/${id}?space=personal`, { method: 'DELETE' });
    if (res.status === 200 || res.status === 204) load();
    else setError((res.data as any)?.error || 'حذف ناموفق بود.');
  };

  const saveEdit = async (id: number) => {
    const res = await api(`/api/categories/${id}?space=personal`, { method: 'PATCH', body: JSON.stringify({ name: editName }) });
    if (res.status === 200) { setEditingId(null); load(); }
    else setError((res.data as any)?.error || 'ویرایش ناموفق بود.');
  };

  return (
    <section className="card-list" aria-live="polite">
      {error && <p>{error}</p>}
      <form onSubmit={create} className="inline-form">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="نام دسته" />
        <select value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="task">کار</option>
          <option value="project">پروژه</option>
        </select>
        <button type="submit">افزودن</button>
      </form>
      {categories.length === 0 && !error && <p className="empty-state">دسته‌ای ثبت نشده است.</p>}
      <ul>
        {categories.map((c) => (
          <li key={c.id}>
            {editingId === c.id ? (
              <>
                <input value={editName} onChange={(e) => setEditName(e.target.value)} />
                <button onClick={() => saveEdit(c.id)}>ذخیره</button>
                <button onClick={() => setEditingId(null)}>لغو</button>
              </>
            ) : (
              <>
                {c.name} ({c.kind})
                <button onClick={() => { setEditingId(c.id); setEditName(c.name); }}>ویرایش</button>
                <button onClick={() => remove(c.id)}>حذف</button>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}