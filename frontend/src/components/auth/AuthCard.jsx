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
