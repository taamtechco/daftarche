'use client';

import { useState } from 'react';
import { toJalaali, fromJalaali, jalaliMonthLength, toIsoDate, formatJalali, parseIsoDate, JA_MONTHS } from '../lib/jalali';
import { fa } from '../lib/jalali';
import Icon from './Icon';

export default function DatePicker({ value, onChange, withTime, onClose }: { value: string; onChange: (iso: string) => void; withTime?: boolean; onClose: () => void }) {
  const initial = value ? parseIsoDate(value.slice(0, 10)) : new Date();
  const j = toJalaali(initial);
  const [jy, setJy] = useState(j.jy);
  const [jm, setJm] = useState(j.jm);
  const [selected, setSelected] = useState<string>(value ? value.slice(0, 10) : '');
  const [hour, setHour] = useState(value && value.length > 10 ? value.slice(11, 13) : '09');
  const [minute, setMinute] = useState(value && value.length > 10 ? value.slice(14, 16) : '00');

  const len = jalaliMonthLength(jy, jm);
  const firstJd = 1;
  // day-of-week of first day
  const firstDate = fromJalaali(jy, jm, 1);
  const startCol = (firstDate.getDay() + 1) % 7; // 0=Sat

  const days: (number | null)[] = [];
  for (let i = 0; i < startCol; i++) days.push(null);
  for (let d = 1; d <= len; d++) days.push(d);
  while (days.length % 7 !== 0) days.push(null);

  const prevMonth = () => { if (jm === 1) { setJm(12); setJy(jy - 1); } else setJm(jm - 1); };
  const nextMonth = () => { if (jm === 12) { setJm(1); setJy(jy + 1); } else setJm(jm + 1); };

  const pickDay = (d: number) => {
    const iso = toIsoDate(fromJalaali(jy, jm, d));
    setSelected(iso);
  };

  const confirm = () => {
    if (!selected) { onChange(''); onClose(); return; }
    if (withTime) onChange(`${selected}T${hour}:${minute}:00`);
    else onChange(selected);
    onClose();
  };

  return (
    <div className="date-picker is-static">
      <div className="cal-head">
        <button type="button" className="icon-btn" onClick={prevMonth} aria-label="ماه قبل"><Icon name="chevronRight" /></button>
        <strong aria-live="polite">{JA_MONTHS[jm - 1]} {fa(jy)}</strong>
        <button type="button" className="icon-btn" onClick={nextMonth} aria-label="ماه بعد"><Icon name="chevronLeft" /></button>
      </div>
      <div className="cal-weekdays" aria-hidden="true">
        <span>ش</span><span>ی</span><span>د</span><span>س</span><span>چ</span><span>پ</span><span>ج</span>
      </div>
      <div className="cal-grid">
        {days.map((d, i) => {
          if (d === null) return <span key={i} className="cal-day empty" />;
          const iso = toIsoDate(fromJalaali(jy, jm, d));
          const isSel = iso === selected;
          const isToday = iso === toIsoDate(new Date());
          return (
            <button key={i} type="button" className={`cal-day${isSel ? ' is-selected' : ''}${isToday ? ' is-today' : ''}`} onClick={() => pickDay(d)}>
              {fa(d)}
            </button>
          );
        })}
      </div>
      {withTime && (
        <div className="picker-time-row">
          <label>ساعت <select value={hour} onChange={(e) => setHour(e.target.value)}>{Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')).map((h) => <option key={h} value={h}>{fa(h)}</option>)}</select></label>
          <label>دقیقه <select value={minute} onChange={(e) => setMinute(e.target.value)}>{['00','15','30','45'].map((m) => <option key={m} value={m}>{fa(m)}</option>)}</select></label>
        </div>
      )}
      <div className="sheet-actions">
        <button type="button" className="btn btn-primary" onClick={confirm}>تأیید</button>
        <button type="button" className="btn btn-ghost" onClick={() => { onChange(''); onClose(); }}>بدون تاریخ</button>
        <button type="button" className="btn btn-ghost" onClick={onClose}>انصراف</button>
      </div>
    </div>
  );
}
