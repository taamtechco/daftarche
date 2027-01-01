'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';

type Contact = { id: number; name: string; phone: string };

export default function ContactsScreen({ onLogout }: { onLogout: () => void }) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api('/api/contacts').then((res) => {
      if (res.status === 200) setContacts((res.data as any).contacts || []);
      else setError('بارگذاری مخاطب‌ها ناموفق بود.');
    });
  }, []);

  return (
    <main className="shell">
      <header className="header">
        <h1>مخاطب‌ها</h1>
        <button onClick={onLogout}>خروج</button>
      </header>
      {error && <p>{error}</p>}
      <ul>
        {contacts.map((c) => (
          <li key={c.id}>{c.name} — {c.phone}</li>
        ))}
      </ul>
    </main>
  );
}