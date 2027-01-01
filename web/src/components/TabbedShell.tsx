'use client';

import { useState } from 'react';
import ContactsScreen from './ContactsScreen';
import TasksScreen from './TasksScreen';

const TABS = ['مخاطب‌ها', 'کارها'];

export default function TabbedShell({ onLogout }: { onLogout: () => void }) {
  const [active, setActive] = useState(0);
  return (
    <main className="shell">
      <header className="header">
        <h1>دفترچه</h1>
        <button onClick={onLogout}>خروج</button>
      </header>
      <nav className="tab-bar" aria-label="بخش‌ها">
        {TABS.map((label, index) => (
          <button key={label} type="button" className={index === active ? 'tab active' : 'tab'} onClick={() => setActive(index)}>
            {label}
          </button>
        ))}
      </nav>
      {active === 0 ? <ContactsScreen onLogout={onLogout} embedded /> : <TasksScreen />}
    </main>
  );
}