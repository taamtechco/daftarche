'use client';

const ICONS: Record<string, string> = {
  user: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c.6-3.6 3.2-5.6 7-5.6s6.4 2 7 5.6"/>',
  users: '<path d="M15.5 19.5v-1.4a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1.4"/><circle cx="9.3" cy="7.8" r="3.2"/><path d="M17 11.2a3 3 0 1 0-1.7-5.5"/><path d="M21 19.5v-1.3a3.8 3.8 0 0 0-2.8-3.6"/>',
  tasks: '<rect x="4" y="4" width="16" height="16" rx="4.2"/><path d="m8.4 12.1 2.5 2.5 4.8-5.2"/>',
  settings: '<path d="M4 7h9M18.5 7H20M4 17h1.5M11 17h9"/><circle cx="15.8" cy="7" r="2.4"/><circle cx="8.2" cy="17" r="2.4"/>',
  folder: '<path d="M3.5 7.5A2.5 2.5 0 0 1 6 5h3.2l1.8 2h7a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 18 19H6a2.5 2.5 0 0 1-2.5-2.5Z"/>',
  alarm: '<circle cx="12" cy="13" r="7.2"/><path d="M12 9.5V13l2.4 1.6M5 4 2.8 6M19 4l2.2 2"/>',
  sms: '<path d="M4 5.5h16v11H9l-4.5 3.5v-3.5H4Z"/><path d="M8 9.5h8M8 12.5h5"/>',
  label: '<path d="M3.5 12V5.6A2.1 2.1 0 0 1 5.6 3.5H12L20.5 12 12 20.5Z"/><circle cx="8" cy="8" r="1.3"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  chevronLeft: '<path d="m14.5 6-6 6 6 6"/>',
  chevronRight: '<path d="m9.5 6 6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
  phone: '<path d="M6.6 4h2.7l1.3 4.2-2 1.3a12 12 0 0 0 5.9 5.9l1.3-2L20 14.7v2.7a2 2 0 0 1-2.2 2A15.5 15.5 0 0 1 4.6 6.2 2 2 0 0 1 6.6 4Z"/>',
  edit: '<path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>',
  trash: '<path d="M4 7h16M9 7V4.5h6V7M7 7l1 13h8l1-13M10 11v5M14 11v5"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15" rx="3.6"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
  copy: '<rect x="8" y="8" width="11" height="11" rx="2.6"/><path d="M16 8V6.6A2.6 2.6 0 0 0 13.4 4h-7A2.4 2.4 0 0 0 4 6.4v7A2.6 2.6 0 0 0 6.6 16H8"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>',
  eyeOff: '<path d="m4 4 16 16M10.5 6c.5-.1 1-.2 1.5-.2 6 0 9.5 6.2 9.5 6.2a17 17 0 0 1-2.7 3.5M6.2 7.7A16.8 16.8 0 0 0 2.5 12S6 18.2 12 18.2c1 0 2-.2 2.9-.5M9.8 9.8a3 3 0 0 0 4.4 4.4"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.3v.2"/>',
  flag: '<path d="M6 21V4m0 0h11l-2.2 4L17 12H6"/>',
  logout: '<path d="M10 4.5H6.8A2.3 2.3 0 0 0 4.5 6.8v10.4a2.3 2.3 0 0 0 2.3 2.3H10"/><path d="M9.5 12H21m-4.3-4.2L21 12l-4.3 4.2"/>',
};

export default function Icon({ name, className }: { name: string; className?: string }) {
  return (
    <svg className={`ic ${className || ''}`.trim()} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.85} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: ICONS[name] || '' }} />
  );
}
