'use client';

import { useState } from 'react';

const TABS = ['مخاطب‌ها', 'کارها', 'یادداشت‌ها', 'پروژه‌ها'];

export default function TabBar() {
  const [active, setActive] = useState(0);
  return (
    <nav className="tab-bar" aria-label="بخش‌ها">
      {TABS.map((label, index) => (
        <button
          key={label}
          type="button"
          className={index === active ? 'tab active' : 'tab'}
          onClick={() => setActive(index)}
        >
          {label}
        </button>
      ))}
    </nav>
  );
}