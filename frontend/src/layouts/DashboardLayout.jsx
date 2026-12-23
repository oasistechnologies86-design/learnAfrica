import { Outlet, useLocation } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import ChristmasMessage from '../components/common/ChristmasMessage';

export default function DashboardLayout() {
  const { pathname } = useLocation();
  const showGreeting =
    pathname === '/dashboard' ||
    pathname.startsWith('/dashboard/') ||
    pathname === '/instructor' ||
    pathname.startsWith('/instructor/') ||
    pathname === '/admin' ||
    pathname.startsWith('/admin/');

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      <main className="flex-1 w-full max-w-full overflow-x-hidden">
        <div className="container mx-auto px-3 sm:px-4 py-5 sm:py-8">
          {showGreeting && <ChristmasMessage />}
          <Outlet />
        </div>
      </main>
    </div>
  );
}
