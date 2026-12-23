import { Outlet, useLocation } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import ChristmasMessage from '../components/common/ChristmasMessage';

export default function DashboardLayout() {
  const { pathname } = useLocation();
  const greeting = pathname === '/dashboard' ? 'student' : pathname === '/admin' ? 'admin' : null;

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      <main className="flex-1 w-full max-w-full overflow-x-hidden">
        <div className="container mx-auto px-3 sm:px-4 py-5 sm:py-8">
          {greeting && <ChristmasMessage variant={greeting} />}
          <Outlet />
        </div>
      </main>
    </div>
  );
}
