import { useEffect, useState } from 'react';
import { Outlet, Link, Navigate, useLocation } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import ChristmasMessage from '../components/common/ChristmasMessage';
import Sidebar from '../components/layout/Sidebar';
import { Menu, Clock, XCircle, RefreshCw, CreditCard } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { API_BASE } from '@/lib/api';

/**
 * Instructor layout — wraps every /instructor/* route.
 * - Approved instructors and admins (admin / superadmin) get the full layout with Outlet.
 * - Pending instructors see "Application Pending" screen instead of any instructor work.
 * - Rejected instructors see "Application Rejected" screen.
 * - Approved instructors with no payout method see a "Set up payouts" gate.
 * - This guards ALL instructor pages at the layout level — Dashboard, Create, Edit, Manage,
 *   Analytics, Preview — without each page needing its own check.
 */
export default function InstructorLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const { user, registrationPaymentDue, profileComplete } = useAuth();
  const location = useLocation();
  const [payoutState, setPayoutState] = useState('checking');


  // Admin and superadmin always bypass the pending/rejected gate (they manage instructors)
  const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';
  const status = user?.instructor_status;

  // Pending applicants also need a truthful payout status. Registration saves
  // the payout destination before the review screen, so read the persisted
  // record instead of unconditionally asking every applicant to set it up.
  useEffect(() => {
    if (isAdmin || status !== 'pending') return;
    let active = true;
    const token = sessionStorage.getItem('auth_token');
    fetch(`${API_BASE}/api/users/me/payment-method`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }).then(async response => {
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not verify payout details.');
      if (active) setPayoutState(data.configured ? 'configured' : 'missing');
    }).catch(() => { if (active) setPayoutState('error'); });
    return () => { active = false; };
  }, [isAdmin, status, user?.id]);

  // A pending instructor who still owes the registration fee is sent to
  // checkout instead of the dead-end "Application Pending" screen, so the paid
  // flow is reachable on refresh and deep links too (not just right after signup).
  if (!isAdmin && status === 'pending' && registrationPaymentDue &&
      location.pathname !== '/instructor/registration-payment') {
    return <Navigate to="/instructor/registration-payment" replace />;
  }

  // Approved instructor whose country-aware profile is still incomplete cannot
  // use instructor features — the server enforces this too. Send them to the
  // completion page (which lives outside this layout).
  if (!isAdmin && status === 'approved' && profileComplete === false) {
    return <Navigate to="/instructor/complete-profile" replace />;
  }

  // Pending — block all instructor work, show friendly message
  if (!isAdmin && status === 'pending') {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        <main className="flex-1 flex flex-col items-center justify-center text-center space-y-5 px-4 py-12">
          <div className="h-24 w-24 rounded-full bg-warning/10 flex items-center justify-center">
            <Clock className="h-12 w-12 text-warning" />
          </div>
          <h2 className="text-2xl md:text-3xl font-bold">Application Pending</h2>
          <p className="text-muted-foreground max-w-md text-sm md:text-base leading-relaxed text-justify">
            Your instructor application has been received and is under review. Please allow up to
            <strong className="text-foreground"> 5 working days</strong> for the review process.
            LearnAfrica may contact you using the phone number or email address you submitted if
            we need more information. We may also contact you after the review to communicate our decision.
            Please refresh this page from time to time to check whether your application has been approved.
          </p>
          <div className="w-full max-w-md p-4 rounded-xl border border-primary/30 bg-primary/[0.04] text-left">
            {payoutState === 'checking' ? (
              <p className="text-sm text-muted-foreground flex items-center gap-2"><RefreshCw className="h-4 w-4 animate-spin" /> Checking your saved payout method…</p>
            ) : payoutState === 'configured' ? (
              <>
                <p className="text-sm font-semibold flex items-center gap-2 text-success">
                  <CreditCard className="h-4 w-4" /> Payout method successfully set up
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Your payout details were saved successfully. You can review or update them in your profile.
                </p>
                <Link to="/profile" className="inline-flex items-center gap-2 mt-3 text-sm font-semibold text-primary hover:underline">
                  View payout method
                </Link>
              </>
            ) : payoutState === 'missing' ? (
              <>
                <p className="text-sm font-semibold flex items-center gap-2"><CreditCard className="h-4 w-4 text-primary" /> Set up your payout method</p>
                <p className="text-xs text-muted-foreground mt-1">Add the mobile money number or bank account where your earnings should be sent.</p>
                <Link to="/profile" className="inline-flex items-center gap-2 mt-3 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors">
                  <CreditCard className="h-4 w-4" /> Go to my Profile
                </Link>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold text-warning">We couldn't verify your payout setup</p>
                <p className="text-xs text-muted-foreground mt-1">Your saved details have not been confirmed. Please check your profile or try again.</p>
                <Link to="/profile" className="inline-flex items-center gap-2 mt-3 text-sm font-semibold text-primary hover:underline">Check my payout details</Link>
              </>
            )}
          </div>
          <button
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-input bg-background font-semibold hover:bg-muted transition-colors"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </main>
      </div>
    );
  }

  // Rejected — show rejection screen
  if (!isAdmin && status === 'rejected') {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        <main className="flex-1 flex flex-col items-center justify-center text-center space-y-5 px-4 py-12">
          <div className="h-24 w-24 rounded-full bg-destructive/10 flex items-center justify-center">
            <XCircle className="h-12 w-12 text-destructive" />
          </div>
          <h2 className="text-2xl md:text-3xl font-bold">Application Rejected</h2>
          <p className="text-muted-foreground max-w-md text-sm md:text-base">
            Your instructor application was not approved. Please contact support for more information.
          </p>
        </main>
      </div>
    );
  }

  // Approved instructor but no payout method — block until they add one.
  if (!isAdmin && status === 'approved' && user?.payment_method_configured === false) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        <main className="flex-1 flex flex-col items-center justify-center text-center space-y-5 px-4 py-12">
          <div className="h-24 w-24 rounded-full bg-primary/10 flex items-center justify-center">
            <CreditCard className="h-12 w-12 text-primary" />
          </div>
          <h2 className="text-2xl md:text-3xl font-bold">Set up your payout method</h2>
          <p className="text-muted-foreground max-w-md text-sm md:text-base">
            You are approved. Before you can create courses and earn, add the mobile money number
            or bank account where we should send your earnings.
          </p>
          <Link to="/profile"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors">
            <CreditCard className="h-4 w-4" /> Add payout method on my Profile
          </Link>
          <button
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-input bg-background font-semibold hover:bg-muted transition-colors"
          >
            <RefreshCw className="h-4 w-4" />
            I have added it — refresh
          </button>
        </main>
      </div>
    );
  }

  // Default — approved instructor or admin sees the full layout
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="flex">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
        <main className="flex-1 min-w-0 lg:ml-64">
          {/* Mobile sidebar toggle */}
          <div className="sticky top-16 z-30 flex items-center gap-4 border-b border-border bg-background px-4 py-3 lg:hidden">
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-input bg-background shrink-0"
              aria-label="Open sidebar">
              <Menu className="h-5 w-5" />
            </button>
            <span className="font-semibold text-sm text-foreground truncate">Instructor Dashboard</span>
          </div>
          <div className="p-4 sm:p-6 lg:p-8 max-w-full overflow-x-hidden">
            {location.pathname === '/instructor' && <ChristmasMessage variant="instructor" />}
        <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
