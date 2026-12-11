import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, UsersRound } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { CommentsSection } from './CommunitySection';

export default function CommunityPage() {
  const { user, isAuthenticated } = useAuth();

  return (
    <main className="bg-background text-foreground">
      <section className="border-b border-border bg-muted/20">
        <div className="container mx-auto max-w-6xl px-4 py-6 sm:py-8">
          <div className="grid items-center gap-4 rounded-3xl border border-primary/15 bg-card px-5 py-5 shadow-sm sm:px-8 sm:py-6 lg:grid-cols-[1fr_0.72fr]">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-primary">
                <UsersRound className="h-4 w-4" /> LearnAfrica Community
              </div>
              <h1 className="mt-2 text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">
                Learn better, <span className="text-primary">together.</span>
              </h1>
              <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                Ask questions, share ideas and connect with fellow learners.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <a href="#community-discussion" className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:brightness-105">
                  Join the discussion <ArrowRight className="h-4 w-4" />
                </a>
                <Link to="/courses" className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-background px-4 text-sm font-semibold transition hover:border-primary/40 hover:bg-primary/5">
                  <BookOpen className="h-4 w-4 text-primary" /> Browse courses
                </Link>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                {isAuthenticated ? 'You are signed in and can join the conversation.' : 'Sign in to take part in discussions.'}
              </p>
            </div>
            <div className="mx-auto flex w-full max-w-[340px] items-center justify-center">
              <img src="/community-learners-illustration.svg" alt="Two learners sharing ideas while studying together" className="h-auto w-full" />
            </div>
          </div>
        </div>
      </section>

      <section className="container mx-auto max-w-6xl px-4 py-7 sm:py-9">
        <div className="mb-5">
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">Community discussion</h2>
          <p className="mt-1 text-sm text-muted-foreground">Questions, ideas and updates from LearnAfrica learners.</p>
        </div>
      </section>
      <div id="community-discussion" className="scroll-mt-24 border-t border-border">
        <CommentsSection user={user} isAuthenticated={isAuthenticated} />
      </div>
    </main>
  );
}
