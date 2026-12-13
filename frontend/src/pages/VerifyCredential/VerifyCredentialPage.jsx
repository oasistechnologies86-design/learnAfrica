import PublicPageBackButton from '@/components/common/PublicPageBackButton';
import { VerifySection } from './VerifySection';

export default function VerifyCredentialPage() {
  return (
    <main className="min-h-screen overflow-x-clip bg-background text-foreground">
      <div className="pointer-events-none fixed inset-x-0 top-0 -z-0 h-[28rem] bg-[radial-gradient(ellipse_at_top,hsl(var(--primary)/0.10),transparent_68%)]" />
      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-10 pt-3 sm:px-6 sm:pt-5 lg:px-8 lg:pb-14">
        <div className="mb-4 flex min-h-10 items-center sm:mb-6">
          <PublicPageBackButton />
          <span className="ml-2 text-sm font-medium text-muted-foreground">Back</span>
        </div>

        <section className="relative isolate overflow-hidden rounded-[1.75rem] border border-border/70 bg-card shadow-[0_18px_60px_-34px_hsl(var(--foreground)/0.24)] sm:rounded-[2rem]">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary/40 via-primary to-primary/35" />
          <div className="grid items-center gap-7 px-5 py-7 sm:px-8 sm:py-9 md:gap-8 md:px-10 lg:grid-cols-[minmax(0,1fr)_minmax(230px,300px)] lg:gap-12 lg:px-14 lg:py-12">
            <div className="min-w-0">
              <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-primary sm:text-xs">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary shadow-[0_0_0_3px_hsl(var(--primary)/0.13)]" />
                LearnAfrica · Credential registry
              </div>
              <h1 className="mt-5 max-w-[15ch] text-[clamp(2rem,5vw,3.35rem)] font-extrabold leading-[1.08] tracking-[-0.045em] text-foreground">
                Verify a LearnAfrica credential
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base sm:leading-8">
                Confirm the authenticity of a LearnAfrica certificate or achievement badge. Enter its unique ID to check the official credential record.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-muted-foreground sm:text-sm">
                <span className="inline-flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-primary" /> Official registry check</span>
                <span className="inline-flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-primary/60" /> Certificates and badges</span>
              </div>
            </div>

            <div className="mx-auto flex aspect-[1.55/1] w-full max-w-[320px] items-center justify-center overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-50 px-5 py-3 shadow-inner dark:border-slate-200 dark:bg-slate-100 sm:aspect-[1.5/1] lg:aspect-square lg:max-w-[280px]">
              <img
                src="/verified-certificate-illustration.webp"
                alt="A learner holding a certificate beside a verified credential record"
                className="h-auto max-h-full w-full max-w-[250px] object-contain"
                loading="eager"
                decoding="async"
              />
            </div>
          </div>
        </section>

        <section className="mx-auto mt-7 w-full max-w-4xl sm:mt-9 lg:mt-10">
          <div className="mb-4 max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Check a credential</p>
            <h2 className="mt-2 text-xl font-bold tracking-tight sm:text-2xl">Search the LearnAfrica registry</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground sm:text-base">Use the ID shown on the certificate or badge. The matching record will appear below.</p>
          </div>
          <VerifySection />
        </section>
      </div>
    </main>
  );
}
