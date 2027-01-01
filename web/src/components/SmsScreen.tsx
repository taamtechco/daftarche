'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import DatePicker from './DatePicker';

const FILTERS = [
  { v: 'all', l: 'همه' },
  { v: 'scheduled', l: 'زمان‌بندی‌شده' },
  { v: 'sent', l: 'ارسال‌شده' },
  { v: 'failed', l: 'ناموفق' },
  { v: 'canceled', l: 'لغو‌شده' },
];

export default function SmsScreen({ spaceKey }: { spaceKey: string }) {
  const [messages, setMessages] = useState<any[]>([]);
  const [filter, setFilter] = useState('all');
  const [config, setConfig] = useState<any>(null);
  const [contacts, setContacts] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [form, setForm] = useState({ contact_id: '', phone: '', body: '', scheduled_at: '' });
  const [fieldErrors, setFieldErrors] = useState<any>({});
  const [saving, setSaving] = useState(false);

  const loadContacts = async () => {
    const res = await api(`/api/contacts?space=${spaceKey}`);
    if (res.status === 200) setContacts((res.data as any)?.contacts || []);
  };
  const load = async () => {
    const res = await api(`/api/sms?space=${spaceKey}&status=${filter}`);
    if (res.status === 200) {
      setMessages((res.data as any)?.messages || []);
      setConfig((res.data as any)?.sms || null);
      setError(null);
    } else setError('بارگذاری پیامک‌ها ناموفق بود.');
  };
  useEffect(() => { loadContacts(); }, [spaceKey]);
  useEffect(() => { load(); }, [spaceKey, filter]);

  const openNew = () => { setEditing(null); setForm({ contact_id: '', phone: '', body: '', scheduled_at: '' }); setFieldErrors({}); setModalOpen(true); };
  const openEdit = (m: any) => { setEditing(m); setForm({ contact_id: m.contact_id ? String(m.contact_id) : '', phone: m.phone || '', body: m.body, scheduled_at: m.scheduled_at ? m.scheduled_at.slice(0, 16) : '' }); setFieldErrors({}); setModalOpen(true); };

  const onContactChange = (id: string) => {
    const c = contacts.find((x) => String(x.id) === id);
    setForm((f) => ({ ...f, contact_id: id, phone: c?.phone || f.phone }));
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFieldErrors({});
    const body: any = { body: form.body.trim(), scheduled_at: form.scheduled_at, phone: form.phone.trim() || undefined, contact_id: form.contact_id ? Number(form.contact_id) : undefined };
    const url = editing ? `/api/sms/${editing.id}?space=${spaceKey}` : `/api/sms?space=${spaceKey}`;
    const res = await api(url, { method: editing ? 'PATCH' : 'POST', body: JSON.stringify(body) });
    setSaving(false);
    if (res.status === 200 || res.status === 201) { setModalOpen(false); load(); }
    else if ((res.data as any)?.fields) setFieldErrors((res.data as any)?.fields);
    else setError((res.data as any)?.error || 'ذخیره ناموفق بود.');
  };
  const remove = async (id: number) => {
    if (!confirm('حذف شود؟')) return;
    const res = await api(`/api/sms/${id}?space=${spaceKey}`, { method: 'DELETE' });
    if (res.status === 200) load();
    else setError((res.data as any)?.error || 'حذف ناموفق بود.');
  };
  const cancel = async (id: number) => { await api(`/api/sms/${id}/cancel?space=${spaceKey}`, { method: 'POST' }); load(); };
  const retry = async (id: number) => { await api(`/api/sms/${id}/retry?space=${spaceKey}`, { method: 'POST', body: JSON.stringify({}) }); load(); };

  const statusLabel = (s: string) => ({ scheduled: 'زمان‌بندی‌شده', sent: 'ارسال‌شده', failed: 'ناموفق', canceled: 'لغو‌شده' }[s] || s);

  return (
    <section className="view">
      <div className="view-head">
        <div><h1>پیامک‌ها</h1><p className="view-sub">{messages.length} پیامک</p></div>
        <button type="button" className="btn btn-primary btn-small" onClick={openNew}>+ پیامک جدید</button>
      </div>
      {!config?.configured && (
        <div className="notice">
          <span>سرویس پیامک پنل تنظیم نشده است؛ پیامک‌ها ذخیره می‌شوند اما ارسال نمی‌شوند.</span>
        </div>
      )}
      <div className="filter-chips">
        {FILTERS.map((f) => (
          <button key={f.v} type="button" className={`chip ${filter === f.v ? 'is-active' : ''}`} onClick={() => setFilter(f.v)}>{f.l}</button>
        ))}
      </div>
      {error && <p className="form-error">{error}</p>}
      <div className="card-list" aria-live="polite">
        {messages.length === 0 && !error && <p className="empty-state">پیامکی ثبت نشده است.</p>}
        {messages.map((m) => (
          <div key={m.id} className="card sms-card">
            <div className="sms-top">
              <div>
                <div className="sms-body">{m.body}</div>
                <div className="sms-meta">
                  <span className="status-chip">{statusLabel(m.status)}</span>
                  <span>{m.phone}</span>
                  {m.scheduled_at && <span>{m.scheduled_at.slice(0, 16)}</span>}
                  {m.contact_name && <span>👤 {m.contact_name}</span>}
                </div>
                {m.error && <p className="field-error">{m.error}</p>}
              </div>
              <div className="sms-actions">
                {m.status === 'scheduled' && (
                  <>
                    <button type="button" className="icon-btn" onClick={() => openEdit(m)} />
                    <button type="button" className="btn btn-ghost btn-small" onClick={() => cancel(m.id)}>لغو</button>
                  </>
                )}
                {(m.status === 'failed' || m.status === 'canceled') && (
                  <button type="button" className="btn btn-soft btn-small" onClick={() => retry(m.id)}>تلاش مجدد</button>
                )}
                <button type="button" className="icon-btn danger" onClick={() => remove(m.id)} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="sheet sheet-tall" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" aria-hidden="true" />
            <div className="sheet-head">
              <h2>{editing ? 'ویرایش پیامک' : 'پیامک جدید'}</h2>
              <button type="button" className="icon-btn" onClick={() => setModalOpen(false)} aria-label="بستن" />
            </div>
            <form onSubmit={save} noValidate>
              <div className="field">
                <label>مخاطب</label>
                <select value={form.contact_id} onChange={(e) => onContactChange(e.target.value)}>
                  <option value="">بدون مخاطب</option>
                  {contacts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label>شماره گیرنده</label>
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} type="tel" dir="ltr" inputMode="tel" maxLength={40} placeholder="09121234567" />
                <p className="helper">اگر مخاطب انتخاب کنید، شماره او خودکار پر می‌شود.</p>
                {fieldErrors.phone && <p className="field-error">{fieldErrors.phone}</p>}
              </div>
              <div className="field">
                <label>متن پیامک *</label>
                <textarea value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} rows={4} maxLength={1000} />
                {fieldErrors.body && <p className="field-error">{fieldErrors.body}</p>}
              </div>
              <div className="field">
                <label>زمان ارسال</label>
                <button type="button" className="date-trigger" onClick={() => setDatePickerOpen(true)}>
                  <span className="date-trigger-icon" aria-hidden="true" />
                  <span>{form.scheduled_at || 'انتخاب زمان'}</span>
                </button>
                {fieldErrors.scheduled_at && <p className="field-error">{fieldErrors.scheduled_at}</p>}
              </div>
              {fieldErrors && Object.keys(fieldErrors).length > 0 && <div className="form-error">لطفاً خطاهای فرم را برطرف کنید.</div>}
              <div className="sheet-actions">
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? '...' : 'ذخیره پیامک'}</button>
                <button type="button" className="btn btn-ghost" onClick={() => setModalOpen(false)}>انصراف</button>
              </div>
            </form>
            {datePickerOpen && (
              <div className="modal-backdrop" onClick={() => setDatePickerOpen(false)}>
                <div className="sheet sheet-small" onClick={(e) => e.stopPropagation()}>
                  <DatePicker value={form.scheduled_at} onChange={(v) => setForm({ ...form, scheduled_at: v })} withTime onClose={() => setDatePickerOpen(false)} />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
