import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/common/Button';
import { Copy, Check, ArrowLeft } from 'lucide-react';
import ChristmasMessage from '@/components/common/ChristmasMessage';

/**
 * Email clients cannot run clipboard JavaScript. The email CTA therefore
 * opens this page with the six-digit code in the URL fragment (never a query
 * string, so it is not sent in the HTTP request or ordinary server access log).
 * The learner explicitly taps Copy to grant the clipboard gesture.
 */
export default function CopyVerificationCodePage() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(String(window.location.hash || '').replace(/^#/, ''));
    const value = (params.get('code') || '').trim();
    // Accept only the exact six-digit OTP issued by the backend; do not
    // silently strip arbitrary characters from malformed link contents.
    setCode(/^\d{6}$/.test(value) ? value : '');
    // Remove the short-lived OTP from the visible address/history immediately
    // after reading it. The fragment is never sent to the server.
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }, []);
  const [error, setError] = useState('');

  const copyCode = async () => {
    setError('');
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
      } else {
        const field = document.createElement('textarea');
        field.value = code;
        field.setAttribute('readonly', '');
        field.style.position = 'fixed';
        field.style.opacity = '0';
        document.body.appendChild(field);
        field.select();
        const ok = document.execCommand('copy');
        field.remove();
        if (!ok) throw new Error('Clipboard access is unavailable.');
      }
      setCopied(true);
    } catch {
      setError('Copy was blocked by your browser. Select the code above and copy it manually.');
    }
  };

  return (
    <main className="min-h-screen bg-[#eef4f0] px-4 py-10 flex items-center justify-center">
      <section className="w-full max-w-md overflow-hidden rounded-xl border border-[#dbe6df] bg-white shadow-sm">
        <div className="h-1.5 bg-[#d9a93a]" />
        <header className="bg-[#0c3b27] px-6 py-6 text-center">
          <div className="text-3xl font-bold tracking-tight text-white">Learn<span className="text-[#f2c14e]">Africa</span></div>
          <div className="mx-auto mt-2 h-[3px] w-11 rounded bg-[#f2c14e]" />
        </header>
        <ChristmasMessage variant="auth" />
        <div className="px-6 py-8 text-center">
          <h1 className="text-xl font-bold text-[#0c3b27]">Your verification code</h1>
          {code ? (
            <>
              <p className="mt-2 text-sm leading-6 text-slate-600">Copy this code, then return to the LearnAfrica verification screen.</p>
              <div className="mt-6 rounded-md bg-[#f3f5f4] px-3 py-5 font-mono text-3xl font-semibold tracking-[0.35em] text-[#111b16]">{code}</div>
              <Button type="button" onClick={copyCode} className="mt-5 w-full rounded-lg bg-[#14804a] text-white hover:bg-[#0c3b27]">
                {copied ? <><Check className="mr-2 h-4 w-4" />Copied</> : <><Copy className="mr-2 h-4 w-4" />Copy code</>}
              </Button>
              {error && <p role="alert" className="mt-3 text-sm text-rose-600">{error}</p>}
              {copied && <p role="status" className="mt-3 text-sm text-emerald-700">Code copied. Return to the verification screen and paste it.</p>}
            </>
          ) : (
            <p role="alert" className="mt-3 text-sm text-slate-600">This code link is invalid or incomplete. Open the verification email again to use its copy-code link.</p>
          )}
          <button type="button" onClick={() => navigate('/verify-email')} className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#0c3b27] hover:underline">
            <ArrowLeft className="h-4 w-4" /> Return to verification
          </button>
        </div>
        <footer className="bg-[#f1f7f3] px-5 py-4 text-center text-xs leading-6 text-[#52665b]">
          <a href="mailto:support@learnafrica.org" className="font-semibold text-[#14804a]">support@learnafrica.org</a> · © 2026 LearnAfrica
        </footer>
      </section>
    </main>
  );
}
