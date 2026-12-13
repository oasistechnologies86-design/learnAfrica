import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { VerifySection } from './VerifySection';

export default function VerifyCredentialPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <section className="relative overflow-hidden bg-gradient-to-br from-primary/10 via-background to-muted/25">
        <div className="container mx-auto max-w-5xl px-4 pb-8 pt-5 sm:px-6 sm:pb-10 sm:pt-6">
          <Link to="/" className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition hover:text-primary"><ArrowLeft className="h-4 w-4" /> Back to LearnAfrica</Link>
          <div className="mt-7 grid items-center gap-5 rounded-3xl bg-primary/[0.06] px-5 py-6 sm:px-8 sm:py-8 lg:grid-cols-[1fr_250px]">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Credential registry</p>
              <h1 className="mt-2 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">Verify a LearnAfrica credential</h1>
              <p className="mt-3 max-w-xl text-sm leading-7 text-muted-foreground sm:text-base">Check the authenticity of a certificate or achievement badge using its unique ID.</p>
            </div>
            <img src="/verified-certificate-illustration.webp" alt="A learner checking a certificate against a verification record" className="mx-auto h-auto w-full max-w-[230px] object-contain" loading="eager" decoding="async" />
          </div>
        </div>
      </section>
      <section className="container mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12"><VerifySection /></section>
    </main>
  );
}
