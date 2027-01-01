'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';

const COLORS = ['#167a63','#2563eb','#d97706','#dc2626','#7c3aed','#0891b2','#65a30d','#db2777'];

export default function CategoriesScreen({ spaceKey }: { spaceKey: string }) {
  const [kind, setKind] = useState<'task' | 'project'>('task');
  const [categories, setCategories] = useState<any[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ name: '', color: COLORS[0], kind: 'task' as 'task' | 'project' });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const res = await api(`/api/categories?space=${spaceKey}&kind=${kind}`);
    if (res.status === 200) { setCategories((res.data as any)?.categories || []); setError(null); }
    else setError('بارگذاری ناموفق بود.');
  };
  useEffect(() => { load(); }, [spaceKey, kind]);

  const openNew = () => { setEditing(null); setForm({ name: '', color: COLORS[0], kind }); setModalOpen(true); };
  const openEdit = (c: any) => { setEditing(c); setForm({ name: c.name, color: c.color, kind: c.kind }); setModalOpen(true); };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const body: any = { name: form.name.trim(), color: form.color, kind: form.kind };
    const url = editing ? `/api/categories/${editing.id}?space=${spaceKey}` : `/api/categories?space=${spaceKey}`;
    const res = await api(url, { method: editing ? 'PATCH' : 'POST', body: JSON.stringify(body) });
    setSaving(false);
    if (res.status === 200 || res.status === 201) { setModalOpen(false); load(); }
    else setError((res.data as any)?.error || 'ذخیره ناموفق بود.');
  };
  const remove = async (id: number) => {
    if (!confirm('حذف شود؟')) return;
    const res = await api(`/api/categories/${id}?space=${spaceKey}`, { method: 'DELETE' });
    if (res.status === 200) load();
    else setError((res.data as any)?.error || 'حذف ناموفق بود.');
  };

  return (
    <section className="view">
      <div className="view-head">
        <div><h1>دسته‌بندی‌ها</h1><p className="view-sub">{categories.length} دسته</p></div>
        <button type="button" className="btn btn-primary btn-small" onClick={openNew}>+ دسته‌بندی جدید</button>
      </div>
      <div className="filter-chips">
        <button type="button" className={`chip ${kind === 'task' ? 'is-active' : ''}`} onClick={() => setKind('task')}>دسته‌بندی کارها</button>
        <button type="button" className={`chip ${kind === 'project' ? 'is-active' : ''}`} onClick={() => setKind('project')}>دسته‌بندی پروژه‌ها</button>
      </div>
      {error && <p className="form-error">{error}</p>}
      <div className="card-list">
        {categories.length === 0 && !error && <p className="empty-state">دسته‌بندی‌ای ثبت نشده است.</p>}
        {categories.map((c) => (
          <div key={c.id} className="card cat-row">
            <span className="cat-dot" style={{ background: c.color }} />
            <span>{c.name}</span>
            <div>
              <button type="button" className="icon-btn" onClick={() => openEdit(c)} />
              <button type="button" className="icon-btn danger" onClick={() => remove(c.id)} />
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="sheet sheet-small" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" aria-hidden="true" />
            <div className="sheet-head">
              <h2>{editing ? 'ویرایش دسته‌بندی' : 'دسته‌بندی جدید'}</h2>
              <button type="button" className="icon-btn" onClick={() => setModalOpen(false)} aria-label="بستن" />
            </div>
            <form onSubmit={save} noValidate>
              <div className="field">
                <label>نوع</label>
                <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as any })}>
                  <option value="task">دسته‌بندی کارها</option>
                  <option value="project">دسته‌بندی پروژه‌ها</option>
                </select>
              </div>
              <div className="field">
                <label>نام دسته‌بندی *</label>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={80} />
              </div>
              <div className="field">
                <label>رنگ</label>
                <select value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })}>
                  {COLORS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <span className="cat-dot" style={{ background: form.color, display: 'inline-block', marginLeft: 8 }} />
              </div>
              <div className="sheet-actions">
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? '...' : 'ذخیره دسته‌بندی'}</button>
                <button type="button" className="btn btn-ghost" onClick={() => setModalOpen(false)}>انصراف</button>
              </div>
              {editing && (
                <button type="button" className="btn btn-danger-text" onClick={async () => { await remove(editing.id); setModalOpen(false); }}>حذف دسته‌بندی</button>
              )}
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
