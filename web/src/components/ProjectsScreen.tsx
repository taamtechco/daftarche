'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';

type Project = { id: number; name: string; status: string; progress?: number };

export default function ProjectsScreen() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api('/api/projects?space=personal').then((res) => {
      if (res.status === 200) setProjects((res.data as any)?.projects || []);
      else setError('بارگذاری پروژه‌ها ناموفق بود.');
    });
  }, []);

  return (
    <section className="card-list" aria-live="polite">
      {error && <p>{error}</p>}
      {projects.length === 0 && !error && <p className="empty-state">پروژه‌ای ثبت نشده است.</p>}
      <ul>
        {projects.map((p) => (
          <li key={p.id}>
            <strong>{p.name}</strong> — {p.status}{typeof p.progress === 'number' ? ` (${p.progress}%)` : ''}
          </li>
        ))}
      </ul>
    </section>
  );
}