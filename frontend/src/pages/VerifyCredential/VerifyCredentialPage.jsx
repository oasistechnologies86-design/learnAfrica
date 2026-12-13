import PublicPageBackButton from '@/components/common/PublicPageBackButton';
import { VerifySection } from './VerifySection';

export default function VerifyCredentialPage() {
  return (
    <main className="min-h-screen overflow-x-clip bg-background text-foreground">
      <div className="mx-auto w-full max-w-6xl px-4 pb-12 pt-3 sm:px-6 sm:pt-5 lg:px-8 lg:pb-16">
        <div className="mb-5 flex min-h-10 items-center sm:mb-7">
          <PublicPageBackButton />
          <span className="ml-2 text-sm font-medium text-muted-foreground">Back</span>
        </div>

        <section className="grid items-center gap-5 sm:gap-7 md:grid-cols-[minmax(0,1.1fr)_minmax(250px,0.9fr)] md:gap-8 lg:gap-12">
          <div className="order-2 min-w-0 md:order-1">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-primary sm:text-sm">
              <span className="h-2 w-2 rounded-full bg-primary" />
              LearnAfrica · Official credential verification
            </p>
            <h1 className="mt-3 max-w-[17ch] text-[clamp(2.15rem,5.5vw,4rem)] font-extrabold leading-[1.04] tracking-[-0.05em] text-foreground">
              Every achievement deserves to be trusted.
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-7 text-muted-foreground sm:text-base sm:leading-8">
              Check that a LearnAfrica certificate or achievement badge is genuine. Verify the credential directly against the official LearnAfrica registry using its unique ID.
            </p>
            <a
              href="#verify-section"
              className="mt-6 inline-flex min-h-12 items-center justify-center rounded-xl bg-primary px-6 py-3 text-sm font-bold text-primary-foreground shadow-md shadow-primary/20 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              Verify a credential
            </a>
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-muted-foreground sm:text-sm">
              <span className="inline-flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-primary" /> Certificates</span>
              <span className="inline-flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-primary" /> Achievement badges</span>
            </div>
          </div>

          <div className="order-1 flex min-w-0 items-center justify-center md:order-2">
            <img
              src="/verified-certificate-illustration.webp"
              alt="A learner proudly holding a certificate beside a verified credential"
              className="h-auto w-full max-w-[260px] object-contain drop-shadow-[0_18px_24px_rgba(22,101,52,0.12)] sm:max-w-[310px] md:max-w-[360px] lg:max-w-[400px]"
              loading="eager"
              decoding="async"
            />
          </div>
        </section>

        <section className="mx-auto mt-9 w-full max-w-4xl scroll-mt-6 sm:mt-12 lg:mt-14" aria-labelledby="verification-heading">
          <div className="mb-5 text-center sm:mb-7">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary sm:text-sm">Quick and official check</p>
            <h2 id="verification-heading" className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
              Verify a certificate or badge
            </h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
              Enter the credential ID printed on the document. We’ll look up its official record for you.
            </p>
          </div>
          <VerifySection />
        </section>
      </div>
    </main>
  );
}
