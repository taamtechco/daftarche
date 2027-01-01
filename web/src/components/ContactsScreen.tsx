'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';

type Contact = { id: number; name: string; phone: string; notes?: string };

export default function ContactsScreen() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');

  const load = () => {
    api('/api/contacts?space=personal').then((res) => {
      if (res.status === 200) setContacts((res.data as any)?.contacts || []);
      else setError('بارگذاری مخاطب‌ها ناموفق بود.');
    });
  };

  useEffect(load, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const res = await api('/api/contacts?space=personal', { method: 'POST', body: JSON.stringify({ name, phone }) });
    if (res.status === 201) { setName(''); setPhone(''); load(); }
    else setError((res.data as any)?.error || 'ایجاد ناموفق بود.');
  };

  const remove = async (id: number) => {
    const res = await api(`/api/contacts/${id}?space=personal`, { method: 'DELETE' });
    if (res.status === 200 || res.status === 204) load();
    else setError((res.data as any)?.error || 'حذف ناموفق بود.');
  };

  const startEdit = (c: Contact) => { setEditingId(c.id); setEditName(c.name); setEditPhone(c.phone); };
  const saveEdit = async (id: number) => {
    const res = await api(`/api/contacts/${id}?space=personal`, { method: 'PATCH', body: JSON.stringify({ name: editName, phone: editPhone }) });
    if (res.status === 200) { setEditingId(null); load(); }
    else setError((res.data as any)?.error || 'ویرایش ناموفق بود.');
  };

  return (
    <section className="card-list" aria-live="polite">
      {error && <p>{error}</p>}
      <form onSubmit={create} className="inline-form">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="نام" />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="تلفن" />
        <button type="submit">افزودن</button>
      </form>
      {contacts.length === 0 && !error && <p className="empty-state">هنوز مخاطبی ثبت نشده است.</p>}
      <ul>
        {contacts.map((c) => (
          <li key={c.id}>
            {editingId === c.id ? (
              <>
                <input value={editName} onChange={(e) => setEditName(e.target.value)} />
                <input value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
                <button onClick={() => saveEdit(c.id)}>ذخیره</button>
                <button onClick={() => setEditingId(null)}>لغو</button>
              </>
            ) : (
              <>
                {c.name} — {c.phone}
                <button onClick={() => startEdit(c)}>ویرایش</button>
                <button onClick={() => remove(c.id)}>حذف</button>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}