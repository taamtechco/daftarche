import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'دفترچه',
  description: 'مخاطب‌ها، کارها، تیم‌ها',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <head>
        <link rel="stylesheet" href="/styles.css" />
      </head>
      <body>{children}</body>
    </html>
  );
}