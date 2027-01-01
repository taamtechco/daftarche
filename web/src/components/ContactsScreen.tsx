'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import Icon from './Icon';

type Contact = { id: number; name: string; phone: string; company_role?: string; notes?: string; tags?: string[] };

export default function ContactsScreen({ spaceKey }: { spaceKey: string }) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [q, setQ] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);
  const [form, setForm] = useState({ name: '', phone: '', company_role: '', notes: '', tags: '' });
  const [fieldErrors, setFieldErrors] = useState<any>({});
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const res = await api(`/api/contacts?space=${spaceKey}&q=${encodeURIComponent(q)}`);
    if (res.status === 200) { setContacts((res.data as any)?.contacts || []); setError(null); }
    else setError('بارگذاری مخاطب‌ها ناموفق بود.');
  };
  useEffect(() => { load(); }, [spaceKey, q]);

  const openNew = () => { setEditing(null); setForm({ name: '', phone: '', company_role: '', notes: '', tags: '' }); setFieldErrors({}); setModalOpen(true); };
  const openEdit = (c: Contact) => { setEditing(c); setForm({ name: c.name, phone: c.phone || '', company_role: c.company_role || '', notes: c.notes || '', tags: (c.tags || []).join('، ') }); setFieldErrors({}); setModalOpen(true); };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFieldErrors({});
    const body: any = { name: form.name.trim(), phone: form.phone.trim(), company_role: form.company_role.trim(), notes: form.notes, tags: form.tags.split(/[،,]/).map((t) => t.trim()).filter(Boolean) };
    const url = editing ? `/api/contacts/${editing.id}?space=${spaceKey}` : `/api/contacts?space=${spaceKey}`;
    const res = await api(url, { method: editing ? 'PATCH' : 'POST', body: JSON.stringify(body) });
    setSaving(false);
    if (res.status === 200 || res.status === 201) { setModalOpen(false); load(); }
    else if ((res.data as any)?.fields) setFieldErrors((res.data as any)?.fields);
    else setError((res.data as any)?.error || 'ذخیره ناموفق بود.');
  };

  const remove = async (id: number) => {
    if (!confirm('حذف شود؟')) return;
    const res = await api(`/api/contacts/${id}?space=${spaceKey}`, { method: 'DELETE' });
    if (res.status === 200) load();
    else setError((res.data as any)?.error || 'حذف ناموفق بود.');
  };

  return (
    <section className="view" aria-labelledby="contactsHeading">
      <div className="view-head">
        <div><h1 id="contactsHeading">مخاطبان</h1><p className="view-sub">{contacts.length} مخاطب</p></div>
        <button type="button" className="btn btn-primary btn-small" onClick={openNew}>+ مخاطب جدید</button>
      </div>

      <div className="search-box">
        <span className="search-icon" aria-hidden="true"><Icon name="search" /></span>
        <input value={q} onChange={(e) => setQ(e.target.value)} type="search" placeholder="جست‌وجو در نام، شماره، شرکت یا برچسب" aria-label="جست‌وجوی مخاطبان" />
        {q && <button type="button" className="search-clear" onClick={() => setQ('')}>×</button>}
      </div>

      {error && <p className="form-error">{error}</p>}
      <div className="card-list" aria-live="polite">
        {contacts.length === 0 && !error && (
          <div className="empty">
            <div className="empty-icon" aria-hidden="true"><Icon name="users" /></div>
            <h3>هنوز مخاطبی ثبت نشده است</h3>
            <p>با دکمه + مخاطب جدید اضافه کنید.</p>
          </div>
        )}
        {contacts.map((c) => (
          <div key={c.id} className="card contact-card">
            <div className="contact-top" onClick={(e) => { if ((e.target as HTMLElement).closest('button,a')) return; openEdit(c); }}>
              <div className="avatar" aria-hidden="true">{(c.name || '?').trim().charAt(0)}</div>
              <div className="contact-info">
                <div className="contact-name-row">
                  <strong className="contact-name">{c.name}</strong>
                  <button type="button" className="icon-btn contact-edit-btn" onClick={() => openEdit(c)} aria-label="ویرایش">
                    <Icon name="edit" />
                  </button>
                  <button type="button" className="icon-btn danger" onClick={() => remove(c.id)} aria-label="حذف">
                    <Icon name="trash" />
                  </button>
                </div>
                {c.company_role && <div className="contact-role">{c.company_role}</div>}
                {c.phone && (
                  <a className="call-btn" href={`tel:${c.phone}`}>
                    <span className="call-icon" aria-hidden="true"><Icon name="phone" /></span>
                    <span className="call-number" dir="ltr">{c.phone}</span>
                    <span className="call-label">تماس</span>
                  </a>
                )}
                {!c.phone && <span className="no-phone"><Icon name="phone" /> شماره‌ای ثبت نشده</span>}
              </div>
            </div>
            {c.tags?.length ? (
              <div className="tag-row">{c.tags.map((t) => <span key={t} className="tag">{t}</span>)}</div>
            ) : null}
            {c.notes && <p className="contact-notes">{c.notes}</p>}
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" aria-hidden="true" />
            <div className="sheet-head">
              <h2>{editing ? 'ویرایش مخاطب' : 'مخاطب جدید'}</h2>
              <button type="button" className="icon-btn" onClick={() => setModalOpen(false)} aria-label="بستن"><Icon name="x" /></button>
            </div>
            <form onSubmit={save} noValidate>
              <div className="field">
                <label>نام *</label>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={100} placeholder="نام و نام خانوادگی" />
                {fieldErrors.name && <p className="field-error">{fieldErrors.name}</p>}
              </div>
              <div className="field">
                <label>شماره تلفن</label>
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} type="tel" dir="ltr" inputMode="tel" maxLength={40} placeholder="0912 123 4567" />
                {fieldErrors.phone && <p className="field-error">{fieldErrors.phone}</p>}
              </div>
              <div className="field">
                <label>شرکت یا سمت</label>
                <input value={form.company_role} onChange={(e) => setForm({ ...form, company_role: e.target.value })} maxLength={120} />
                {fieldErrors.company_role && <p className="field-error">{fieldErrors.company_role}</p>}
              </div>
              <div className="field">
                <label>برچسب‌ها</label>
                <input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="خانواده، همکار، دوست" />
                <p className="helper">برچسب‌ها را با ویرگول جدا کنید.</p>
                {fieldErrors.tags && <p className="field-error">{fieldErrors.tags}</p>}
              </div>
              <div className="field">
                <label>یادداشت</label>
                <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={3} maxLength={2000} />
                {fieldErrors.notes && <p className="field-error">{fieldErrors.notes}</p>}
              </div>
              <div className="sheet-actions">
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? '...' : 'ذخیره مخاطب'}</button>
                <button type="button" className="btn btn-ghost" onClick={() => setModalOpen(false)}>انصراف</button>
              </div>
              {editing && (
                <button type="button" className="btn btn-danger-text" onClick={async () => { await remove(editing.id); setModalOpen(false); }}>حذف مخاطب</button>
              )}
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
