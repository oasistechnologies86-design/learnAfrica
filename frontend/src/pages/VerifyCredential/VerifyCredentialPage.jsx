import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { VerifySection } from './VerifySection';

export default function VerifyCredentialPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <section className="border-b border-border bg-muted/20">
        <div className="container mx-auto max-w-6xl px-4 py-5 sm:py-6">
          <Link to="/" className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition hover:text-primary">
            <ArrowLeft className="h-4 w-4" /> Back to LearnAfrica
          </Link>
          <div className="mt-4 grid items-center gap-3 rounded-2xl border border-primary/15 bg-card px-5 py-4 sm:grid-cols-[1fr_auto] sm:px-7">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                Verify a <span className="text-primary">certificate.</span>
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Enter the certificate or badge ID below to confirm it is genuine.
              </p>
            </div>
            <img src="/verified-certificate-illustration.svg" alt="A learner holding a certificate" className="mx-auto h-auto w-full max-w-[170px] sm:mx-0 sm:w-[170px]" />
          </div>
        </div>
      </section>

      <section className="container mx-auto max-w-6xl px-4 py-5 sm:py-7">
        <VerifySection />
      </section>
    </main>
  );
}
