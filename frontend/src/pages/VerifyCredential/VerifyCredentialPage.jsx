import PublicPageBackButton from '@/components/common/PublicPageBackButton';
import { VerifySection } from './VerifySection';

export default function VerifyCredentialPage() {
  return (
    <main className="min-h-screen overflow-x-clip bg-background text-foreground">
      <div className="mx-auto w-full max-w-5xl px-4 pb-12 pt-3 sm:px-6 sm:pt-5 lg:px-8 lg:pb-16">
        <div className="mb-4 flex min-h-10 items-center sm:mb-6">
          <PublicPageBackButton />
        </div>

        <section className="grid items-center gap-5 sm:gap-7 md:grid-cols-[minmax(0,1fr)_minmax(240px,0.82fr)] md:gap-10 lg:gap-14">
          <div className="order-2 min-w-0 md:order-1">
            <h1 className="max-w-[16ch] text-[clamp(2.25rem,5vw,3.75rem)] font-bold leading-[1.08] tracking-[-0.045em] text-foreground">
              Verify a certificate
            </h1>
            <p className="mt-4 max-w-lg text-sm leading-7 text-muted-foreground sm:text-base sm:leading-8">
              Confirm that a certificate or achievement badge issued by LearnAfrica is genuine.
            </p>
          </div>

          <div className="order-1 flex min-w-0 items-center justify-center md:order-2">
            <img
              src="/verified-certificate-illustration.webp"
              alt="A learner holding a verified certificate"
              className="h-auto w-full max-w-[220px] object-contain drop-shadow-[0_12px_20px_rgba(0,0,0,0.10)] dark:brightness-[1.12] dark:contrast-[1.12] dark:saturate-[1.08] dark:drop-shadow-[0_12px_22px_rgba(0,0,0,0.38)] sm:max-w-[260px] md:max-w-[290px] lg:max-w-[300px]"
              loading="eager"
              decoding="async"
            />
          </div>
        </section>

        <section className="mx-auto mt-7 w-full max-w-2xl scroll-mt-6 sm:mt-10 lg:mt-12" aria-label="Credential verification">
          <VerifySection />
        </section>
      </div>
    </main>
  );
}
