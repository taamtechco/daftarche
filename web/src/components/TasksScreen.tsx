'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import DatePicker from './DatePicker';
import Icon from './Icon';

const STATUSES = [
  { v: 'todo', l: 'برای انجام' },
  { v: 'in_progress', l: 'در حال انجام' },
  { v: 'waiting', l: 'در انتظار' },
  { v: 'done', l: 'انجام‌شده' },
  { v: 'cancelled', l: 'لغو شده' },
];

export default function TasksScreen({ spaceKey }: { spaceKey: string }) {
  const [tasks, setTasks] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('open');
  const [projectFilter, setProjectFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [form, setForm] = useState<any>({ title: '', due_date: '', status: 'todo', project_id: '', category_id: '', contact_id: '', assignee: '', tags: '', notify_on_status_change: false, status_sms_template: '' });
  const [fieldErrors, setFieldErrors] = useState<any>({});
  const [saving, setSaving] = useState(false);

  const loadMeta = async () => {
    const [pr, ca, co] = await Promise.all([
      api(`/api/projects?space=${spaceKey}`),
      api(`/api/categories?space=${spaceKey}&kind=task`),
      api(`/api/contacts?space=${spaceKey}`),
    ]);
    if (pr.status === 200) setProjects((pr.data as any)?.projects || []);
    if (ca.status === 200) setCategories((ca.data as any)?.categories || []);
    if (co.status === 200) setContacts((co.data as any)?.contacts || []);
  };

  const load = async () => {
    const params = new URLSearchParams({ space: spaceKey });
    if (statusFilter) params.set('status', statusFilter);
    if (q) params.set('q', q);
    if (projectFilter) params.set('project_id', projectFilter);
    if (categoryFilter) params.set('category_id', categoryFilter);
    if (tagFilter) params.set('tag', tagFilter);
    const res = await api(`/api/tasks?${params.toString()}`);
    if (res.status === 200) { setTasks((res.data as any)?.tasks || []); setError(null); }
    else setError('بارگذاری کارها ناموفق بود.');
  };

  useEffect(() => { loadMeta(); }, [spaceKey]);
  useEffect(() => { load(); }, [spaceKey, statusFilter, q, projectFilter, categoryFilter, tagFilter]);

  const allTags = Array.from(new Set(tasks.flatMap((t) => t.tags || [])));

  const openNew = () => {
    setEditing(null);
    setForm({ title: '', due_date: '', status: 'todo', project_id: '', category_id: '', contact_id: '', assignee: '', tags: '', notify_on_status_change: false, status_sms_template: '' });
    setFieldErrors({});
    setModalOpen(true);
  };
  const openEdit = (t: any) => {
    setEditing(t);
    setForm({ title: t.title, due_date: t.due_date || '', status: t.status || (t.completed ? 'done' : 'todo'), project_id: t.project_id ? String(t.project_id) : '', category_id: t.category_id ? String(t.category_id) : '', contact_id: t.contact_id ? String(t.contact_id) : '', assignee: t.assignee || '', tags: (t.tags || []).join('، '), notify_on_status_change: !!t.notify_on_status_change, status_sms_template: t.status_sms_template || '' });
    setFieldErrors({});
    setModalOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFieldErrors({});
    const body: any = {
      title: form.title.trim(),
      status: form.status,
      due_date: form.due_date || null,
      project_id: form.project_id ? Number(form.project_id) : null,
      category_id: form.category_id ? Number(form.category_id) : null,
      contact_id: form.contact_id ? Number(form.contact_id) : null,
      assignee: form.assignee.trim() || null,
      tags: form.tags.split(/[،,]/).map((t: string) => t.trim()).filter(Boolean),
      notify_on_status_change: form.notify_on_status_change,
      status_sms_template: form.status_sms_template.trim() || null,
    };
    const url = editing ? `/api/tasks/${editing.id}?space=${spaceKey}` : `/api/tasks?space=${spaceKey}`;
    const res = await api(url, { method: editing ? 'PATCH' : 'POST', body: JSON.stringify(body) });
    setSaving(false);
    if (res.status === 200 || res.status === 201) { setModalOpen(false); load(); }
    else if ((res.data as any)?.fields) setFieldErrors((res.data as any)?.fields);
    else setError((res.data as any)?.error || 'ذخیره ناموفق بود.');
  };

  const remove = async (id: number) => {
    if (!confirm('حذف شود؟')) return;
    const res = await api(`/api/tasks/${id}?space=${spaceKey}`, { method: 'DELETE' });
    if (res.status === 200) load();
    else setError((res.data as any)?.error || 'حذف ناموفق بود.');
  };

  const toggleDone = async (t: any) => {
    const newStatus = t.status === 'done' ? 'todo' : 'done';
    await api(`/api/tasks/${t.id}?space=${spaceKey}`, { method: 'PATCH', body: JSON.stringify({ status: newStatus }) });
    load();
  };

  const statusLabel = (s: string) => STATUSES.find((x) => x.v === s)?.l || s;

  return (
    <section className="view">
      <div className="view-head">
        <div><h1>کارها</h1><p className="view-sub">{tasks.length} کار</p></div>
        <button type="button" className="btn btn-primary btn-small" onClick={openNew}>+ کار جدید</button>
      </div>

      <div className="search-box">
        <span className="search-icon" aria-hidden="true" />
        <input value={q} onChange={(e) => setQ(e.target.value)} type="search" placeholder="جست‌وجوی کار: عنوان، مسئول، پروژه یا برچسب" />
      </div>

      <div className="filter-chips" role="group">
        {[
          { v: 'open', l: 'باز' },
          { v: 'all', l: 'همه' },
          { v: 'done', l: 'انجام‌شده' },
          { v: 'todo', l: 'برای انجام' },
          { v: 'in_progress', l: 'در حال انجام' },
          { v: 'waiting', l: 'در انتظار' },
        ].map((f) => (
          <button key={f.v} type="button" className={`chip ${statusFilter === f.v ? 'is-active' : ''}`} onClick={() => setStatusFilter(f.v)}>{f.l}</button>
        ))}
      </div>

      <div className="filter-selects">
        <select value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} aria-label="فیلتر پروژه">
          <option value="">همه پروژه‌ها</option>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} aria-label="فیلتر دسته‌بندی">
          <option value="">همه دسته‌بندی‌ها</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select value={tagFilter} onChange={(e) => setTagFilter(e.target.value)} aria-label="فیلتر برچسب">
          <option value="">همه برچسب‌ها</option>
          {allTags.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>

      {error && <p className="form-error">{error}</p>}
      <div className="card-list" aria-live="polite">
        {tasks.length === 0 && !error && (
          <div className="empty">
            <div className="empty-icon" aria-hidden="true"><Icon name="tasks" /></div>
            <h3>کاری ثبت نشده است</h3>
            <p>با دکمه + کار جدید اضافه کنید.</p>
          </div>
        )}
        {tasks.map((t) => {
          const isCancelled = t.status === 'cancelled';
          const isDone = t.status === 'done' || t.completed;
          const dueClass = '';
          return (
            <div key={t.id} className={`task-card ${isDone ? 'is-done' : ''} ${isCancelled ? 'is-cancelled' : ''}`}>
              <button type="button" className="task-check" onClick={() => toggleDone(t)} aria-pressed={isDone ? 'true' : 'false'} aria-label="تغییر وضعیت" disabled={isCancelled}>
                <Icon name="check" />
              </button>
              <div className="task-main">
                <button type="button" className="task-title-btn" onClick={() => openEdit(t)}>{t.title}</button>
                <div className="task-meta">
                  <span className={`status-badge status-${t.status}`}>{statusLabel(t.status)}</span>
                  {t.due_date && <span className="meta-chip">{t.due_date}</span>}
                  {t.project_name && <span className="meta-chip">{t.project_name}</span>}
                  {t.category_name && <span className="meta-chip">{t.category_name}</span>}
                  {t.assignee && <span className="meta-chip">{t.assignee}</span>}
                  {t.contact_name && <span className="meta-chip">{t.contact_name}</span>}
                  {t.tags?.map((tg: string) => <span key={tg} className="tag">{tg}</span>)}
                </div>
              </div>
              <button type="button" className="task-edit-btn" onClick={() => openEdit(t)} aria-label="ویرایش کار">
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
              <h2>{editing ? 'ویرایش کار' : 'کار جدید'}</h2>
              <button type="button" className="icon-btn" onClick={() => setModalOpen(false)} aria-label="بستن"><Icon name="x" /></button>
            </div>
            <form onSubmit={save} noValidate>
              <div className="field">
                <label>عنوان کار *</label>
                <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={160} />
                {fieldErrors.title && <p className="field-error">{fieldErrors.title}</p>}
              </div>
              <div className="field">
                <label>تاریخ سررسید</label>
                <button type="button" className="date-trigger" onClick={() => setDatePickerOpen(true)}>
                  <span className="date-trigger-icon" aria-hidden="true"><Icon name="calendar" /></span>
                  <span>{form.due_date || 'بدون تاریخ'}</span>
                  <span className="chev" aria-hidden="true"><Icon name="chevronDown" /></span>
                </button>
                {fieldErrors.due_date && <p className="field-error">{fieldErrors.due_date}</p>}
              </div>
              <div className="field">
                <label>وضعیت</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  {STATUSES.map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}
                </select>
                {fieldErrors.status && <p className="field-error">{fieldErrors.status}</p>}
              </div>
              <div className="field">
                <label>پروژه</label>
                <select value={form.project_id} onChange={(e) => setForm({ ...form, project_id: e.target.value })}>
                  <option value="">بدون پروژه</option>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                {fieldErrors.project_id && <p className="field-error">{fieldErrors.project_id}</p>}
              </div>
              <div className="field">
                <label>دسته‌بندی کار</label>
                <select value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })}>
                  <option value="">بدون دسته‌بندی</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                {fieldErrors.category_id && <p className="field-error">{fieldErrors.category_id}</p>}
              </div>
              <div className="field">
                <label>مخاطب مرتبط</label>
                <select value={form.contact_id} onChange={(e) => setForm({ ...form, contact_id: e.target.value })}>
                  <option value="">بدون مخاطب</option>
                  {contacts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                {fieldErrors.contact_id && <p className="field-error">{fieldErrors.contact_id}</p>}
              </div>
              <div className="field">
                <label>مسئول انجام</label>
                <input value={form.assignee} onChange={(e) => setForm({ ...form, assignee: e.target.value })} maxLength={80} />
                {fieldErrors.assignee && <p className="field-error">{fieldErrors.assignee}</p>}
              </div>
              <div className="field">
                <label>برچسب‌ها</label>
                <input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="فوری، فروش، پیگیری" />
                <p className="helper">برچسب‌ها را با ویرگول جدا کنید.</p>
                {fieldErrors.tags && <p className="field-error">{fieldErrors.tags}</p>}
              </div>
              <div className="field">
                <label className="check-field">
                  <input type="checkbox" checked={form.notify_on_status_change} onChange={(e) => setForm({ ...form, notify_on_status_change: e.target.checked })} />
                  ارسال پیامک هنگام تغییر وضعیت
                </label>
                <p className="helper">اگر مخاطب شماره داشته باشد، با تغییر وضعیت یک پیامک زمان‌بندی می‌شود.</p>
              </div>
              <div className="field">
                <label>متن پیامک وضعیت</label>
                <textarea value={form.status_sms_template} onChange={(e) => setForm({ ...form, status_sms_template: e.target.value })} rows={3} maxLength={1000} placeholder="خالی بگذارید تا متن پیش‌فرض استفاده شود" />
                <p className="helper">متغیرها: {'{name}'} نام مخاطب، {'{task}'} عنوان کار، {'{project}'} نام پروژه، {'{status}'} وضعیت جدید</p>
              </div>
              {fieldErrors && Object.keys(fieldErrors).length > 0 && <div className="form-error">لطفاً خطاهای فرم را برطرف کنید.</div>}
              <div className="sheet-actions">
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? '...' : 'ذخیره کار'}</button>
                <button type="button" className="btn btn-ghost" onClick={() => setModalOpen(false)}>انصراف</button>
              </div>
              {editing && (
                <button type="button" className="btn btn-danger-text" onClick={async () => { await remove(editing.id); setModalOpen(false); }}>حذف کار</button>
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
