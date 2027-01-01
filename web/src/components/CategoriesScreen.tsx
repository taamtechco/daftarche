'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';

type Category = { id: number; name: string; kind: string };

export default function CategoriesScreen() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api('/api/categories?space=personal').then((res) => {
      if (res.status === 200) setCategories((res.data as any)?.categories || []);
      else setError('بارگذاری دسته‌ها ناموفق بود.');
    });
  }, []);

  return (
    <section className="card-list" aria-live="polite">
      {error && <p>{error}</p>}
      {categories.length === 0 && !error && <p className="empty-state">دسته‌ای ثبت نشده است.</p>}
      <ul>
        {categories.map((c) => (
          <li key={c.id}>{c.name} ({c.kind})</li>
        ))}
      </ul>
    </section>
  );
}