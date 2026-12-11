import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, GraduationCap, ShieldCheck } from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import { cn } from '@/lib/utils';
import './auth-experience.css';

const COPY = {
  login: { eyebrow: 'WELCOME BACK', title: 'Your learning journey continues.', action: 'Create an account', direction: 'right' },
  signup: { eyebrow: 'JOIN LEARNAFRICA', title: 'Build skills. Unlock your future.', action: 'Already have an account? Sign in', direction: 'left' },
  choose: { eyebrow: 'GET STARTED', title: 'Choose how you want to grow.', action: 'Back to sign in', direction: 'left' },
  'instructor-signup': { eyebrow: 'TEACH ON LEARNAFRICA', title: 'Share your knowledge with Africa.', action: 'Back to sign in', direction: 'left', instructor: true },
  instructor: { eyebrow: 'TEACH ON LEARNAFRICA', title: 'Share your knowledge with Africa.', action: 'Back to sign in', direction: 'left', instructor: true },
  verify: { eyebrow: 'ONE MORE STEP', title: 'Secure your account.', action: 'Back to sign in', direction: 'left' },
  forgot: { eyebrow: 'ACCOUNT RECOVERY', title: 'Let’s get you back to learning.', action: 'Back to sign in', direction: 'left' },
  reset: { eyebrow: 'ACCOUNT SECURITY', title: 'Create a new password.', action: 'Back to sign in', direction: 'left' },
  profile: { eyebrow: 'COMPLETE YOUR PROFILE', title: 'Your teaching journey starts here.', action: 'Back to dashboard', direction: 'left', instructor: true },
};

function StudentIllustration({ className }) {
  return (
    <svg className={className} viewBox="0 0 260 165" fill="none" role="img" aria-label="Student learning at a desk">
      <ellipse cx="130" cy="148" rx="95" ry="7" fill="var(--auth-illustration-shadow)" />
      <rect x="44" y="42" width="76" height="94" rx="10" fill="var(--auth-student-outer)" />
      <rect x="48" y="46" width="68" height="86" rx="8" fill="var(--auth-student-inner)" />
      <circle cx="82" cy="66" r="11" fill="var(--auth-student-avatar)" />
      <rect x="60" y="84" width="44" height="6" rx="3" fill="#F0FDF4" />
      <rect x="66" y="94" width="32" height="5" rx="2.5" fill="#BBF7D0" />
      <rect x="62" y="109" width="40" height="12" rx="6" fill="var(--auth-dark-accent)" />
      <circle cx="138" cy="40" r="10" fill="#F59E0B" />
      <path d="M134 40L137 43L143 37" stroke="var(--auth-dark-accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="115" y="102" width="74" height="5" rx="2.5" fill="#64748B" />
      <rect x="115" y="112" width="74" height="6" rx="3" fill="#475569" />
      <rect x="122" y="118" width="4" height="28" fill="#334155" />
      <rect x="178" y="118" width="4" height="28" fill="#334155" />
      <path d="M136 98H158L161 114H138L136 98Z" fill="#0F172A" />
      <path d="M155 113L168 128L162 132L148 115" fill="#0F172A" />
      <path d="M135 76C135 72 151 72 152 76L156 99H135L135 76Z" fill="#F59E0B" />
      <circle cx="143" cy="64" r="7.5" fill="#7C4A32" />
      <path d="M136 62C136 57 149 57 150 62" fill="#1E293B" />
      <path d="M148 79L161 85L168 80" stroke="#7C4A32" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="166" y="71" width="7" height="12" rx="1.5" fill="#1E293B" transform="rotate(-12 166 71)" />
    </svg>
  );
}

