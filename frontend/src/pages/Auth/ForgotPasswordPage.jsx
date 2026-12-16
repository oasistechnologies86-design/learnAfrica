/**
 * ForgotPasswordPage — password recovery.
 *
 * Two modes, chosen by the admin's Password reset setting:
 *   - 'email'  : the normal self-service form. The user enters their email and
 *                the system emails them a reset link straight away.
 *   - 'manual' : a small modal (mini-tab) with a dropdown, an email field and
 *                a Send button. The request is recorded for an administrator,
 *                who sends the link within the stated SLA (24 hours).
 *
 * The public confirmation is intentionally account-agnostic. Unknown addresses
 * are not queued or emailed, but the UI does not disclose account existence.
 */
import { BrandedSelect } from '@/components/common/BrandedSelect';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, CheckCircle2, Send, LifeBuoy, LifeBuoy as Support, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Label } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { AuthCard } from '@/components/auth/AuthCard';
import { API_BASE } from '@/lib/api';
import { fetchFooterConfig } from '@/lib/footerConfig';

const REASONS = [
  { value: 'Forgot Password',      label: 'Forgot Password' },
  { value: 'Lost access to email', label: 'Lost access to my email' },
  { value: 'Other account issue',  label: 'Other account issue' },
];

function formatWait(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  if (s >= 60) {
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${String(rem).padStart(2, '0')}`;
  }
  return `0:${String(s).padStart(2, '0')}`;
}

// Module-level so the card is NOT recreated on each render. Defining it inside
// the page made every countdown tick remount the whole card (visible blink).
function AuthShell({ children }) {
  const navigate = useNavigate();
  return (
    <AuthCard view="forgot" onSwitch={() => navigate('/login')}>{children}</AuthCard>
  );
}

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [reason, setReason] = useState('Forgot Password');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState('');
  const [mode, setMode] = useState(null); // 'email' | 'manual' | null = unknown
  const [modeError, setModeError] = useState(false);
  const [slaHours, setSlaHours] = useState(24);
  const [expiresHours, setExpiresHours] = useState(1);
  const [supportEmail, setSupportEmail] = useState('support@learnafrica.com');
  const [modalOpen, setModalOpen] = useState(false);
  const [cooldown, setCooldown] = useState(0);   // seconds left before resend
  const [lastResult, setLastResult] = useState(null); // 'generic' after an accepted request
  const timerRef = useRef(null);

  useEffect(() => {
    let active = true;
    fetchFooterConfig().then(config => { if (active) setSupportEmail(config.email); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    fetch(`${API_BASE}/api/auth/password-reset-mode`)
      .then(r => {
        if (!r.ok) throw new Error('Could not load password reset settings');
        return r.json();
      })
      .then(d => {
        // Prefer the explicit mode; fall back to the legacy email_enabled flag
        // so an older backend can never force the manual screen while email is
        // switched on.
        const m = d.mode || (d.email_enabled ? 'email' : 'manual');
        setMode(m === 'manual' ? 'manual' : 'email');
        setModeError(false);
        if (d.sla_hours) setSlaHours(d.sla_hours);
      })
      // A settings/network failure is not proof that manual reset is enabled.
      // Keep the user out of the manual request flow until the mode is known.
      .catch(() => setModeError(true));
    // Support address shown to users — same value as the site footer.
    fetch(`${API_BASE}/api/site/footer`)
      .then(r => (r.ok ? r.json() : null))
      .then(d => { if (d?.email) setSupportEmail(d.email); })
      .catch(() => {});
  }, []);

  // Countdown ticker for the resend timer.
  useEffect(() => {
    if (cooldown <= 0) return undefined;
    timerRef.current = setInterval(() => setCooldown(c => (c <= 1 ? 0 : c - 1)), 1000);
    return () => clearInterval(timerRef.current);
  }, [cooldown > 0]);  // eslint-disable-line react-hooks/exhaustive-deps

  const startCooldown = (seconds) => {
    const s = Math.max(0, Math.floor(seconds || 0));
    setCooldown(s);
  };

  const validate = () => {
    if (!email) { setError('Email is required'); return false; }
    if (!/\S+@\S+\.\S+/.test(email)) { setError('Enter a valid email'); return false; }
    setError(''); return true;
  };

  const submitRequest = async (chosenReason) => {
    setIsLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, reason: chosenReason }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        // Do not disclose whether an email address has an account. Match the
        // same confirmation state shown for a valid address; the server remains
        // responsible for deciding whether any recovery message can be sent.
        if (data.code === 'account_not_found') {
          setMessage('If an account exists for this email address, recovery instructions will be sent or made available according to the account recovery settings.');
          setLastResult('generic');
          startCooldown(60);
          setSent(true);
          setModalOpen(false);
          return;
        }
        // Rate-limited (or cooldown): show how long to wait, don't fake success.
        if (data.retry_after) {
          startCooldown(data.retry_after);
          throw new Error(data.error || 'Please wait before requesting another link.');
        }
        throw new Error(data.error || 'Something went wrong');
      }
      // Use the mode returned by the request itself. The admin setting may
      // have changed since the page first loaded.
      const actualMode = data.mode === 'manual' ? 'manual' : 'email';
      setMode(actualMode);
      setMessage(data.message || '');
      if (data.expires_hours) setExpiresHours(data.expires_hours);
      if (data.sla_hours) setSlaHours(data.sla_hours);
      // Do not expose whether an address exists, whether email was delivered,
      // or whether the admin fallback was used.
      setLastResult('generic');
      // Begin the resend timer (server tells us the cooldown length).
      startCooldown(data.resend_cooldown ?? 60);
      setSent(true);
      setModalOpen(false);
    } catch (e) {
      setError(e.message || 'Something went wrong');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAutoSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    submitRequest('Forgot Password');
  };

  const backControl = (
    <button type="button" onClick={() => navigate('/login')} aria-label="Back to sign in"
      className="inline-flex h-9 w-9 -ml-1 items-center justify-center rounded-full text-foreground transition hover:bg-muted">
      <ArrowLeft className="h-5 w-5" />
    </button>
  );

  const supportLine = (
    <p className="text-xs text-muted-foreground">
      Need help? Contact support at{' '}
      <a href={`mailto:${supportEmail}`} className="text-primary hover:underline font-medium inline-flex items-center gap-1">
        <Support className="h-3 w-3" /> {supportEmail}
      </a>
    </p>
  );


  if (sent) {
    const sentOk = lastResult === 'sent';
    const genericResult = lastResult === 'generic';
    const maskedEmail = (() => {
      const [local = '', domain = ''] = email.trim().split('@');
      if (!local || !domain) return email;
      const visible = local.length <= 2 ? local[0] : `${local.slice(0, 2)}${'•'.repeat(Math.min(5, local.length - 2))}`;
      return `${visible}@${domain}`;
    })();
    return (
      <AuthShell>
        {backControl}
        <div className="space-y-6 text-center">
          <div className="w-16 h-16 mx-auto rounded-full bg-success/10 flex items-center justify-center">
            <CheckCircle2 className="h-8 w-8 text-success" />
          </div>
          <h1 className="text-2xl font-bold">
            {genericResult ? 'Request received' : sentOk ? 'Check your inbox' : 'Request received'}
          </h1>
          <p className="text-muted-foreground text-sm">
            {genericResult
              ? <span>{message || 'If an account exists for this email address, LearnAfrica will send recovery instructions or make them available through its support process.'}</span>
              : sentOk
                ? <span>{message || 'If an account exists for this address, recovery instructions will be sent or made available through the support process.'}</span>
                : mode === 'manual'
                  ? <span>Your request has been submitted for administrator review. If an account matches this address, the team can assist. Requests are normally reviewed within <strong>{slaHours} hours</strong>.</span>
                  : <span>Automatic email delivery was not completed. If an account matches this address, administrator assistance may be needed. Please contact support if you need help. Manual requests are normally reviewed within <strong>{slaHours} hours</strong>.</span>}
          </p>

          {(sentOk || genericResult) && (
            <div role="note" className="rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-left">
              <p className="text-sm font-semibold text-foreground">Can't find the email?</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                If an account exists and recovery instructions are sent by email, check your Spam or Junk folder too. If you find a LearnAfrica message there, mark it as not spam so future emails reach your inbox.
              </p>
            </div>
          )}
          <div className="rounded-lg bg-muted/50 px-4 py-3 text-left space-y-1">
            <p className="text-xs text-muted-foreground">Email address used</p>
            <p className="text-sm font-semibold break-all">{maskedEmail}</p>
          </div>

          <Button variant="outline" className="w-full h-10" onClick={() => {
            setSent(false);
            setLastResult(null);
            setMessage('');
            setError('');
          }}>
            Use a different email address
          </Button>

          {mode === 'email' && sentOk && (
            <p className="text-xs text-muted-foreground">
              The link is valid for <strong>{expiresHours} {expiresHours === 1 ? 'hour' : 'hours'}</strong>.
              Requesting a new link replaces the old one.
            </p>
          )}

          {mode === 'email' && genericResult && (
            <div className="space-y-3">
              <Button
                variant="outline"
                className="w-full h-11"
                disabled={isLoading || cooldown > 0}
                onClick={() => submitRequest('Forgot Password')}
              >
                {cooldown > 0
                  ? `You can request another in ${formatWait(cooldown)}`
                  : (isLoading ? 'Sending…' : 'Try again')}
              </Button>
              {cooldown > 0 && (
                <p className="text-[11px] text-muted-foreground">
                  You can submit another request after the wait.
                </p>
              )}
            </div>
          )}

          {supportLine}
        </div>
      </AuthShell>
    );
  }

  const emailField = (
    <div className="space-y-2">
      <Label htmlFor="email">Email address</Label>
      <div className="relative">
        <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)}
          placeholder="Enter your email address"
          className="w-full pl-10 pr-4 py-2 border rounded-md bg-background border-input focus:ring-2 focus:ring-primary/20 outline-none" />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );

  // Unknown yet: avoid flashing the wrong UI.
  if (mode === null) {
    return (
      <AuthShell>
        {backControl}
        <div className="py-10 text-center text-sm text-muted-foreground">
          {modeError
            ? 'Unable to load password reset options. Please refresh the page and try again.'
            : 'Loading…'}
        </div>
      </AuthShell>
    );
  }

  // ── Email mode: normal self-service form ──────────────────────────────────
  if (mode === 'email') {
    return (
      <AuthShell>
        {backControl}
        <div className="space-y-6">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold">Forgot password?</h1>
            <p className="text-muted-foreground text-sm">Enter your email and we'll send a reset link.</p>
          </div>
          <form onSubmit={handleAutoSubmit} className="space-y-4">
            {emailField}
            <Button type="submit" className="w-full h-11" disabled={isLoading || cooldown > 0}>
              {cooldown > 0
                ? `Try again in ${formatWait(cooldown)}`
                : (isLoading ? 'Sending…' : 'Send Reset Link')}
            </Button>
          </form>
          {supportLine}
        </div>
      </AuthShell>
    );
  }

  // ── Email OFF: manual request modal ───────────────────────────────────────
  return (
    <AuthShell>
      {backControl}
        <div className="space-y-6">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold">Forgot password?</h1>
          <p className="text-muted-foreground text-sm">
            Automatic reset emails are turned off. Send a request and an administrator
            will send you a reset link within {slaHours} hours.
          </p>
        </div>
        <Button className="w-full h-11 gap-2" onClick={() => { setError(''); setModalOpen(true); }}>
          <LifeBuoy className="h-4 w-4" /> Request a password reset
        </Button>
        {supportLine}

        <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)}>
          <div className="space-y-4">
            <div className="space-y-1">
              <h2 className="text-lg font-bold">Request a password reset</h2>
              <p className="text-xs text-muted-foreground">
                Choose what you need, enter your registered email, and send.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="reason">What do you need?</Label>
              <div className="relative">
                <BrandedSelect id="reason" value={reason} onChange={e => setReason(e.target.value)}
                  className="w-full appearance-none rounded-md border border-input bg-background px-3 py-2 pr-9 text-sm outline-none focus:ring-2 focus:ring-primary/20">
                  {REASONS.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                </BrandedSelect>
              </div>
            </div>

            {emailField}

            <div className="flex gap-3 pt-1">
              <Button variant="outline" className="flex-1" onClick={() => setModalOpen(false)} disabled={isLoading}>
                Cancel
              </Button>
              <Button className="flex-1 gap-2" disabled={isLoading}
                onClick={() => { if (validate()) submitRequest(reason); }}>
                {isLoading ? 'Sending…' : <><Send className="h-4 w-4" /> Send</>}
              </Button>
            </div>
          </div>
        </Modal>
      </div>
    </AuthShell>
  );
}

export default ForgotPasswordPage;
