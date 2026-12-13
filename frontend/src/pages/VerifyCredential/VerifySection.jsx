import { useState, useEffect, useCallback } from 'react';
import {
  Search, XCircle, CheckCircle2, Loader2,
} from 'lucide-react';
import { Button } from '@/components/common/Button';
import { cn } from '@/lib/utils';
import { API_BASE } from '@/lib/api';
import { useOnScreen } from '@/lib/useOnScreen';

export function VerifySection() {
  const [credId, setCredId] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [sectionRef] = useOnScreen({ threshold: 0.2 });

  const runVerify = useCallback(async (raw) => {
    const normalized = raw.replace(/\\s+/g, '').toUpperCase();
    if (!normalized) return;
    setCredId(normalized);
    setLoading(true);
    setResult(null);
    setSearched(false);
    try {
      const res = await fetch(`${API_BASE}/api/verify?id=${encodeURIComponent(normalized)}`);
      const data = await res.json();
      setResult(data);
    } catch {
      setResult({ valid: false, message: 'Verification service unavailable.' });
    }
    setLoading(false);
    setSearched(true);
  }, []);

  const handleVerify = (e) => {
    e.preventDefault();
    runVerify(credId);
  };

  useEffect(() => {
    const readId = () => {
      const params = new URLSearchParams(window.location.search);
      return params.get('id')
        || new URLSearchParams(window.location.hash.split('?')[1] || '').get('id');
    };
    const apply = () => {
      const prefill = readId();
      if (!prefill) return;
      runVerify(prefill);
      setTimeout(() => sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    };
    apply();
    window.addEventListener('hashchange', apply);
    return () => window.removeEventListener('hashchange', apply);
  }, [runVerify, sectionRef]);

  const fmt = (s) => {
    if (!s) return '—';
    try { return new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); }
    catch { return s; }
  };

  return (
    <section id="verify-section" ref={sectionRef} className="scroll-mt-24">
      <div className="mx-auto w-full min-w-0">
        <div className="min-w-0 rounded-2xl border border-border/60 bg-card/55 p-4 shadow-sm shadow-black/[0.025] sm:rounded-3xl sm:p-6 lg:p-7">
          <form onSubmit={handleVerify} className="space-y-4">
            <div className="space-y-1.5">
              <h2 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">Enter your credential ID</h2>
              <p className="text-sm leading-6 text-muted-foreground">Use the ID printed on the certificate or badge.</p>
              <p className="text-sm leading-6 text-muted-foreground">You can also scan the QR code printed on your LearnAfrica certificate with your phone camera. It opens this page and verifies the credential automatically.</p>
            </div>
            <label htmlFor="credential-id" className="sr-only">Certificate or badge ID</label>
            <div className="relative isolate overflow-hidden rounded-xl p-[1.5px] shadow-[0_0_14px_color-mix(in_oklab,var(--primary)_16%,transparent)] transition-shadow duration-200 before:absolute before:inset-[-150%] before:animate-[spin_3.5s_linear_infinite] before:bg-[conic-gradient(from_0deg,transparent_0deg,transparent_285deg,var(--primary)_325deg,transparent_360deg)] before:opacity-90 before:content-[''] focus-within:shadow-[0_0_22px_color-mix(in_oklab,var(--primary)_30%,transparent)]">
              <input
                id="credential-id"
                type="text"
                value={credId}
                onChange={e => { setCredId(e.target.value); setSearched(false); setResult(null); }}
                placeholder="e.g. LA-CERT-ABCD-123456"
                autoComplete="off"
                className="relative z-10 h-14 w-full rounded-[10px] border-0 bg-background px-4 text-base text-foreground outline-none ring-0 transition-colors placeholder:text-muted-foreground/65 focus:outline-none focus:ring-0 sm:h-15 sm:px-5 sm:text-lg"
              />
            </div>
            <Button type="submit" disabled={loading || !credId.trim()} className="h-12 w-full gap-2 rounded-xl px-6 text-sm font-semibold shadow-sm sm:h-14 sm:text-base">
              {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5" />}
              {loading ? 'Checking credential...' : 'Verify credential'}
            </Button>
          </form>

          {searched && result && (
            <div className={cn(
              'mt-5 rounded-2xl border p-4 sm:p-5 animate-in fade-in slide-in-from-bottom-2',
              result.valid ? 'bg-success/5 border-success/30' : 'bg-destructive/5 border-destructive/30'
            )}>
              {result.valid ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-success/10">
                      <CheckCircle2 className="h-5 w-5 text-success" />
                    </div>
                    <div>
                      <p className="font-bold text-success">Valid {result.type === 'certificate' ? 'Certificate' : 'Badge'}</p>
                      <p className="break-all font-mono text-xs text-muted-foreground">{result.id}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 border-t border-border/50 pt-3 sm:grid-cols-2">
                    <div><p className="text-[10px] font-bold uppercase text-muted-foreground">Holder</p><p className="mt-0.5 break-words font-semibold">{result.holder}</p></div>
                    {result.type === 'certificate' && <>
                      <div><p className="text-[10px] font-bold uppercase text-muted-foreground">Course</p><p className="mt-0.5 break-words font-semibold">{result.course}</p></div>
                      <div><p className="text-[10px] font-bold uppercase text-muted-foreground">Course Delivery</p><p className="mt-0.5 break-words font-semibold">{result.delivery || 'Instructor-led'}</p></div>
                    </>}
                    {result.type === 'badge' && <div><p className="text-[10px] font-bold uppercase text-muted-foreground">Achievement</p><p className="mt-0.5 break-words font-semibold">{result.badge}</p></div>}
                    <div><p className="text-[10px] font-bold uppercase text-muted-foreground">Issued</p><p className="mt-0.5 break-words font-semibold">{fmt(result.issued_at)}</p></div>
                  </div>
                  <p className="pt-1 text-xs text-muted-foreground">This {result.type} was issued by LearnAfrica and is authentic.</p>
                </div>
              ) : (
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-destructive/10">
                    <XCircle className="h-5 w-5 text-destructive" />
                  </div>
                  <div>
                    <p className="font-bold text-destructive">{result.revoked ? 'Credential Revoked' : 'Credential Not Found'}</p>
                    <p className="mt-0.5 break-words text-sm text-muted-foreground">{result.message || 'This ID does not match any issued certificate or badge.'}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="mt-6 grid gap-x-8 gap-y-5 border-t border-border/60 pt-5 sm:grid-cols-2 sm:pt-6">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Where to find your ID</h3>
            <p className="mt-1.5 text-sm leading-6 text-muted-foreground">Open your LearnAfrica certificate or achievement badge. Its credential ID is printed on the document.</p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">What a valid result means</h3>
            <p className="mt-1.5 text-sm leading-6 text-muted-foreground">A valid result confirms that the credential was issued by LearnAfrica and matches our verification records.</p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">If your ID is not recognised</h3>
            <p className="mt-1.5 text-sm leading-6 text-muted-foreground">Check that you entered the full ID correctly, then try again. If the problem continues, contact LearnAfrica support.</p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Need help?</h3>
            <p className="mt-1.5 text-sm leading-6 text-muted-foreground">If you still cannot verify your credential, reach out to LearnAfrica support for assistance.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
