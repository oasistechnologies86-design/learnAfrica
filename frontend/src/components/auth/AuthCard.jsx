import './auth-experience.css';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import Navbar from '@/components/layout/Navbar';

export function AuthThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const nextTheme = theme === 'dark' ? 'light' : 'dark';
  return <button type="button" onClick={toggleTheme} aria-label={'Switch to ' + nextTheme + ' mode'} title={'Switch to ' + nextTheme + ' mode'} className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}</button>;
}


/**
 * Shared LearnAfrica authentication frame.
 * Layout follows the supplied authentication HTML: a centered auth surface
 * and the desktop LearnAfrica identity panel. The extra floating Back to
 * LearnAfrica and theme controls are intentionally omitted from auth pages.
 * Demo-only screen navigation and
 * viewport controls from the HTML are intentionally not rendered.
 */
export function StudentIllustration({ className = 'h-auto w-full max-w-[210px]' }) {
  return (
    <svg className={className} viewBox="0 0 260 165" fill="none" role="img" aria-label="Student learning at a desk">
      <ellipse cx="130" cy="148" rx="95" ry="7" fill="var(--auth-illustration-shadow, #e2e8f0)" />
      <rect x="44" y="42" width="76" height="94" rx="10" fill="var(--auth-card-outer, #16A34A)" />
      <rect x="48" y="46" width="68" height="86" rx="8" fill="var(--auth-card-inner, #22C55E)" />
      <circle cx="82" cy="66" r="11" fill="var(--auth-avatar-bg, #DCFCE7)" />
      <rect x="60" y="84" width="44" height="6" rx="3" fill="#F0FDF4" />
      <rect x="66" y="94" width="32" height="5" rx="2.5" fill="#BBF7D0" />
      <rect x="62" y="109" width="40" height="12" rx="6" fill="var(--auth-dark-accent, #0F172A)" />
      <circle cx="138" cy="40" r="10" fill="#F59E0B" />
      <path d="M134 40L137 43L143 37" stroke="var(--auth-dark-accent, #0F172A)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="115" y="102" width="74" height="5" rx="2.5" fill="#64748B" />
      <rect x="115" y="112" width="74" height="6" rx="3" fill="#475569" />
      <rect x="122" y="118" width="4" height="28" fill="#334155" />
      <rect x="178" y="118" width="4" height="28" fill="#334155" />
      <path d="M136 98H158L161 114H138L136 98Z" fill="var(--auth-dark-accent, #0F172A)" />
      <path d="M155 113L168 128L162 132L148 115" fill="var(--auth-dark-accent, #0F172A)" />
      <path d="M135 76C135 72 151 72 152 76L156 99H135L135 76Z" fill="#F59E0B" />
      <circle cx="143" cy="64" r="7.5" fill="#7C4A32" />
      <path d="M136 62C136 57 149 57 150 62" fill="#1E293B" />
      <path d="M148 79L161 85L168 80" stroke="#7C4A32" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="166" y="71" width="7" height="12" rx="1.5" fill="#1E293B" transform="rotate(-12 166 71)" />
    </svg>
  );
}

export function InstructorIllustration({ className = 'h-auto w-full max-w-[180px]' }) {
  return (
    <svg className={className} viewBox="0 0 260 165" fill="none" role="img" aria-label="Instructor teaching at a board">
      <ellipse cx="130" cy="148" rx="95" ry="7" fill="var(--auth-illustration-shadow, #e2e8f0)" />
      <rect x="26" y="24" width="124" height="88" rx="8" fill="#F59E0B" />
      <rect x="32" y="30" width="112" height="76" rx="5" fill="var(--auth-instructor-board, #166534)" />
      <path d="M42 48H96M42 60H120M42 72H86" stroke="#DCFCE7" strokeWidth="3" strokeLinecap="round" />
      <circle cx="122" cy="46" r="9" fill="#F59E0B" />
      <path d="M118 46L121 49L127 43" stroke="var(--auth-dark-accent, #0F172A)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="42" y="88" width="92" height="8" rx="2" fill="#CE1126" />
      <rect x="52" y="88" width="10" height="8" fill="#FCD116" /><rect x="72" y="88" width="10" height="8" fill="#006B3F" />
      <rect x="92" y="88" width="10" height="8" fill="#FCD116" /><rect x="112" y="88" width="10" height="8" fill="#006B3F" />
      <rect x="60" y="112" width="6" height="34" fill="#92400E" /><rect x="110" y="112" width="6" height="34" fill="#92400E" />
      <rect x="172" y="120" width="5" height="26" fill="var(--auth-dark-accent, #0F172A)" /><rect x="186" y="120" width="5" height="26" fill="var(--auth-dark-accent, #0F172A)" />
      <path d="M165 78C165 70 195 70 196 78L200 122H162L165 78Z" fill="var(--auth-card-outer, #16A34A)" />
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

function LearnAfricaBrandPanel() {
  return (
    <aside className="la-auth-brand-panel" aria-label="LearnAfrica account security">
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#16A34A] text-white shadow-sm">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
            <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
            <path d="M6 12v5c3 3 9 3 12 0v-5" />
          </svg>
        </span>
        <span>
          <strong className="block text-sm font-extrabold leading-none">LearnAfrica</strong>
          <span className="mt-1 block text-[10px] font-bold text-[#F59E0B]">Official Auth &amp; Onboarding</span>
        </span>
      </div>
      <div className="la-auth-brand-security">
        <p className="text-xs font-extrabold text-white">LearnAfrica Security</p>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
          Secure account access, verified email, protected personal information and a clear instructor application process.
        </p>
      </div>
    </aside>
  );
}

export function AuthCard({ children }) {
  return (
    <main className="la-auth-shell relative isolate flex min-h-screen flex-col overflow-x-clip">
      <div aria-hidden="true" className="la-auth-atmosphere" />
      <Navbar />
      <div className="la-auth-stage-wrap relative z-10 mx-auto flex w-full flex-1 items-start justify-center px-3 pb-8 pt-3 sm:px-5 sm:pt-5">
        <section aria-label="LearnAfrica account access" className="la-auth-stage">
          <div className="la-auth-form-panel">
            <div className="la-auth-form-content">
              {children}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

export default AuthCard;
