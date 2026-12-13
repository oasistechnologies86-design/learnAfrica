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
        <div className="container mx-auto grid max-w-6xl items-center gap-5 px-4 py-9 sm:px-6 sm:py-12 lg:grid-cols-[1fr_0.72fr]">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-primary"><UsersRound className="h-4 w-4" /> Student forum</div>
            <h1 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">Learn better, <span className="text-primary">together.</span></h1>
            <p className="mt-3 max-w-lg text-sm leading-7 text-muted-foreground sm:text-base">
              Ask course questions, share study notes and exchange ideas with fellow learners across LearnAfrica.
            </p>
            <a href="#community-discussion" className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:brightness-105">
              Start a discussion <ArrowRight className="h-4 w-4" />
            </a>
          </div>
          <div className="mx-auto flex w-full max-w-[220px] items-center justify-center sm:max-w-[250px] group">
            <img src="/community-learners-illustration.webp" alt="Two learners collaborating around a shared study document" className="h-auto w-full object-contain transition-transform duration-500 ease-out group-hover:-translate-y-1 group-hover:scale-[1.04] motion-reduce:transition-none" loading="eager" decoding="async" />
          </div>
        </div>
      </section>
      <div id="community-discussion" className="scroll-mt-24">
        <CommentsSection user={user} isAuthenticated={isAuthenticated} />
      </div>
    </main>
  );
}
