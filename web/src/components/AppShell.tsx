import Header from './Header';
import TabBar from './TabBar';
import ContactsList from './ContactsList';

export default function AppShell() {
  return (
    <div className="app-shell">
      <Header />
      <TabBar />
      <main className="app-main">
        <ContactsList />
      </main>
    </div>
  );
}