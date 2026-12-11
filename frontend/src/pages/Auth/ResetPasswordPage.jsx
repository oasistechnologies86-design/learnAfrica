/**
 * ResetPasswordPage — completes a password reset from an emailed or
 * administrator-shared one-time link.
 *
 * The page validates the token on load, shows a clear message if it is
 * invalid/expired, and otherwise lets the user set a new password. The raw
 * token lives only in the URL; it is never stored, logged, or echoed back.
 */
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, AlertTriangle, Eye, EyeOff, LifeBuoy, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Label } from '@/components/common/Input';
import { AuthCard, StudentIllustration } from '@/components/auth/AuthCard';
import { API_BASE } from '@/lib/api';

const RESET_RULES = [
  { label: 'At least 8 characters', test: p => p.length >= 8 },
  { label: 'One uppercase letter', test: p => /[A-Z]/.test(p) },
  { label: 'One lowercase letter', test: p => /[a-z]/.test(p) },
  { label: 'One number', test: p => /[0-9]/.test(p) },
  { label: 'One special character', test: p => /[^A-Za-z0-9]/.test(p) },
];

// Module-level so the card is not recreated on every render (see ForgotPasswordPage).
function AuthShell({ children }) {
  const navigate = useNavigate();
  return (
    <AuthCard view="reset" onSwitch={() => navigate('/login')}>{children}</AuthCard>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') || '';
  const [checking, setChecking] = useState(true);
  const [valid, setValid] = useState(false);
  const [accountEmail, setAccountEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [supportEmail, setSupportEmail] = useState('support@learnafrica.com');
  const passedRules = RESET_RULES.filter(rule => rule.test(password)).length;
  const strengthLabel = passedRules <= 1 ? 'Add a secure password' : passedRules === 2 ? 'Weak' : passedRules === 3 ? 'Good' : 'Strong';
  const strengthColor = passedRules <= 1 ? 'bg-muted-foreground/40' : passedRules === 2 ? 'bg-destructive' : passedRules === 3 ? 'bg-amber-500' : 'bg-success';

  useEffect(() => {
    fetch(`${API_BASE}/api/site/footer`)
      .then(r => (r.ok ? r.json() : null))
      .then(d => { if (d?.email) setSupportEmail(d.email); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!token) { setChecking(false); setValid(false); setError('This reset link is missing its token.'); return; }
    fetch(`${API_BASE}/api/auth/reset-password/validate?token=${encodeURIComponent(token)}`)
      .then(async r => ({ ok: r.ok, data: await r.json().catch(() => ({})) }))
      .then(({ ok, data }) => {
        setValid(ok && data.valid);
        if (data.email) setAccountEmail(data.email);
        if (!ok) setError(data.error || 'This reset link is invalid or has expired.');
      })
      .catch(() => { setValid(false); setError('Could not verify the reset link. Please try again.'); })
      .finally(() => setChecking(false));
  }, [token]);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!RESET_RULES.every(rule => rule.test(password))) { setError('Password does not meet all requirements.'); return; }
    if (password !== confirm) { setError('Passwords do not match.'); return; }
    setBusy(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password, confirm_password: confirm }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not reset the password.');
      setDone(true);
      setTimeout(() => navigate('/login'), 2500);
    } catch (e2) {
      setError(e2.message || 'Could not reset the password.');
    } finally {
      setBusy(false);
    }
  };

  if (checking) {
    return (
      <AuthShell>
        <div className="py-10 text-center text-sm text-muted-foreground">Checking your reset link…</div>
      </AuthShell>
    );
  }

  if (done) {
    return (
      <AuthShell>
        <div className="space-y-5 text-center">
          <StudentIllustration className="mx-auto h-auto w-full max-w-[190px]" />
          <div className="w-16 h-16 mx-auto rounded-full bg-success/10 flex items-center justify-center">
            <CheckCircle2 className="h-8 w-8 text-success" />
          </div>
          <h1 className="text-2xl font-bold">Password updated</h1>
          <p className="text-muted-foreground text-sm">
            You can now sign in with your new password. Taking you to sign in…
          </p>
          <Link to="/login" className="inline-flex items-center justify-center text-sm text-primary hover:underline">
            Go to sign in now
          </Link>
        </div>
      </AuthShell>
    );
  }

  if (!valid) {
    return (
      <AuthShell>
        <div className="space-y-5 text-center">
          <StudentIllustration className="mx-auto h-auto w-full max-w-[190px]" />
          <div className="w-16 h-16 mx-auto rounded-full bg-destructive/10 flex items-center justify-center">
            <AlertTriangle className="h-8 w-8 text-destructive" />
          </div>
          <h1 className="text-2xl font-bold">Link not valid</h1>
          <p className="text-muted-foreground text-sm">{error}</p>
          <Link to="/forgot-password" className="inline-flex items-center justify-center text-sm text-primary hover:underline">
            Request a new reset link
          </Link>
          <p className="text-xs text-muted-foreground">
            Need help? Contact support at{' '}
            <a href={`mailto:${supportEmail}`} className="text-primary hover:underline font-medium inline-flex items-center gap-1">
              <LifeBuoy className="h-3 w-3" /> {supportEmail}
            </a>
          </p>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <div className="w-full space-y-4">
        <button type="button" onClick={() => navigate('/forgot-password')} aria-label="Back to forgot password"
          className="inline-flex h-9 w-9 -ml-1 items-center justify-center rounded-full text-foreground transition hover:bg-muted">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="flex justify-center">
          <StudentIllustration className="h-auto w-full max-w-[190px]" />
        </div>
        <div className="space-y-1">
          <span className="inline-flex rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-extrabold tracking-wide text-primary">LINK VERIFIED</span>
          <h1 className="text-[20px] font-extrabold tracking-tight">Set a New Password</h1>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Create a strong new password for <strong className="text-foreground break-all">{accountEmail || 'your account'}</strong>.
          </p>
        </div>
        <form onSubmit={submit} className="space-y-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="password">New Password</Label>
            <div className="relative">
              <input id="password" type={show ? 'text' : 'password'} value={password}
                onChange={e => setPassword(e.target.value)} placeholder="Enter new password"
                className="w-full rounded-xl border border-input bg-background px-3 py-3 pr-11 text-sm outline-none focus:border-primary" />
              <button type="button" onClick={() => setShow(s => !s)} aria-label={show ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <div className="space-y-2 pt-1" aria-live="polite">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-muted-foreground">Password strength</span>
                <span className="font-bold text-foreground">{strengthLabel}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div className={`h-full rounded-full transition-all ${strengthColor}`} style={{ width: `${(passedRules / RESET_RULES.length) * 100}%` }} />
              </div>
              <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {RESET_RULES.map(rule => {
                  const passed = rule.test(password);
                  return <li key={rule.label} className={`text-[10px] ${passed ? 'font-semibold text-success' : 'text-muted-foreground'}`}>{passed ? '✓ ' : '○ '}{rule.label}</li>;
                })}
              </ul>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirm">Confirm New Password</Label>
            <input id="confirm" type={show ? 'text' : 'password'} value={confirm}
              onChange={e => setConfirm(e.target.value)} placeholder="Re-enter new password"
              className="w-full rounded-xl border border-input bg-background px-3 py-3 text-sm outline-none focus:border-primary" />
          </div>
          {error && <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full h-12 rounded-xl" disabled={busy}>
            {busy ? 'Updating password…' : 'Update password'}
          </Button>
        </form>
      </div>
    </AuthShell>
  );
}

export default ResetPasswordPage;
