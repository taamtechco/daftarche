'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import DatePicker from './DatePicker';
import { formatJalali } from '../lib/jalali';
import Icon from './Icon';

export default function RemindersScreen({ spaceKey }: { spaceKey: string }) {
  const [reminders, setReminders] = useState<any[]>([]);
  const [filter, setFilter] = useState('open');
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [form, setForm] = useState({ title: '', note: '', remind_at: '', only_me: false });
  const [fieldErrors, setFieldErrors] = useState<any>({});
  const [saving, setSaving] = useState(false);
  const isTeam = spaceKey.startsWith('team:');

  const load = async () => {
    const res = await api(`/api/reminders?space=${spaceKey}&status=${filter}`);
    if (res.status === 200) { setReminders((res.data as any)?.reminders || []); setError(null); }
    else setError('بارگذاری یادآورها ناموفق بود.');
  };
  useEffect(() => { load(); }, [spaceKey, filter]);

  const openNew = () => { setEditing(null); setForm({ title: '', note: '', remind_at: '', only_me: false }); setFieldErrors({}); setModalOpen(true); };
  const openEdit = (r: any) => { setEditing(r); setForm({ title: r.title, note: r.note || '', remind_at: r.remind_at ? r.remind_at.slice(0, 16) : '', only_me: !!r.only_me }); setFieldErrors({}); setModalOpen(true); };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFieldErrors({});
    const body: any = { title: form.title.trim(), note: form.note, remind_at: form.remind_at, only_me: form.only_me };
    const url = editing ? `/api/reminders/${editing.id}?space=${spaceKey}` : `/api/reminders?space=${spaceKey}`;
    const res = await api(url, { method: editing ? 'PATCH' : 'POST', body: JSON.stringify(body) });
    setSaving(false);
    if (res.status === 200 || res.status === 201) { setModalOpen(false); load(); }
    else if ((res.data as any)?.fields) setFieldErrors((res.data as any)?.fields);
    else setError((res.data as any)?.error || 'ذخیره ناموفق بود.');
  };
  const remove = async (id: number) => {
    if (!confirm('حذف شود؟')) return;
    const res = await api(`/api/reminders/${id}?space=${spaceKey}`, { method: 'DELETE' });
    if (res.status === 200) load();
    else setError((res.data as any)?.error || 'حذف ناموفق بود.');
  };
  const toggleDone = async (r: any) => {
    await api(`/api/reminders/${r.id}?space=${spaceKey}`, { method: 'PATCH', body: JSON.stringify({ done: !r.done }) });
    load();
  };

  return (
    <section className="view">
      <div className="view-head">
        <div><h1>یادآورها</h1><p className="view-sub">{reminders.length} یادآور</p></div>
        <button type="button" className="btn btn-primary btn-small" onClick={openNew}>+ یادآور جدید</button>
      </div>
      <div className="filter-chips">
        {[
          { v: 'open', l: 'پیش‌رو' },
          { v: 'all', l: 'همه' },
          { v: 'done', l: 'انجام‌شده' },
        ].map((f) => (
          <button key={f.v} type="button" className={`chip ${filter === f.v ? 'is-active' : ''}`} onClick={() => setFilter(f.v)}>{f.l}</button>
        ))}
      </div>
      {error && <p className="form-error">{error}</p>}
      <div className="card-list" aria-live="polite">
        {reminders.length === 0 && !error && (
          <div className="empty">
            <div className="empty-icon" aria-hidden="true"><Icon name="alarm" /></div>
            <h3>یادآوری ثبت نشده است</h3>
            <p>با دکمه + یادآور جدید اضافه کنید.</p>
          </div>
        )}
        {reminders.map((r) => {
          const overdue = !r.done && r.remind_at && new Date(r.remind_at).getTime() < Date.now();
          return (
            <div key={r.id} className={`item-card ${r.done ? 'is-done' : ''} ${overdue ? 'is-overdue' : ''}`}>
              <button type="button" className={`toggle-dot ${overdue ? 'is-overdue' : ''}`} onClick={() => toggleDone(r)} aria-pressed={r.done ? 'true' : 'false'} aria-label="تغییر وضعیت">
                <Icon name={r.done ? 'check' : 'alarm'} />
              </button>
              <div className="item-main">
                <button type="button" className="item-title" onClick={() => openEdit(r)}>{r.title}</button>
                {r.note && <p className="item-desc">{r.note}</p>}
                <div className="task-meta">
                  <span className="meta-chip" style={overdue ? { background: 'var(--danger-soft)', color: 'var(--danger)' } : undefined}>
                    <Icon name="alarm" />{r.remind_at ? formatJalali(r.remind_at.slice(0, 10)) + ' ' + r.remind_at.slice(11, 16) : ''}
                  </span>
                  {overdue && <span className="status-badge status-failed">گذشته</span>}
                  {r.only_me && <span className="status-badge">فقط خودم</span>}
                </div>
              </div>
              <button type="button" className="task-edit-btn" onClick={() => remove(r.id)} aria-label="حذف یادآور">
                <Icon name="trash" />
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
              <h2>{editing ? 'ویرایش یادآور' : 'یادآور جدید'}</h2>
              <button type="button" className="icon-btn" onClick={() => setModalOpen(false)} aria-label="بستن"><Icon name="x" /></button>
            </div>
            <form onSubmit={save} noValidate>
              <div className="field">
                <label>عنوان یادآور *</label>
                <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={160} />
                {fieldErrors.title && <p className="field-error">{fieldErrors.title}</p>}
              </div>
              <div className="field">
                <label>توضیح</label>
                <textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} rows={2} maxLength={1000} />
              </div>
              <div className="field">
                <label>زمان یادآور</label>
                <button type="button" className="date-trigger" onClick={() => setDatePickerOpen(true)}>
                  <span className="date-trigger-icon" aria-hidden="true"><Icon name="calendar" /></span>
                  <span>{form.remind_at || 'انتخاب زمان'}</span>
                  <span className="chev" aria-hidden="true"><Icon name="chevronDown" /></span>
                </button>
                {fieldErrors.remind_at && <p className="field-error">{fieldErrors.remind_at}</p>}
              </div>
              {isTeam && (
                <div className="field">
                  <label className="check-field">
                    <input type="checkbox" checked={form.only_me} onChange={(e) => setForm({ ...form, only_me: e.target.checked })} />
                    فقط خودم ببینم
                  </label>
                  <p className="helper">اگر تیک نزنید، همه اعضای تیم این یادآور را می‌بینند.</p>
                </div>
              )}
              {fieldErrors && Object.keys(fieldErrors).length > 0 && <div className="form-error">لطفاً خطاهای فرم را برطرف کنید.</div>}
              <div className="sheet-actions">
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? '...' : 'ذخیره یادآور'}</button>
                <button type="button" className="btn btn-ghost" onClick={() => setModalOpen(false)}>انصراف</button>
              </div>
              {editing && (
                <button type="button" className="btn btn-danger-text" onClick={async () => { await remove(editing.id); setModalOpen(false); }}>حذف یادآور</button>
              )}
            </form>
            {datePickerOpen && (
              <div className="modal-backdrop" onClick={() => setDatePickerOpen(false)}>
                <div className="sheet sheet-small" onClick={(e) => e.stopPropagation()}>
                  <DatePicker value={form.remind_at} onChange={(v) => setForm({ ...form, remind_at: v })} withTime onClose={() => setDatePickerOpen(false)} />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
