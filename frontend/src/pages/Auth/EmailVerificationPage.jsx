import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Button } from '@/components/common/Button';
import { AuthCard } from '@/components/auth/AuthCard';
import { API_BASE } from '@/lib/api';
import { Mail, ArrowRight, RefreshCcw, LifeBuoy } from 'lucide-react';

function formatWait(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  if (s >= 60) {
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${String(rem).padStart(2, '0')}`;
  }
  return `0:${String(s).padStart(2, '0')}`;
}

/** Real email OTP flow styled as the supplied six-cell verification screen. */
export default function EmailVerificationPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const email = location.state?.email || '';

  const [code, setCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [supportEmail, setSupportEmail] = useState('support@learnafrica.com');
  const timerRef = useRef(null);
  const codeRefs = useRef([]);

  useEffect(() => {
    if (!email) navigate('/signup', { replace: true });
  }, [email, navigate]);

  useEffect(() => {
    fetch(`${API_BASE}/api/site/footer`)
      .then(r => (r.ok ? r.json() : null))
      .then(d => { if (d?.email) setSupportEmail(d.email); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    timerRef.current = setInterval(() => setCooldown(c => (c <= 1 ? 0 : c - 1)), 1000);
    return () => clearInterval(timerRef.current);
  }, [cooldown > 0]);

  const updateDigit = (index, raw) => {
    const digits = String(raw || '').replace(/\\D/g, '');
    if (digits.length > 1) {
      const next = code.split('');
      digits.slice(0, 6 - index).split('').forEach((digit, offset) => { next[index + offset] = digit; });
      const value = next.join('').slice(0, 6);
      setCode(value);
      codeRefs.current[Math.min(index + digits.length, 5)]?.focus();
      return;
    }
    const next = code.split('');
    next[index] = digits;
    const value = next.join('').slice(0, 6);
    setCode(value);
    if (digits && index < 5) codeRefs.current[index + 1]?.focus();
  };

  const handleCodeKeyDown = (index, event) => {
    if (event.key === 'Backspace' && !code[index] && index > 0) {
      codeRefs.current[index - 1]?.focus();
    }
    if (event.key === 'ArrowLeft' && index > 0) codeRefs.current[index - 1]?.focus();
    if (event.key === 'ArrowRight' && index < 5) codeRefs.current[index + 1]?.focus();
  };

  const handlePaste = (event) => {
    const digits = (event.clipboardData?.getData('text') || '').replace(/\\D/g, '').slice(0, 6);
    if (!digits) return;
    event.preventDefault();
    setCode(digits);
    codeRefs.current[Math.min(digits.length, 5)]?.focus();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setInfo('');
    const clean = (code || '').replace(/\\D/g, '');
    if (clean.length !== 6) {
      setError('Please enter the 6-digit code sent to your email.');
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setError('You appear to be offline. Please check your internet and try again.');
      return;
    }

    setIsLoading(true);
    try {
      const r = await fetch(`${API_BASE}/api/auth/verify-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code: clean }),
      });
      const data = await r.json();
      if (!r.ok) {
        setError(data.error || 'Verification failed. Please try again.');
      } else {
        if (data.token) {
          sessionStorage.setItem('auth_token', data.token);
          window.location.href = '/dashboard';
        } else {
          setInfo('Verified! You can now log in.');
          setTimeout(() => navigate('/login', { replace: true }), 1200);
        }
      }
    } catch (err) {
      setError('Could not reach the server. Please check your internet and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    setError(''); setInfo(''); setResending(true);
    try {
      const r = await fetch(`${API_BASE}/api/auth/send-verification-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await r.json();
      if (!r.ok) {
        if (data.retry_after) setCooldown(Math.floor(data.retry_after));
        setError(data.error || 'Failed to resend code.');
      } else {
        setCooldown(Math.floor(data.resend_cooldown ?? 60));
        setCode('');
        codeRefs.current[0]?.focus();
        setInfo('A new code has been sent to your email. The previous code no longer works.');
      }
    } catch (err) {
      setError('Could not reach the server. Please try again.');
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthCard view="verify" onSwitch={() => navigate('/signup')}>
      <div className="w-full space-y-5">
        <button type="button" onClick={() => navigate('/signup')} aria-label="Back to sign up"
          className="inline-flex h-8 w-8 -ml-1 items-center justify-center rounded-full text-foreground transition hover:bg-muted">
          <ArrowRight className="h-5 w-5 rotate-180" />
        </button>

        <div className="space-y-2">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#16A34A] text-white shadow-sm">
            <Mail className="h-6 w-6" />
          </div>
          <h1 className="text-[20px] font-extrabold tracking-tight">Verify Your Email Address</h1>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Enter the 6-digit verification code sent to <strong className="text-foreground break-all">{email || 'your registered email address'}</strong>. You can also paste all 6 digits directly.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-6 gap-2" onPaste={handlePaste}>
            {Array.from({ length: 6 }, (_, index) => (
              <input
                key={index}
                ref={node => { codeRefs.current[index] = node; }}
                type="text"
                inputMode="numeric"
                autoComplete={index === 0 ? 'one-time-code' : 'off'}
                maxLength={1}
                value={code[index] || ''}
                onChange={event => updateDigit(index, event.target.value)}
                onKeyDown={event => handleCodeKeyDown(index, event)}
                aria-label={`Verification digit ${index + 1}`}
                className={`h-12 min-w-0 rounded-xl border-2 text-center text-base font-extrabold text-foreground outline-none transition focus:border-[#F59E0B] ${code[index] ? 'border-[#16A34A] bg-card' : 'border-border bg-card'}`}
              />
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-muted-foreground">
              {cooldown > 0 ? `Resend code in ${formatWait(cooldown)}` : 'You can request a new code now'}
            </span>
            <button type="button" onClick={handleResend} disabled={resending || cooldown > 0}
              className="shrink-0 font-bold text-primary hover:underline disabled:cursor-not-allowed disabled:opacity-50">
              {resending ? 'Sending…' : 'Resend code'}
            </button>
          </div>

          {error && <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-600 dark:text-rose-400">{error}</div>}
          {info && <div role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-400">{info}</div>}

          <Button type="submit" className="w-full h-12 rounded-xl gap-2" disabled={isLoading || code.replace(/\\D/g, '').length !== 6}>
            {isLoading ? 'Verifying…' : <>Verify &amp; Activate Account <ArrowRight className="h-4 w-4" /></>}
          </Button>
        </form>

        <div className="border-t border-border pt-4 text-xs text-muted-foreground">
          <p className="flex items-center gap-1.5">
            <LifeBuoy className="h-3.5 w-3.5" /> Need help? Contact support at{' '}
            <a href={`mailto:${supportEmail}`} className="font-semibold text-primary hover:underline">{supportEmail}</a>
          </p>
          <p className="mt-2">Wrong email? <Link to="/signup" className="font-semibold text-primary hover:underline">Start over</Link></p>
        </div>
      </div>
    </AuthCard>
  );
}
