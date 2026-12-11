import Navbar from '@/components/layout/Navbar';
import './auth-experience.css';

/**
 * Shared production shell for the authentication suite.
 *
 * The uploaded HTML is the visual source of truth: a quiet page canvas,
 * floating back/theme controls, and one centered authentication surface.
 * The HTML's screen switcher and desktop preview navigation are intentionally
 * not included here; real React routes and their real handlers own navigation.
 */
export function StudentIllustration({ className = 'h-auto w-full max-w-[210px]' }) {
  return (
    <svg className={className} viewBox="0 0 260 165" fill="none" role="img" aria-label="Student learning at a desk">
      <ellipse cx="130" cy="148" rx="95" ry="7" fill="var(--auth-illustration-shadow, #e2e8f0)" />
      <rect x="44" y="42" width="76" height="94" rx="10" fill="#16A34A" />
      <rect x="48" y="46" width="68" height="86" rx="8" fill="#22C55E" />
      <circle cx="82" cy="66" r="11" fill="#DCFCE7" />
      <rect x="60" y="84" width="44" height="6" rx="3" fill="#F0FDF4" />
      <rect x="66" y="94" width="32" height="5" rx="2.5" fill="#BBF7D0" />
      <rect x="62" y="109" width="40" height="12" rx="6" fill="#0F172A" />
      <circle cx="138" cy="40" r="10" fill="#F59E0B" />
      <path d="M134 40L137 43L143 37" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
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

export function AuthCard({ children }) {
  return (
    <main className="la-auth-shell relative isolate flex min-h-screen flex-col overflow-x-clip">
      <div aria-hidden="true" className="la-auth-atmosphere" />
      <Navbar authMode />
      <div className="la-auth-stage-wrap relative z-10 mx-auto flex w-full flex-1 items-start justify-center px-3 pb-8 pt-3 sm:px-5 sm:pt-5">
        <section aria-label="LearnAfrica account access" className="la-auth-stage w-full">
          <div className="la-auth-form-panel">
            <div className="la-auth-form-content">
              {children}
            </div>
          </div>
        </section>
      </div>
      <footer className="relative z-10 px-4 pb-4 pt-1 text-center text-xs font-medium text-muted-foreground">
        Secure learning. Real progress. Built for Africa.
      </footer>
    </main>
  );
}

export default AuthCard;
