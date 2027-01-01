'use client';

import { useState } from 'react';
import ContactsScreen from './ContactsScreen';
import TasksScreen from './TasksScreen';
import NotesScreen from './NotesScreen';
import ProjectsScreen from './ProjectsScreen';
import CategoriesScreen from './CategoriesScreen';
import RemindersScreen from './RemindersScreen';
import SmsScreen from './SmsScreen';
import TeamsScreen from './TeamsScreen';

const TABS = ['مخاطب‌ها', 'کارها', 'یادداشت‌ها', 'پروژه‌ها', 'دسته‌ها', 'یادآورها', 'پیامک‌ها', 'تیم‌ها'];

export default function TabbedShell({ onLogout }: { onLogout: () => void }) {
  const [active, setActive] = useState(0);
  const screens = [
    <ContactsScreen key="contacts" />,
    <TasksScreen key="tasks" />,
    <NotesScreen key="notes" />,
    <ProjectsScreen key="projects" />,
    <CategoriesScreen key="categories" />,
    <RemindersScreen key="reminders" />,
    <SmsScreen key="sms" />,
    <TeamsScreen key="teams" />,
  ];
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
      {screens[active]}
    </main>
  );
}