'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import DatePicker from './DatePicker';
import Icon from './Icon';

const STATUSES = [
  { v: 'planned', l: 'برنامه‌ریزی‌شده' },
  { v: 'active', l: 'فعال' },
  { v: 'on_hold', l: 'متوقف‌شده' },
  { v: 'done', l: 'تمام‌شده' },
];

export default function ProjectsScreen({ spaceKey }: { spaceKey: string }) {
  const [projects, setProjects] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('open');
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [form, setForm] = useState<any>({ name: '', description: '', status: 'planned', category_id: '', due_date: '', contact_id: '', tags: '' });
  const [fieldErrors, setFieldErrors] = useState<any>({});
  const [saving, setSaving] = useState(false);

  const loadMeta = async () => {
    const [ca, co] = await Promise.all([
      api(`/api/categories?space=${spaceKey}&kind=project`),
      api(`/api/contacts?space=${spaceKey}`),
    ]);
    if (ca.status === 200) setCategories((ca.data as any)?.categories || []);
    if (co.status === 200) setContacts((co.data as any)?.contacts || []);
  };
  const load = async () => {
    const params = new URLSearchParams({ space: spaceKey });
    if (statusFilter) params.set('status', statusFilter);
    const res = await api(`/api/projects?${params.toString()}`);
    if (res.status === 200) { setProjects((res.data as any)?.projects || []); setError(null); }
    else setError('بارگذاری پروژه‌ها ناموفق بود.');
  };
  useEffect(() => { loadMeta(); }, [spaceKey]);
  useEffect(() => { load(); }, [spaceKey, statusFilter]);

  const openNew = () => { setEditing(null); setForm({ name: '', description: '', status: 'planned', category_id: '', due_date: '', contact_id: '', tags: '' }); setFieldErrors({}); setModalOpen(true); };
  const openEdit = (p: any) => { setEditing(p); setForm({ name: p.name, description: p.description || '', status: p.status, category_id: p.category_id ? String(p.category_id) : '', due_date: p.due_date || '', contact_id: p.contact_id ? String(p.contact_id) : '', tags: (p.tags || []).join('، ') }); setFieldErrors({}); setModalOpen(true); };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFieldErrors({});
    const body: any = { name: form.name.trim(), description: form.description, status: form.status, category_id: form.category_id ? Number(form.category_id) : null, due_date: form.due_date || null, contact_id: form.contact_id ? Number(form.contact_id) : null, tags: form.tags.split(/[،,]/).map((t: string) => t.trim()).filter(Boolean) };
    const url = editing ? `/api/projects/${editing.id}?space=${spaceKey}` : `/api/projects?space=${spaceKey}`;
    const res = await api(url, { method: editing ? 'PATCH' : 'POST', body: JSON.stringify(body) });
    setSaving(false);
    if (res.status === 200 || res.status === 201) { setModalOpen(false); load(); }
    else if ((res.data as any)?.fields) setFieldErrors((res.data as any)?.fields);
    else setError((res.data as any)?.error || 'ذخیره ناموفق بود.');
  };
  const remove = async (id: number) => {
    if (!confirm('حذف شود؟')) return;
    const res = await api(`/api/projects/${id}?space=${spaceKey}`, { method: 'DELETE' });
    if (res.status === 200) load();
    else setError((res.data as any)?.error || 'حذف ناموفق بود.');
  };

  const statusLabel = (s: string) => STATUSES.find((x) => x.v === s)?.l || s;

  return (
    <section className="view">
      <div className="view-head">
        <div><h1>پروژه‌ها</h1><p className="view-sub">{projects.length} پروژه</p></div>
        <button type="button" className="btn btn-primary btn-small" onClick={openNew}>+ پروژه جدید</button>
      </div>
      <div className="filter-chips" role="group">
        {[
          { v: 'open', l: 'باز' },
          { v: 'all', l: 'همه' },
          { v: 'planned', l: 'برنامه‌ریزی‌شده' },
          { v: 'active', l: 'فعال' },
          { v: 'on_hold', l: 'متوقف‌شده' },
          { v: 'done', l: 'تمام‌شده' },
        ].map((f) => (
          <button key={f.v} type="button" className={`chip ${statusFilter === f.v ? 'is-active' : ''}`} onClick={() => setStatusFilter(f.v)}>{f.l}</button>
        ))}
      </div>
      {error && <p className="form-error">{error}</p>}
      <div className="card-list" aria-live="polite">
        {projects.length === 0 && !error && (
          <div className="empty">
            <div className="empty-icon" aria-hidden="true"><Icon name="folder" /></div>
            <h3>پروژه‌ای ثبت نشده است</h3>
            <p>با دکمه + پروژه جدید اضافه کنید.</p>
          </div>
        )}
        {projects.map((p) => {
          const doneCount = Number(p.task_done || 0);
          const total = Number(p.task_total || 0);
          const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;
          return (
            <div key={p.id} className={`item-card ${p.status === 'done' ? 'is-done' : ''}`}>
              <div className="item-main">
                <button type="button" className="item-title" onClick={() => openEdit(p)}>{p.name}</button>
                {p.description && <p className="item-desc">{p.description}</p>}
                <div className="task-meta">
                  <span className={`status-badge status-${p.status}`}>{statusLabel(p.status)}</span>
                  {p.category_name && <span className="meta-chip"><span className="cat-dot" style={{ background: p.category_color || '#167a63' }} />{p.category_name}</span>}
                  {p.due_date && <span className="meta-chip">{p.due_date}</span>}
                  {p.contact_name && <span className="meta-chip">{p.contact_name}</span>}
                </div>
                {p.tags?.length ? <div className="tag-row">{p.tags.map((tg: string) => <span key={tg} className="tag">{tg}</span>)}</div> : null}
                {total > 0 && (
                  <div className="progress-line">
                    <div className="progress-track"><div className="progress-fill" style={{ width: `${pct}%` }} /></div>
                    <span>{doneCount} از {total} کار</span>
                  </div>
                )}
              </div>
              <button type="button" className="task-edit-btn" onClick={() => openEdit(p)} aria-label="ویرایش پروژه">
                <Icon name="edit" />
              </button>
            </div>
          );
        })}
      </div>

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="sheet sheet-tall" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" aria-hidden="true" />
            <div className="sheet-head">
              <h2>{editing ? 'ویرایش پروژه' : 'پروژه جدید'}</h2>
              <button type="button" className="icon-btn" onClick={() => setModalOpen(false)} aria-label="بستن"><Icon name="x" /></button>
            </div>
            <form onSubmit={save} noValidate>
              <div className="field">
                <label>نام پروژه *</label>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={160} />
                {fieldErrors.name && <p className="field-error">{fieldErrors.name}</p>}
              </div>
              <div className="field">
                <label>توضیحات</label>
                <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} maxLength={2000} />
              </div>
              <div className="field">
                <label>وضعیت پروژه</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  {STATUSES.map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}
                </select>
              </div>
              <div className="field">
                <label>دسته‌بندی پروژه</label>
                <select value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })}>
                  <option value="">بدون دسته‌بندی</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label>تاریخ پایان</label>
                <button type="button" className="date-trigger" onClick={() => setDatePickerOpen(true)}>
                  <span className="date-trigger-icon" aria-hidden="true"><Icon name="calendar" /></span>
                  <span>{form.due_date || 'بدون تاریخ'}</span>
                  <span className="chev" aria-hidden="true"><Icon name="chevronDown" /></span>
                </button>
              </div>
              <div className="field">
                <label>مخاطب مرتبط</label>
                <select value={form.contact_id} onChange={(e) => setForm({ ...form, contact_id: e.target.value })}>
                  <option value="">بدون مخاطب</option>
                  {contacts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label>برچسب‌ها</label>
                <input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="مهم، توسعه، فروش" />
                <p className="helper">برچسب‌ها را با ویرگول جدا کنید.</p>
              </div>
              <div className="sheet-actions">
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? '...' : 'ذخیره پروژه'}</button>
                <button type="button" className="btn btn-ghost" onClick={() => setModalOpen(false)}>انصراف</button>
              </div>
              {editing && (
                <button type="button" className="btn btn-danger-text" onClick={async () => { await remove(editing.id); setModalOpen(false); }}>حذف پروژه</button>
              )}
            </form>
            {datePickerOpen && (
              <div className="modal-backdrop" onClick={() => setDatePickerOpen(false)}>
                <div className="sheet sheet-small" onClick={(e) => e.stopPropagation()}>
                  <DatePicker value={form.due_date} onChange={(v) => setForm({ ...form, due_date: v })} onClose={() => setDatePickerOpen(false)} />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
