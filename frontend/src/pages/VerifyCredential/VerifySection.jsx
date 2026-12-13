import { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck, Search, XCircle, CheckCircle2, Loader2, ChevronDown,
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
    <section id="verify-section" ref={sectionRef} className="scroll-mt-24 py-0">
      <div className="mx-auto w-full min-w-0 max-w-3xl">
        <div className="min-w-0 rounded-2xl border border-border/70 bg-card p-4 shadow-[0_12px_40px_-28px_hsl(var(--foreground)/0.25)] sm:rounded-3xl sm:p-7 lg:p-8">
          <form onSubmit={handleVerify} className="space-y-3">
            <div className="space-y-1.5">
              <h3 className="break-words text-lg font-bold text-foreground sm:text-xl">Enter Your Badge or Certificate ID</h3>
              <p className="text-sm leading-6 text-muted-foreground">Enter the unique ID printed on your LearnAfrica badge or certificate to verify its authenticity.</p>
            </div>
            <label htmlFor="credential-id" className="sr-only">Certificate or badge ID</label>
            <input
              id="credential-id"
              type="text"
              value={credId}
              onChange={e => { setCredId(e.target.value); setSearched(false); setResult(null); }}
              placeholder="e.g. LA-CERT-ABCD-123456"
              autoComplete="off"
              className="h-14 w-full rounded-xl border border-primary/50 bg-card px-4 text-base outline-none shadow-[0_0_0_1px_hsl(var(--primary)/0.10),0_0_14px_hsl(var(--primary)/0.16)] transition-all duration-200 placeholder:text-muted-foreground/65 hover:border-primary/75 hover:shadow-[0_0_0_1px_hsl(var(--primary)/0.18),0_0_18px_hsl(var(--primary)/0.22)] focus:border-primary focus:shadow-[0_0_0_2px_hsl(var(--primary)/0.20),0_0_22px_hsl(var(--primary)/0.30)] focus:ring-4 focus:ring-primary/15 sm:h-16 sm:px-5 sm:text-lg"
            />
            <Button type="submit" disabled={loading || !credId.trim()} className="h-12 w-full gap-2 rounded-xl px-6 text-sm font-semibold sm:h-14 sm:text-base">
              {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5" />}
              {loading ? 'Checking credential...' : 'Verify credential'}
            </Button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="text-xs leading-5 text-muted-foreground">Enter the ID exactly as it appears on the credential.</p>
            <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary"><ShieldCheck className="h-3.5 w-3.5" /> Registry lookup</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>Example format:</span>
            <code className="rounded-md bg-background px-2.5 py-1.5 font-mono text-foreground">LA-CERT-ABCD-123456</code>
          </div>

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

        <details className="group mt-4 border-t border-border/60 pt-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg py-2 text-sm font-semibold text-foreground transition hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <span>How credential verification works</span>
            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
          </summary>
          <ol className="grid gap-3 pb-2 pt-3 text-sm text-muted-foreground sm:grid-cols-3">
            <li className="flex gap-2"><span className="font-bold text-primary">01</span><span>Enter the certificate or badge ID exactly as issued.</span></li>
            <li className="flex gap-2"><span className="font-bold text-primary">02</span><span>LearnAfrica checks the ID against its credential registry.</span></li>
            <li className="flex gap-2"><span className="font-bold text-primary">03</span><span>Review the matching credential details or the reason it could not be verified.</span></li>
          </ol>
        </details>
      </div>
    </section>
  );
}
