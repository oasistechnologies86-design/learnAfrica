import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, LockKeyhole, ShieldCheck } from 'lucide-react';
import { VerifySection } from './VerifySection';

export default function VerifyCredentialPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <section className="border-b border-border bg-muted/20">
        <div className="container mx-auto max-w-6xl px-4 py-7 sm:py-9">
          <Link to="/" className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition hover:text-primary">
            <ArrowLeft className="h-4 w-4" /> Back to LearnAfrica
          </Link>
          <div className="relative mt-5 grid items-center gap-5 overflow-hidden rounded-3xl border border-primary/15 bg-card px-5 py-7 shadow-sm sm:px-8 sm:py-9 lg:grid-cols-[1fr_0.95fr] lg:px-10">
            <div className="pointer-events-none absolute -left-20 -top-24 h-72 w-72 rounded-full bg-primary/5 blur-3xl" />
            <div className="relative z-10 max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1.5 text-xs font-bold tracking-wide text-primary">
                <ShieldCheck className="h-3.5 w-3.5" /> VERIFIED LEARNAFRICA CREDENTIALS
              </span>
              <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-[2.7rem]">
                Achievement you can <span className="text-primary">prove.</span>
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
                Confirm that a LearnAfrica certificate or achievement badge is genuine. Every result is checked against our official records, and no account is required.
              </p>
              <a href="#verify-section" className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:-translate-y-0.5 hover:brightness-105">
                Verify a certificate <ArrowRight className="h-4 w-4" />
              </a>
              <div className="mt-5 flex flex-wrap gap-x-6 gap-y-3 text-xs font-medium text-muted-foreground sm:text-sm">
                <span className="inline-flex items-center gap-2"><LockKeyhole className="h-4 w-4 text-primary" /> No sign-in required</span>
                <span className="inline-flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-primary" /> Checked against official records</span>
              </div>
            </div>
            <div className="relative mx-auto flex w-full max-w-[470px] items-center justify-center">
              <div className="absolute inset-8 rounded-full bg-primary/10 blur-2xl" />
              <img src="/verified-certificate-illustration.svg" alt="A LearnAfrica graduate proudly holding a verified certificate" className="relative z-10 h-auto w-full drop-shadow-sm" />
            </div>
          </div>
        </div>
      </section>

      <section className="container mx-auto max-w-6xl px-4 py-9 sm:py-12">
        <VerifySection />
        <div className="mx-auto mt-8 flex max-w-3xl flex-col items-center justify-center gap-3 text-center text-xs text-muted-foreground sm:flex-row">
          <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary" /> Official LearnAfrica verification</span>
          <span className="hidden h-1 w-1 rounded-full bg-border sm:block" />
          <span>Only relevant credential details are displayed</span>
          <Link to="/courses" className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">Browse courses <ArrowRight className="h-3.5 w-3.5" /></Link>
        </div>
      </section>
    </main>
  );
}
