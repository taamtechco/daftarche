'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';

type Task = { id: number; title: string; status: string; priority?: string };

export default function TasksScreen() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api('/api/tasks?space=personal').then((res) => {
      if (res.status === 200) setTasks((res.data as any)?.tasks || []);
      else setError('بارگذاری کارها ناموفق بود.');
    });
  }, []);

  return (
    <section className="card-list" aria-live="polite">
      {error && <p>{error}</p>}
      {tasks.length === 0 && !error && <p className="empty-state">کاری ثبت نشده است.</p>}
      <ul>
        {tasks.map((t) => (
          <li key={t.id}>
            <strong>{t.title}</strong> — {t.status}
          </li>
        ))}
      </ul>
    </section>
  );
}