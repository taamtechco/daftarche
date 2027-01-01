'use client';

import { useEffect, useState, useRef } from 'react';
import { api } from '../lib/api';
import Icon from './Icon';

export default function NotesScreen({ spaceKey }: { spaceKey: string }) {
  const [notes, setNotes] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ title: '', content: '', link: '', image: '' });
  const [fieldErrors, setFieldErrors] = useState<any>({});
  const [saving, setSaving] = useState(false);
  const [aiQuestion, setAiQuestion] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    const res = await api(`/api/notes?space=${spaceKey}`);
    if (res.status === 200) { setNotes((res.data as any)?.notes || []); setError(null); }
    else setError('بارگذاری یادداشت‌ها ناموفق بود.');
  };
  useEffect(() => { load(); }, [spaceKey]);

  const openNew = () => { setEditing(null); setForm({ title: '', content: '', link: '', image: '' }); setFieldErrors({}); setAiQuestion(''); setModalOpen(true); };
  const openEdit = (n: any) => { setEditing(n); setForm({ title: n.title || '', content: n.content || '', link: n.link || '', image: n.image || '' }); setFieldErrors({}); setModalOpen(true); };

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => setForm((prev) => ({ ...prev, image: String(r.result || '') }));
    r.readAsDataURL(f);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFieldErrors({});
    const body: any = { title: form.title.trim(), content: form.content, link: form.link.trim(), image: form.image };
    const url = editing ? `/api/notes/${editing.id}?space=${spaceKey}` : `/api/notes?space=${spaceKey}`;
    const res = await api(url, { method: editing ? 'PATCH' : 'POST', body: JSON.stringify(body) });
    setSaving(false);
    if (res.status === 200 || res.status === 201) { setModalOpen(false); load(); }
    else if ((res.data as any)?.fields) setFieldErrors((res.data as any)?.fields);
    else setError((res.data as any)?.error || 'ذخیره ناموفق بود.');
  };
  const remove = async (id: number) => {
    if (!confirm('حذف شود؟')) return;
    const res = await api(`/api/notes/${id}?space=${spaceKey}`, { method: 'DELETE' });
    if (res.status === 204 || res.status === 200) load();
    else setError((res.data as any)?.error || 'حذف ناموفق بود.');
  };

  const addQuestion = async () => {
    if (!editing || !aiQuestion.trim()) return;
    const qa = [...(editing.ai_qa || []), { q: aiQuestion.trim(), a: '', at: new Date().toISOString() }];
    const res = await api(`/api/notes/${editing.id}?space=${spaceKey}`, { method: 'PATCH', body: JSON.stringify({ ai_qa: qa }) });
    if (res.status === 200) { setEditing((res.data as any)?.note || editing); setAiQuestion(''); load(); }
  };

  return (
    <section className="view">
      <div className="view-head">
        <div><h1>یادداشت‌ها</h1><p className="view-sub">{notes.length} یادداشت</p></div>
        <button type="button" className="btn btn-primary btn-small" onClick={openNew}>+ یادداشت جدید</button>
      </div>
      <p className="helper" style={{ margin: '0 0 10px' }}>پس از ثبت سوال در یک یادداشت، در چت Buffy بگویید «تحلیل یادداشت‌ها» تا تحلیل شود و جواب در همان یادداشت ذخیره شود.</p>
      {error && <p className="form-error">{error}</p>}
      <div className="card-list" aria-live="polite">
        {notes.length === 0 && !error && (
          <div className="empty">
            <div className="empty-icon" aria-hidden="true"><Icon name="label" /></div>
            <h3>یادداشتی ثبت نشده است</h3>
            <p>با دکمه + یادداشت جدید اضافه کنید.</p>
          </div>
        )}
        {notes.map((n) => (
          <div key={n.id} className="card note-card">
            {n.title && <h3 className="note-title">{n.title}</h3>}
            {n.content && <p className="note-content">{n.content}</p>}
            {n.link && <a className="note-link" href={n.link} target="_blank" rel="noreferrer">{n.link}</a>}
            {n.image && <img className="note-image" src={n.image} alt="" />}
            {n.ai_qa?.length > 0 && (
              <div className="note-qa">
                {n.ai_qa.map((qa: any, i: number) => (
                  <div key={i} className="qa-item">
                    <div className="qa-q">❓ {qa.q}{qa.pending ? ' (در انتظار تحلیل)' : ''}</div>
                    {qa.a && <div className="qa-a">✅ {qa.a}</div>}
                  </div>
                ))}
              </div>
            )}
            <div className="card-actions">
              <button type="button" className="btn btn-ghost btn-small" onClick={() => openEdit(n)}>ویرایش</button>
              <button type="button" className="btn btn-danger-text btn-small" onClick={() => remove(n.id)}>حذف</button>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="sheet sheet-tall" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" aria-hidden="true" />
            <div className="sheet-head">
              <h2>{editing ? 'ویرایش یادداشت' : 'یادداشت جدید'}</h2>
              <button type="button" className="icon-btn" onClick={() => setModalOpen(false)} aria-label="بستن"><Icon name="x" /></button>
            </div>
            <form onSubmit={save} noValidate>
              <div className="field">
                <label>عنوان</label>
                <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={200} />
              </div>
              <div className="field">
                <label>متن</label>
                <textarea value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} rows={6} maxLength={20000} />
              </div>
              <div className="field">
                <label>لینک</label>
                <input value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} type="url" placeholder="https://..." />
                {fieldErrors.link && <p className="field-error">{fieldErrors.link}</p>}
              </div>
              <div className="field">
                <label>عکس</label>
                <input ref={fileRef} type="file" accept="image/*" onChange={onFile} />
                {form.image && <img src={form.image} alt="" style={{ maxWidth: '100%', marginTop: 8, borderRadius: 8 }} />}
                {form.image && <button type="button" className="btn btn-ghost btn-small" onClick={() => setForm({ ...form, image: '' })}>حذف عکس</button>}
              </div>
              <div className="sheet-actions">
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? '...' : 'ذخیره یادداشت'}</button>
                <button type="button" className="btn btn-ghost" onClick={() => setModalOpen(false)}>انصراف</button>
              </div>
              {editing && (
                <button type="button" className="btn btn-danger-text" onClick={async () => { await remove(editing.id); setModalOpen(false); }}>حذف یادداشت</button>
              )}
            </form>
            {editing && (
              <div className="field" style={{ marginTop: 12 }}>
                <label>هوش مصنوعی</label>
                <div className="ai-box">
                  <input value={aiQuestion} onChange={(e) => setAiQuestion(e.target.value)} placeholder="مثلاً: متنش را استخراج کن / تحلیلش کن / خلاصه کن" />
                  <button type="button" className="btn btn-soft btn-small" onClick={addQuestion}>ثبت سوال</button>
                </div>
                <p className="helper">سوال ثبت می‌شود؛ تحلیل را در چت Buffy درخواست کنید.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
