'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';

type SmsMessage = { id: number; body: string; status: string; recipient?: string };

export default function SmsScreen() {
  const [messages, setMessages] = useState<SmsMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [body, setBody] = useState('');
  const [recipient, setRecipient] = useState('');

  const load = () => {
    api('/api/sms?space=personal').then((res) => {
      if (res.status === 200) setMessages((res.data as any)?.messages || []);
      else setError('بارگذاری پیامک‌ها ناموفق بود.');
    });
  };
  useEffect(load, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    const res = await api('/api/sms?space=personal', { method: 'POST', body: JSON.stringify({ body, recipient }) });
    if (res.status === 201) { setBody(''); setRecipient(''); load(); }
    else setError((res.data as any)?.error || 'ایجاد ناموفق بود.');
  };

  const action = async (id: number, name: string) => {
    const res = await api(`/api/sms/${id}/${name}?space=personal`, { method: 'POST', body: JSON.stringify({}) });
    if (res.status === 200) load();
    else setError((res.data as any)?.error || 'عملیات ناموفق بود.');
  };

  const remove = async (id: number) => {
    const res = await api(`/api/sms/${id}?space=personal`, { method: 'DELETE' });
    if (res.status === 200 || res.status === 204) load();
    else setError((res.data as any)?.error || 'حذف ناموفق بود.');
  };

  return (
    <section className="card-list" aria-live="polite">
      {error && <p>{error}</p>}
      <form onSubmit={create} className="inline-form">
        <input value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder="گیرنده" />
        <input value={body} onChange={(e) => setBody(e.target.value)} placeholder="متن پیامک" />
        <button type="submit">افزودن</button>
      </form>
      {messages.length === 0 && !error && <p className="empty-state">پیامکی ثبت نشده است.</p>}
      <ul>
        {messages.map((m) => (
          <li key={m.id}>
            {m.body} — {m.status} {m.recipient ? `(${m.recipient})` : ''}
            <button onClick={() => action(m.id, 'cancel')}>لغو</button>
            <button onClick={() => action(m.id, 'retry')}>تلاش دوباره</button>
            <button onClick={() => action(m.id, 'sent')}>ارسال شد</button>
            <button onClick={() => action(m.id, 'failed')}>ناموفق</button>
            <button onClick={() => remove(m.id)}>حذف</button>
          </li>
        ))}
      </ul>
    </section>
  );
}