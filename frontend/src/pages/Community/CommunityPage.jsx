import { ArrowRight, UsersRound } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { CommentsSection } from './CommunitySection';
import PublicPageBackButton from '@/components/common/PublicPageBackButton';
import { StudentIllustration } from '@/components/auth/AuthCard';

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
          <div className="mx-auto flex w-full max-w-[min(100%,300px)] items-center justify-center sm:max-w-[340px]">
            <StudentIllustration className="h-auto w-full max-w-[300px] drop-shadow-[0_14px_24px_rgba(22,101,52,0.10)] sm:max-w-[340px]" />
          </div>
        </div>
      </section>
      <div id="community-discussion" className="scroll-mt-24">
        <CommentsSection user={user} isAuthenticated={isAuthenticated} />
      </div>
    </main>
  );
}
