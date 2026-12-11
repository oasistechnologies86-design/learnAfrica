import { useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Check, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { StudentIllustration, InstructorIllustration } from '@/components/auth/AuthCard';

export function AuthSuccess({ created = false, onContinue, destination = '/dashboard', role = 'Student' }) {
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [busy, setBusy] = useState(false);
  const destinationLabel = destination === '/admin' ? 'Admin Dashboard' : destination === '/instructor' ? 'Instructor Dashboard' : destination === '/instructor/registration-payment' ? 'Registration Payment' : role === 'Instructor' ? 'Instructor Dashboard' : 'Student Learning Dashboard';
  const welcomeName = user?.name || user?.full_name || user?.email?.split('@')[0] || 'there';
  const confettiHues = [142, 38, 142, 22, 160];
  const confetti = Array.from({ length: 28 }, (_, i) => ({
    x: `${Math.cos((i / 28) * Math.PI * 2) * (90 + (i % 4) * 20)}px`,
    y: `${Math.sin((i / 28) * Math.PI * 2) * (90 + (i % 4) * 20)}px`,
    hue: confettiHues[i % confettiHues.length],
  }));

  const finishLogout = async () => {
    setBusy(true);
    try { await logout(); } catch {}
    // Leave the login route after clearing the session. Staying on /login keeps
    // LoginPage's local success=true state mounted, making this screen appear frozen.
    navigate('/', { replace: true });
  };

  return (
    <div className="la-auth-success relative mx-auto flex w-full max-w-md flex-col items-center py-5">
      {createPortal(
        <div className="la-auth-confetti" aria-hidden="true">
          {confetti.map((piece, i) => <i key={i} style={{ '--x': piece.x, '--y': piece.y, '--hue': piece.hue }} />)}
        </div>,
        document.body
      )}
      <div className="mb-2 flex w-full justify-center">
        {role === 'Instructor'
          ? <InstructorIllustration className="h-auto w-full max-w-[190px]" />
          : <StudentIllustration className="h-auto w-full max-w-[190px]" />}
      </div>
      <div className="la-auth-success-ring"><Check aria-hidden="true" /></div>
      <span className="mb-2 rounded-full bg-amber-500/15 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-400">
        {role} Portal Authenticated
      </span>
      <h1 className="mb-1 text-[22px] font-extrabold tracking-tight">{created ? 'Account created!' : "You’re signed in"}</h1>
      <p className="mb-4 text-xs font-semibold text-muted-foreground">Welcome back, {welcomeName}</p>
      <div className="mb-5 w-full space-y-2 rounded-2xl border border-border bg-card p-4 text-left">
        <div className="flex items-center justify-between gap-3 text-xs">
          <span className="text-muted-foreground">Active Role</span><strong>{role}</strong>
        </div>
        <div className="flex items-center justify-between gap-3 text-xs">
          <span className="text-muted-foreground">Destination</span>
          <strong className="max-w-[65%] truncate text-right text-primary">{destinationLabel}</strong>
        </div>
        <div className="flex items-center justify-between gap-3 text-xs">
          <span className="text-muted-foreground">Session Security</span><strong>JWT + Act 843 Protected</strong>
        </div>
      </div>
      <button type="button" onClick={onContinue || (() => navigate(destination, { replace: true }))} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition hover:-translate-y-px hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
        Go to Dashboard <ArrowRight className="h-4 w-4" />
      </button>
      <button type="button" onClick={() => setConfirmLogout(true)} className="mt-3 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-red-500/25 bg-red-500/5 px-5 text-sm font-semibold text-red-600 transition hover:bg-red-500/10 dark:text-red-400">
        <LogOut className="h-4 w-4" /> Logout
      </button>

      {confirmLogout && createPortal(
        <div className="la-auth-logout-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) setConfirmLogout(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="la-auth-logout-title" className="la-auth-logout-dialog">
            <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-red-500/10 text-red-500"><LogOut className="h-7 w-7" /></div>
            <p className="mb-1 text-[11px] font-bold uppercase tracking-[.2em] text-primary">LearnAfrica account</p>
            <h2 id="la-auth-logout-title" className="mb-2 text-xl font-bold">Log out?</h2>
            <p className="mb-6 text-sm leading-relaxed text-muted-foreground">You’ll be signed out of LearnAfrica on this device.</p>
            <button type="button" disabled={busy} onClick={finishLogout} className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-60">{busy ? 'Logging out…' : 'Yes, log out'}</button>
            <button type="button" disabled={busy} onClick={() => setConfirmLogout(false)} className="mt-2 inline-flex h-11 w-full items-center justify-center rounded-xl border border-border bg-background px-4 text-sm font-semibold text-foreground disabled:opacity-60">Stay signed in</button>
          </section>
        </div>,
        document.body
      )}
    </div>
  );
}
