'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';

type Note = { id: number; title: string; body: string };

export default function NotesScreen() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api('/api/notes?space=personal').then((res) => {
      if (res.status === 200) setNotes((res.data as any)?.notes || []);
      else setError('بارگذاری یادداشت‌ها ناموفق بود.');
    });
  }, []);

  return (
    <section className="card-list" aria-live="polite">
      {error && <p>{error}</p>}
      {notes.length === 0 && !error && <p className="empty-state">یادداشتی ثبت نشده است.</p>}
      <ul>
        {notes.map((n) => (
          <li key={n.id}>
            <strong>{n.title}</strong>
            <p>{n.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}