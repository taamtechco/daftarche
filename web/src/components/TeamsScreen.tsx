'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';

type Space = { id: number; name: string; kind: string };
type PendingInvite = { token: string; team_name: string };

export default function TeamsScreen() {
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [pending, setPending] = useState<PendingInvite[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [teamId, setTeamId] = useState('');
  const [teamDetail, setTeamDetail] = useState<any>(null);

  const load = () => {
    api('/api/bootstrap').then((res) => {
      if (res.status === 200) {
        setSpaces((res.data as any)?.spaces || []);
        setPending((res.data as any)?.pending_invites || []);
      } else setError('بارگذاری تیم‌ها ناموفق بود.');
    });
  };
  useEffect(load, []);

  const createTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const res = await api('/api/teams', { method: 'POST', body: JSON.stringify({ name }) });
    if (res.status === 201) { setName(''); load(); }
    else setError((res.data as any)?.error || 'ایجاد تیم ناموفق بود.');
  };

  const loadTeam = async () => {
    if (!teamId.trim()) return;
    const res = await api(`/api/teams/${teamId}`);
    if (res.status === 200) setTeamDetail(res.data);
    else setError((res.data as any)?.error || 'بارگذاری تیم ناموفق بود.');
  };

  const acceptInvite = async (token: string) => {
    const res = await api(`/api/invites/${token}/accept`, { method: 'POST', body: JSON.stringify({}) });
    if (res.status === 200) load();
    else setError((res.data as any)?.error || 'پذیرش دعوت ناموفق بود.');
  };

  return (
    <section className="card-list" aria-live="polite">
      {error && <p>{error}</p>}
      <form onSubmit={createTeam} className="inline-form">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="نام تیم" />
        <button type="submit">ایجاد تیم</button>
      </form>
      <h3>فضاها</h3>
      <ul>
        {spaces.map((s) => (
          <li key={s.id}>{s.name} ({s.kind})</li>
        ))}
      </ul>
      <h3>دعوت‌های در انتظار</h3>
      <ul>
        {pending.map((p) => (
          <li key={p.token}>
            {p.team_name}
            <button onClick={() => acceptInvite(p.token)}>پذیرش</button>
          </li>
        ))}
      </ul>
      <div className="inline-form">
        <input value={teamId} onChange={(e) => setTeamId(e.target.value)} placeholder="شناسه تیم" />
        <button onClick={loadTeam}>بارگذاری</button>
      </div>
      {teamDetail && <pre>{JSON.stringify(teamDetail, null, 2)}</pre>}
    </section>
  );
}