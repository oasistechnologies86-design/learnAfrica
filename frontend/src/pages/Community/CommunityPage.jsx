import { ArrowRight, UsersRound } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { CommentsSection } from './CommunitySection';
import PublicPageBackButton from '@/components/common/PublicPageBackButton';

export default function CommunityPage() {
  const { user, isAuthenticated } = useAuth();

  return (
    <main className="bg-background text-foreground">
      <div className="container mx-auto max-w-6xl px-4 pt-4 sm:px-6"><PublicPageBackButton /></div>
      <section className="relative overflow-hidden bg-gradient-to-br from-primary/10 via-background to-muted/25">
        <div className="container mx-auto grid max-w-6xl items-center gap-7 px-4 py-8 sm:px-6 sm:py-12 lg:grid-cols-[1fr_0.9fr] lg:gap-10">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-primary"><UsersRound className="h-4 w-4" /> Student forum</div>
            <h1 className="mt-3 max-w-[15ch] text-[clamp(2rem,5vw,2.75rem)] font-extrabold leading-[1.12] tracking-tight">Learn better, <span className="text-primary">together.</span></h1>
            <p className="mt-3 max-w-lg text-sm leading-7 text-muted-foreground sm:text-base">
              Ask course questions, share study notes and exchange ideas with fellow learners across LearnAfrica.
            </p>
            <a href="#community-discussion" className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:brightness-105">
              Start a discussion <ArrowRight className="h-4 w-4" />
            </a>
          </div>
          <div className="mx-auto flex w-full max-w-[min(100%,360px)] items-center justify-center rounded-3xl border border-white/70 bg-white p-2 shadow-[0_18px_45px_-24px_rgba(15,80,42,0.35)] sm:max-w-[400px] sm:p-3">
            <img src="/community-learners-illustration.svg" alt="Three LearnAfrica learners collaborating around a laptop" className="h-auto w-full object-contain" loading="eager" decoding="async" />
          </div>
        </div>
      </section>
      <div id="community-discussion" className="scroll-mt-24">
        <CommentsSection user={user} isAuthenticated={isAuthenticated} />
      </div>
    </main>
  );
}
