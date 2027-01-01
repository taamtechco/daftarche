'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';

type Reminder = { id: number; title: string; due_at: string; status: string };

export default function RemindersScreen() {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api('/api/reminders?space=personal').then((res) => {
      if (res.status === 200) setReminders((res.data as any)?.reminders || []);
      else setError('بارگذاری یادآورها ناموفق بود.');
    });
  }, []);

  return (
    <section className="card-list" aria-live="polite">
      {error && <p>{error}</p>}
      {reminders.length === 0 && !error && <p className="empty-state">یادآوری ثبت نشده است.</p>}
      <ul>
        {reminders.map((r) => (
          <li key={r.id}>
            <strong>{r.title}</strong> — {r.status} ({r.due_at})
          </li>
        ))}
      </ul>
    </section>
  );
}