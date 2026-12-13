import PublicPageBackButton from '@/components/common/PublicPageBackButton';
import { VerifySection } from './VerifySection';

export default function VerifyCredentialPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <section className="relative overflow-hidden bg-gradient-to-br from-primary/10 via-background to-muted/25">
        <div className="container mx-auto max-w-5xl px-4 pt-1 sm:px-6"><PublicPageBackButton /></div>
        <div className="container mx-auto max-w-5xl px-3 pb-2 pt-1 sm:px-6 sm:pb-3 sm:pt-2">
          <div className="grid min-w-0 items-center gap-5 rounded-3xl bg-primary/[0.06] px-4 py-5 sm:px-8 sm:py-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,190px)]">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Credential registry</p>
              <h1 className="mt-2 max-w-[17ch] text-[clamp(1.8rem,4.8vw,2.5rem)] font-extrabold leading-[1.12] tracking-tight">Verify a LearnAfrica credential</h1>
              <p className="mt-3 max-w-xl text-sm leading-7 text-muted-foreground sm:text-base">Check the authenticity of a certificate or achievement badge using its unique ID.</p>
            </div>
            <img src="/verified-certificate-illustration.webp" alt="A learner checking a certificate against a verification record" className="mx-auto h-auto w-full max-w-[min(42vw,150px)] object-contain transition-transform duration-500 ease-out hover:-translate-y-1 hover:scale-[1.04] motion-reduce:transition-none" loading="eager" decoding="async" />
          </div>
        </div>
      </section>
      <section className="container mx-auto max-w-5xl px-4 pb-6 pt-2 sm:px-6 sm:pb-8 sm:pt-3"><VerifySection /></section>
    </main>
  );
}