function InstructorIllustration({ className }) {
  return (
    <svg className={className} viewBox="0 0 260 165" fill="none" role="img" aria-label="Instructor teaching at a board">
      <ellipse cx="130" cy="148" rx="95" ry="7" fill="var(--auth-illustration-shadow)" />
      <rect x="26" y="24" width="124" height="88" rx="8" fill="#F59E0B" />
      <rect x="32" y="30" width="112" height="76" rx="5" fill="var(--auth-instructor-board)" />
      <path d="M42 48H96M42 60H120M42 72H86" stroke="#DCFCE7" strokeWidth="3" strokeLinecap="round" />
      <circle cx="122" cy="46" r="9" fill="#F59E0B" />
      <path d="M118 46L121 49L127 43" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="42" y="88" width="92" height="8" rx="2" fill="#CE1126" />
      <rect x="52" y="88" width="10" height="8" fill="#FCD116" /><rect x="72" y="88" width="10" height="8" fill="#006B3F" />
      <rect x="92" y="88" width="10" height="8" fill="#FCD116" /><rect x="112" y="88" width="10" height="8" fill="#006B3F" />
      <rect x="60" y="112" width="6" height="34" fill="#92400E" /><rect x="110" y="112" width="6" height="34" fill="#92400E" />
      <rect x="172" y="120" width="5" height="26" fill="#0F172A" /><rect x="186" y="120" width="5" height="26" fill="#0F172A" />
      <path d="M165 78C165 70 195 70 196 78L200 122H162L165 78Z" fill="#16A34A" />
      <path d="M172 78L181 92L190 78" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="181" cy="60" r="9" fill="#7C4A32" />
      <path d="M172 58C172 49 190 49 190 58C186 54 177 54 172 58Z" fill="#1E293B" />
      <path d="M165 86L152 70L146 60" stroke="#7C4A32" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="140" y="38" width="3.5" height="36" rx="1.5" fill="#F59E0B" transform="rotate(-18 141 56)" />
      <path d="M198 88L210 100" stroke="#7C4A32" strokeWidth="5" strokeLinecap="round" />
      <rect x="204" y="94" width="22" height="16" rx="2" fill="#F59E0B" /><rect x="204" y="94" width="5" height="16" rx="1" fill="#EA580C" />
    </svg>
  );
}

export function AuthCard({ children, view = 'login', onSwitch }) {
  const [reduce, setReduce] = useState(false);
  const [panelMoving, setPanelMoving] = useState(false);
  const copy = COPY[view] || COPY.login;
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const onChange = () => setReduce(mq.matches);
    onChange();
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const switchView = () => {
    if (!onSwitch) return;
    setPanelMoving(true);
    window.setTimeout(() => {
      onSwitch();
      setPanelMoving(false);
    }, reduce ? 0 : 220);
  };

  return (
    <main className="la-auth-shell relative isolate flex min-h-screen flex-col overflow-x-clip">
      <div aria-hidden="true" className="la-auth-atmosphere" />
      <Navbar authMode />
      <div className="la-auth-stage-wrap relative z-10 mx-auto flex w-full max-w-[1180px] flex-1 items-center px-3 py-4 sm:px-5 sm:py-6">
        <section aria-label="LearnAfrica account access" className={cn('la-auth-stage grid w-full overflow-hidden rounded-[28px] border shadow-2xl', panelMoving && 'la-auth-stage--moving', !reduce && 'la-auth-stage--animated')}>
          <aside className={cn('la-auth-brand-panel relative flex min-w-0 flex-col justify-between overflow-hidden p-5 text-white sm:p-7 lg:p-9', copy.instructor && 'la-auth-brand-panel--instructor')}>
            <div className="relative z-10">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#16A34A] text-white shadow-lg"><GraduationCap className="h-5 w-5" /></span>
                <div><p className="text-sm font-extrabold leading-none">LearnAfrica</p><p className="mt-1 text-[10px] font-bold tracking-wide text-[#F59E0B]">OFFICIAL AUTHENTICATION</p></div>
              </div>
              <div className="la-auth-illustration-wrap mt-5 sm:mt-8">
                {copy.instructor ? <InstructorIllustration className="la-auth-illustration mx-auto w-full max-w-[270px]" /> : <StudentIllustration className="la-auth-illustration mx-auto w-full max-w-[270px]" />}
              </div>
              <p className="mt-4 text-[10px] font-extrabold tracking-[.22em] text-[#F59E0B]">{copy.eyebrow}</p>
              <h2 className="mt-2 max-w-sm text-2xl font-extrabold leading-tight sm:text-3xl">{copy.title}</h2>
            </div>
            <div className="relative z-10 mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-4">
              <p className="flex items-center gap-2 text-[11px] text-white/75"><ShieldCheck className="h-4 w-4 text-[#86EFAC]" /> Secure account access</p>
              {onSwitch && <button type="button" onClick={switchView} className="la-auth-panel-action inline-flex items-center gap-2 rounded-xl border border-white/40 px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70">
                {copy.direction === 'left' && <ArrowLeft className="h-4 w-4" />}{copy.action}{copy.direction === 'right' && <ArrowRight className="h-4 w-4" />}
              </button>}
            </div>
          </aside>
          <div className="la-auth-form-panel min-w-0">
            <div className="la-auth-form-content">
              {['login', 'signup', 'choose', 'instructor-signup', 'instructor', 'profile'].includes(view) && (
                <div className="la-auth-mobile-illustration" aria-hidden="true">
                  {copy.instructor ? <InstructorIllustration className="la-auth-illustration" /> : <StudentIllustration className="la-auth-illustration" />}
                </div>
              )}
              {children}
            </div>
          </div>
        </section>
      </div>
      <footer className="relative z-10 py-2 text-center text-xs font-medium text-muted-foreground">Secure learning. Real progress. Built for Africa.</footer>
    </main>
  );
}

export default AuthCard;
