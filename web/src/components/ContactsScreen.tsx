'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';

type Contact = { id: number; name: string; phone: string };

export default function ContactsScreen({ onLogout, embedded = false }: { onLogout?: () => void; embedded?: boolean }) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api('/api/contacts?space=personal').then((res) => {
      if (res.status === 200) setContacts((res.data as any)?.contacts || []);
      else setError('بارگذاری مخاطب‌ها ناموفق بود.');
    });
  }, []);

  return (
    <section className="card-list" aria-live="polite">
      {error && <p>{error}</p>}
      {contacts.length === 0 && !error && <p className="empty-state">هنوز مخاطبی ثبت نشده است.</p>}
      <ul>
        {contacts.map((c) => (
          <li key={c.id}>{c.name} — {c.phone}</li>
        ))}
      </ul>
    </section>
  );
}