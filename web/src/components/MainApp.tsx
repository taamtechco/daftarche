'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import ContactsScreen from './ContactsScreen';
import TasksScreen from './TasksScreen';
import NotesScreen from './NotesScreen';
import ProjectsScreen from './ProjectsScreen';
import CategoriesScreen from './CategoriesScreen';
import RemindersScreen from './RemindersScreen';
import SmsScreen from './SmsScreen';
import SettingsScreen from './SettingsScreen';
import Icon from './Icon';

type Space = { key: string; type: string; id?: number; name: string; role?: string };

const TABS = [
  { key: 'contacts', label: 'مخاطبان', icon: 'users' },
  { key: 'tasks', label: 'کارها', icon: 'tasks' },
  { key: 'projects', label: 'پروژه‌ها', icon: 'folder' },
  { key: 'reminders', label: 'یادآورها', icon: 'alarm' },
  { key: 'sms', label: 'پیامک', icon: 'sms' },
  { key: 'notes', label: 'یادداشت‌ها', icon: 'label' },
  { key: 'categories', label: 'دسته‌ها', icon: 'label' },
  { key: 'settings', label: 'بیشتر', icon: 'settings' },
];

export default function MainApp({ user, onLogout }: { user: { id: number; name: string; email: string }; onLogout: () => void }) {
  const [spaces, setSpaces] = useState<Space[]>([{ key: 'personal', type: 'personal', name: 'فضای شخصی' }]);
  const [pending, setPending] = useState<any[]>([]);
  const [activeSpace, setActiveSpace] = useState<string>('personal');
  const [tab, setTab] = useState(0);
  const [spaceModalOpen, setSpaceModalOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [teamCreateOpen, setTeamCreateOpen] = useState(false);
  const [teamManageId, setTeamManageId] = useState<number | null>(null);

  const loadBootstrap = async () => {
    const res = await api('/api/bootstrap');
    if (res.status === 200) {
      const d: any = res.data;
      setSpaces(d.spaces || [{ key: 'personal', type: 'personal', name: 'فضای شخصی' }]);
      setPending(d.pending_invites || []);
      if (d.user) {}
    }
  };

  useEffect(() => { loadBootstrap(); }, []);

  const spaceObj = spaces.find((s) => s.key === activeSpace) || spaces[0];
  const spaceType = spaceObj?.type || 'personal';
  const spaceName = spaceObj?.name || (activeSpace === 'personal' ? 'فضای شخصی' : 'تیم');

  const acceptInvite = async (token: string) => {
    const res = await api(`/api/invites/${token}/accept`, { method: 'POST' });
    if (res.status === 200) { setNotice('به تیم پیوستید.'); loadBootstrap(); }
    else setNotice((res.data as any)?.error || 'پذیرش ناموفق بود.');
  };

  const createTeam = async (name: string) => {
    const res = await api('/api/teams', { method: 'POST', body: JSON.stringify({ name }) });
    if (res.status === 201) { setTeamCreateOpen(false); loadBootstrap(); setActiveSpace((res.data as any)?.space_key || (res.data as any)?.team?.space_key || activeSpace); }
    else setNotice((res.data as any)?.error || 'ساخت تیم ناموفق بود.');
    return res;
  };

  const screens = [
    <ContactsScreen key="c" spaceKey={activeSpace} />,
    <TasksScreen key="t" spaceKey={activeSpace} />,
    <ProjectsScreen key="p" spaceKey={activeSpace} />,
    <RemindersScreen key="r" spaceKey={activeSpace} />,
    <SmsScreen key="s" spaceKey={activeSpace} />,
    <NotesScreen key="n" spaceKey={activeSpace} />,
    <CategoriesScreen key="cat" spaceKey={activeSpace} />,
    <SettingsScreen key="set" user={user} spaces={spaces} onLogout={onLogout} onManageTeam={(id: number) => setTeamManageId(id)} onCreateTeam={() => setTeamCreateOpen(true)} reload={loadBootstrap} />,
  ];

  return (
    <div className="app" data-space-type={spaceType}>
      <div className="top-shell">
        <header className="app-header">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24"><rect x="4.5" y="2.8" width="15" height="18.4" rx="4.2" fill="#fff"/><circle cx="12" cy="9.6" r="2.35" fill="#167a63"/><path d="M8.1 16.5c.45-2.15 1.85-3.3 3.9-3.3s3.45 1.15 3.9 3.3" fill="#167a63"/></svg>
            </span>
            <span className="brand-text"><strong>دفترچه</strong><span>مخاطبان و کارها</span></span>
          </div>
          <button type="button" className="avatar-btn" onClick={() => setTab(7)} aria-label="رفتن به تنظیمات">
            <span className="avatar">{(user.name || user.email || '?').trim().charAt(0)}</span>
          </button>
        </header>

        <button type="button" className="space-bar" data-type={spaceType} onClick={() => setSpaceModalOpen(true)}>
          <span className="space-bar-icon" aria-hidden="true"><Icon name={spaceType === 'personal' ? 'user' : 'users'} /></span>
          <span className="space-bar-text">
            <span className="space-bar-label">فضای فعال</span>
            <strong className="space-bar-name">{spaceName}</strong>
          </span>
          <span className="space-bar-meta">{spaceType === 'personal' ? 'فقط خودتان' : 'تیم'}</span>
          <span className="space-bar-chevron" aria-hidden="true"><Icon name="chevronDown" /></span>
        </button>
      </div>

      {notice && (
        <div className="notice" role="status">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)}>×</button>
        </div>
      )}

      <main className="content">{screens[tab]}</main>

      <nav className="bottom-nav" aria-label="بخش‌های برنامه">
        {TABS.map((t, i) => (
          <button key={t.key} type="button" className={i === tab ? 'nav-btn is-active' : 'nav-btn'} onClick={() => setTab(i)} aria-current={i === tab ? 'page' : undefined}>
            <span aria-hidden="true"><Icon name={t.icon} /></span>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      {/* Space modal */}
      {spaceModalOpen && (
        <div className="modal-backdrop" onClick={() => setSpaceModalOpen(false)}>
          <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" aria-hidden="true" />
            <div className="sheet-head">
              <h2>انتخاب فضا</h2>
              <button type="button" className="icon-btn" onClick={() => setSpaceModalOpen(false)} aria-label="بستن"><Icon name="x" /></button>
            </div>
            <p className="sheet-desc">هر فضا مخاطبان و کارهای جداگانه دارد.</p>
            <div className="space-list">
              {spaces.map((s) => (
                <button key={s.key} type="button" className={`space-option ${s.key === activeSpace ? 'is-active' : ''}`} data-type={s.type} onClick={() => { setActiveSpace(s.key); setSpaceModalOpen(false); }}>
                  <span className="space-option-icon" aria-hidden="true"><Icon name={s.type === 'personal' ? 'user' : 'users'} /></span>
                  <span className="space-option-text">
                    <strong className="space-option-name">{s.name}</strong>
                    <span className="space-option-meta">{s.type === 'personal' ? 'فقط خودتان' : s.role || 'عضو'}</span>
                  </span>
                  {s.key === activeSpace && <span className="space-option-check" aria-hidden="true"><Icon name="check" /></span>}
                </button>
              ))}
            </div>
            {pending.length > 0 && (
              <div className="pending-invites">
                <h3>دعوت‌های در انتظار</h3>
                {pending.map((inv: any) => (
                  <div key={inv.token} className="invite-row">
                    <span>{inv.team_name} — دعوت توسط {inv.invited_by_name}</span>
                    <button type="button" className="btn btn-primary btn-small" onClick={() => acceptInvite(inv.token)}>پذیرش</button>
                  </div>
                ))}
              </div>
            )}
            <button type="button" className="btn btn-soft btn-block" onClick={() => { setSpaceModalOpen(false); setTeamCreateOpen(true); }}>+ ساخت تیم جدید</button>
          </div>
        </div>
      )}

      {teamCreateOpen && (
        <TeamCreateModal onClose={() => setTeamCreateOpen(false)} onCreate={createTeam} />
      )}

      {teamManageId !== null && (
        <TeamManageModal teamId={teamManageId} onClose={() => setTeamManageId(null)} onChanged={loadBootstrap} />
      )}
    </div>
  );
}

function TeamCreateModal({ onClose, onCreate }: { onClose: () => void; onCreate: (name: string) => Promise<any> }) {
  const [name, setName] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="sheet sheet-small" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" aria-hidden="true" />
        <div className="sheet-head">
          <h2>ساخت تیم جدید</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="بستن"><Icon name="x" /></button>
        </div>
        <p className="sheet-desc">اعضای تیم، مخاطبان و کارهای این فضا را می‌بینند.</p>
        <div className="field">
          <label>نام تیم</label>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="مثلاً خانواده" />
        </div>
        {err && <div className="form-error">{err}</div>}
        <div className="sheet-actions">
          <button type="button" className="btn btn-primary" disabled={loading} onClick={async () => {
            if (!name.trim()) { setErr('نام تیم الزامی است.'); return; }
            setLoading(true);
            const res = await onCreate(name.trim());
            setLoading(false);
            if (res?.status && res.status !== 201) setErr((res.data as any)?.error || 'ناموفق بود.');
          }}>ساخت تیم</button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>انصراف</button>
        </div>
      </div>
    </div>
  );
}

function TeamManageModal({ teamId, onClose, onChanged }: { teamId: number; onClose: () => void; onChanged: () => void }) {
  const [data, setData] = useState<any>(null);
  const [email, setEmail] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    const res = await api(`/api/teams/${teamId}`);
    if (res.status === 200) setData(res.data);
  };
  useEffect(() => { load(); }, [teamId]);

  const invite = async () => {
    if (!email.trim()) return;
    setLoading(true);
    const res = await api(`/api/teams/${teamId}/invites`, { method: 'POST', body: JSON.stringify({ email: email.trim() }) });
    setLoading(false);
    if (res.status === 201) { setEmail(''); load(); onChanged(); setErr(null); }
    else setErr((res.data as any)?.error || 'دعوت ناموفق بود.');
  };

  const revoke = async (inviteId: number) => {
    await api(`/api/teams/${teamId}/invites/${inviteId}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="sheet sheet-tall" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" aria-hidden="true" />
        <div className="sheet-head">
          <h2>مدیریت تیم</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="بستن"><Icon name="x" /></button>
        </div>
        <div className="team-manage-body">
          {data ? (
            <>
              <h3>{data.team?.name}</h3>
              <p className="helper">اعضا</p>
              <ul className="member-list">
                {(data.members || []).map((m: any) => <li key={m.user_id}>{m.name} — {m.email} {m.role === 'owner' ? '(مالک)' : ''}</li>)}
              </ul>
              <p className="helper">دعوت دوست</p>
              <div className="inline-form">
                <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ایمیل دوست" />
                <button type="button" className="btn btn-primary" disabled={loading} onClick={invite}>دعوت</button>
              </div>
              {err && <div className="form-error">{err}</div>}
              {(data.invites || []).length > 0 && (
                <>
                  <p className="helper">دعوت‌های در انتظار</p>
                  <ul className="invite-list">
                    {(data.invites || []).map((inv: any) => (
                      <li key={inv.id}>
                        {inv.email} — {inv.invite_url ? <a href={inv.invite_url} target="_blank" rel="noreferrer">لینک</a> : ''}
                        <button type="button" className="btn btn-ghost btn-small" onClick={() => revoke(inv.id)}>لغو</button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          ) : <p>در حال بارگذاری…</p>}
        </div>
      </div>
    </div>
  );
}
