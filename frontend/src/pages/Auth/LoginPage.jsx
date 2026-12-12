import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Eye, EyeOff, ArrowLeft, LifeBuoy, Mail, Phone, X } from 'lucide-react';
import { AuthCard, StudentIllustration } from '@/components/auth/AuthCard';
import { Field } from '@/components/auth/Field';
import { SocialButtons } from '@/components/auth/SocialButtons';
import { useAuth } from '@/context/AuthContext';
import { safeInternalPath } from '@/lib/navigation';
import { cn } from '@/lib/utils';
import { AuthSuccess } from '@/components/auth/AuthSuccess';
import { fetchFooterConfig } from '@/lib/footerConfig';

/**
 * The login form. Behaviour is unchanged from the original page: same
 * validation, same error translation, same redirects, same Google flow. Only
 * the presentation and the sliding card are new.
 */
export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [destination, setDestination] = useState('/dashboard');
  const [successRole, setSuccessRole] = useState('Student');
  const [supportOpen, setSupportOpen] = useState(false);
  const [supportContact, setSupportContact] = useState(null);
  const { login, loginWithGoogle, sessionError, clearSessionError } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const formRef = useRef(null);
  // Only same-origin paths are honoured; anything else falls through to the
  // role-based default below (null keeps the "no returnUrl" branch intact).
  const returnUrl = safeInternalPath(new URLSearchParams(location.search).get('returnUrl'), null);

  // If the session ended because the account was suspended, explain it here
  // rather than dropping the user on the login screen with no reason.
  useEffect(() => {
    let active = true;
    fetchFooterConfig().then(config => { if (active) setSupportContact(config); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (sessionError) {
      setError(sessionError);
      clearSessionError();
    }
  }, [sessionError, clearSessionError]);

  useEffect(() => {
    if (location.state?.showAuthSuccess) setSuccess(true);
  }, [location.state]);

  const handleGoogle = async (credential) => {
    setError('');
    setIsLoading(true);
    // Arm the public-route guard before AuthContext publishes the new user.
    navigate('/login', { replace: true, state: { authFlowInProgress: true } });
    try {
      const u = await loginWithGoogle(credential);
      setSuccessRole(['admin', 'superadmin'].includes(u?.role) ? 'Administrator' : u?.role === 'instructor' ? 'Instructor' : 'Student');
      setDestination(returnUrl || (u?.requires_registration_payment ? '/instructor/registration-payment' : ['admin', 'superadmin'].includes(u?.role) ? '/admin' : u?.role === 'instructor' ? '/instructor' : '/dashboard'));
      navigate('/login', { replace: true, state: { showAuthSuccess: true } });
      setSuccess(true);
    } catch (err) {
      setError(err?.message || 'Google sign-in failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // Client-side validation
    if (!email || !password) {
      setError('Please enter both your email and password.');
      return;
    }
    if (!email.includes('@') || email.length < 5) {
      setError('That doesn\'t look like a valid email address.');
      return;
    }

    // Check offline BEFORE trying to hit the server
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setError('You appear to be offline. Please check your internet connection and try again.');
      return;
    }

    setIsLoading(true);
    // Arm the public-route guard before AuthContext publishes the new user.
    navigate('/login', { replace: true, state: { authFlowInProgress: true } });
    try {
      const u = await login({ email, password });
      setSuccessRole(['admin', 'superadmin'].includes(u?.role) ? 'Administrator' : u?.role === 'instructor' ? 'Instructor' : 'Student');
      // Keep the real session and role checks; only delay navigation until the
      // user confirms the success screen.
      setDestination(returnUrl || (u?.requires_registration_payment ? '/instructor/registration-payment' : ['admin', 'superadmin'].includes(u?.role) ? '/admin' : u?.role === 'instructor' ? '/instructor' : '/dashboard'));
      navigate('/login', { replace: true, state: { showAuthSuccess: true } });
      setSuccess(true);
    } catch (err) {
      // Translate technical errors into friendly user messages
      const raw = String(err?.message || err || '').toLowerCase();

      // Account-status outcomes first: these are known states, not network
      // failures, and must never be mislabelled as "incorrect password".
      if (raw.includes('suspended')) {
        setError('Your account has been suspended. Please contact support for assistance.');
      } else if (raw.includes('no account found') || raw.includes('account_not_found')
          || raw.includes('account could not be found')) {
        setError('No account found with that email address. Please check the spelling or create an account.');
      } else if (raw.includes('failed to fetch') || raw.includes('networkerror')
          || raw.includes('network request failed') || raw.includes('load failed')) {
        setError('Could not connect to the server. Please check your internet and try again.');
      } else if (raw.includes('401') || raw.includes('invalid') || raw.includes('incorrect')
          || raw.includes('wrong') || raw.includes('credentials') || raw.includes('unauthorized')
          || raw.includes('password') || raw.includes('not found') || raw.includes('no user')) {
        setError('Incorrect email or password. Please try again.');
      } else if (raw.includes('locked') || raw.includes('too many') || raw.includes('rate')) {
        setError('Too many login attempts. Please wait a moment and try again.');
      } else if (raw.includes('500') || raw.includes('server error')) {
        setError('The server ran into a problem. Please try again in a few seconds.');
      } else if (raw.includes('timeout') || raw.includes('timed out')) {
        setError('The server took too long to respond. Please try again.');
      } else if (raw) {
        // Show original message if it's short and readable
        setError(err.message.length < 120 ? err.message : 'Login failed. Please try again.');
      } else {
        setError('Login failed. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (success) {
    return <AuthCard view="login"><AuthSuccess destination={destination} role={successRole} /></AuthCard>;
  }

  const form = (
    <div className="mx-auto w-full max-w-md space-y-4">
      <div className="la-auth-sticky-nav mb-1 flex items-center justify-start gap-2">
        <button
          type="button"
          onClick={() => window.history.state?.idx > 0 ? navigate(-1) : navigate('/')}
          aria-label="Back to previous page"
          title="Back to account options"
          className="inline-flex h-9 w-9 -ml-1 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
      </div>

      <h1 className="text-center text-[20px] font-extrabold leading-snug tracking-tight text-foreground">
        Welcome back to<br />LearnAfrica
      </h1>

      <div className="flex w-full justify-center">
        <StudentIllustration className="h-auto w-full max-w-[210px]" />
      </div>

      <div className="space-y-1">
        <p className="text-[11px] font-bold text-foreground">Sign In Credentials</p>
      </div>

      <form ref={formRef} onSubmit={handleSubmit} className="space-y-3" noValidate>
        <Field
          id="email"
          label="Email address"
          required
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Enter your email address"
          autoComplete="email"
        />

        <Field
          id="password"
          label="Password"
          required
          type={showPassword ? 'text' : 'password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter your password"
          autoComplete="current-password"
          trailing={
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          }
        />

        <div className="flex items-center justify-between gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="h-4 w-4 rounded border-input accent-primary"
            />
            Remember me
          </label>
          <Link to="/forgot-password" className="text-xs font-bold text-primary hover:underline">
            Forgot password?
          </Link>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-[10px] bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
          >
            {error}
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-medium text-muted-foreground">Protected by Act 843 Security</span>
          <div className="relative">
            <button type="button" onClick={() => setSupportOpen(open => !open)}
              aria-expanded={supportOpen} aria-controls="login-support-panel"
              className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-bold text-primary transition hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              <LifeBuoy className="h-3.5 w-3.5" /> Need Help?
            </button>
            {supportOpen && createPortal(
              <div className="fixed inset-0 z-[10050] grid place-items-center bg-slate-950/50 px-4 py-6 backdrop-blur-[3px]"
                onMouseDown={(event) => { if (event.target === event.currentTarget) setSupportOpen(false); }}>
                <section id="login-support-panel" role="dialog" aria-modal="true" aria-labelledby="login-support-title"
                  className="relative w-full max-w-sm rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-2xl">
                  <button type="button" onClick={() => setSupportOpen(false)} aria-label="Close support window"
                    className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted">
                    <X className="h-4 w-4" />
                  </button>
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary"><LifeBuoy className="h-5 w-5" /></div>
                  <h2 id="login-support-title" className="text-base font-extrabold">LearnAfrica Support</h2>
                  <p className="mt-1 mb-4 text-xs leading-relaxed text-muted-foreground">Need help signing in? Contact our support team using either option below.</p>
                  <div className="space-y-2">
                    {supportContact?.email && <a href={`mailto:${supportContact.email}`} className="flex min-w-0 items-center gap-3 rounded-xl border border-border bg-background px-3 py-3 transition hover:border-primary/40 hover:bg-primary/5">
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Mail className="h-4 w-4" /></span>
                      <span className="min-w-0"><span className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Email us</span><span className="block break-all text-sm font-semibold text-foreground">{supportContact.email}</span></span>
                    </a>}
                    {supportContact?.phone && <a href={`tel:${String(supportContact.phone).replace(/\s+/g, '')}`} className="flex min-w-0 items-center gap-3 rounded-xl border border-border bg-background px-3 py-3 transition hover:border-primary/40 hover:bg-primary/5">
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Phone className="h-4 w-4" /></span>
                      <span className="min-w-0"><span className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Call us</span><span className="block text-sm font-semibold text-foreground">{supportContact.phone}</span></span>
                    </a>}
                    {!supportContact && <p className="rounded-xl bg-muted/50 px-3 py-4 text-center text-xs text-muted-foreground">Loading support contacts…</p>}
                    {supportContact && !supportContact.email && !supportContact.phone && <p className="rounded-xl bg-muted/50 px-3 py-4 text-center text-xs text-muted-foreground">Support contact details are currently unavailable.</p>}
                  </div>
                </section>
              </div>, document.body
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className={cn(
            'inline-flex h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-primary text-sm font-bold text-primary-foreground',
            'shadow-[0_10px_24px_-10px_var(--primary)] transition-all duration-200',
            'hover:-translate-y-px hover:brightness-110 active:translate-y-0 active:brightness-100',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
            'disabled:pointer-events-none disabled:opacity-60 sm:h-11'
          )}
        >
          {isLoading && <span className="wave" aria-hidden="true"><i /><i /><i /></span>}
          {isLoading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <SocialButtons
        googleClientId={import.meta.env.VITE_GOOGLE_CLIENT_ID || ''}
        onGoogle={handleGoogle}
        disabled={isLoading}
      />

      <p className="text-center text-sm text-muted-foreground">
        Don&apos;t have an account?{' '}
        <Link to="/signup" className="font-semibold text-primary hover:underline">
          Sign up
        </Link>
      </p>
    </div>
  );

  return (
    <AuthCard view="login" onSwitch={() => navigate('/signup')}>
      {form}
    </AuthCard>
  );
}
