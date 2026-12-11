import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, MessageCircle, ShieldCheck, UsersRound } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { CommentsSection } from './CommunitySection';

const communityValues = [
  { icon: MessageCircle, title: 'Ask questions', text: 'Get help, share what you are learning, and hear how others approach a challenge.' },
  { icon: UsersRound, title: 'Share what works', text: 'Pass on useful resources, ideas, and lessons from your own experience.' },
  { icon: ShieldCheck, title: 'Keep it respectful', text: 'Help make the space welcoming, useful, and safe for everyone.' },
];

export default function CommunityPage() {
  const { user, isAuthenticated } = useAuth();

  return (
    <main className="bg-background text-foreground">
      <section className="border-b border-border bg-muted/20">
        <div className="container mx-auto max-w-6xl px-4 py-7 sm:py-10">
          <div className="relative grid items-center gap-5 overflow-hidden rounded-3xl border border-primary/15 bg-card px-5 py-7 shadow-sm sm:px-8 sm:py-9 lg:grid-cols-[1fr_0.95fr] lg:px-10">
            <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-primary/5 blur-3xl" />
            <div className="relative z-10 max-w-xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1.5 text-xs font-bold tracking-wide text-primary">
                <UsersRound className="h-3.5 w-3.5" /> LEARNAFRICA COMMUNITY
              </span>
              <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-[2.7rem]">
                Learning grows <span className="text-primary">when we share.</span>
              </h1>
              <p className="mt-3 max-w-lg text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
                Meet fellow learners, exchange ideas, ask questions and celebrate progress together in one welcoming space.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <a href="#community-discussion" className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:-translate-y-0.5 hover:brightness-105">
                  Join the discussion <ArrowRight className="h-4 w-4" />
                </a>
                <Link to="/courses" className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-background px-5 text-sm font-semibold transition hover:border-primary/40 hover:bg-primary/5">
                  <BookOpen className="h-4 w-4 text-primary" /> Browse courses
                </Link>
              </div>
              <p className="mt-4 text-xs text-muted-foreground">{isAuthenticated ? 'You are signed in and can take part in the discussion.' : 'You can read discussions without signing in.'}</p>
            </div>
            <div className="relative mx-auto flex w-full max-w-[510px] items-center justify-center">
              <div className="absolute inset-8 rounded-full bg-primary/10 blur-2xl" />
              <img src="/community-learners-illustration.svg" alt="A diverse group of LearnAfrica students sharing ideas and learning together" className="relative z-10 h-auto w-full drop-shadow-sm" />
            </div>
          </div>

          <div className="mt-7 grid gap-5 lg:grid-cols-[0.85fr_1.15fr] lg:items-center">
            <div className="max-w-xl">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Learn together</p>
              <h2 className="mt-2 text-xl font-bold tracking-tight sm:text-2xl">A space to learn from one another</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Share a useful resource, ask for guidance, or encourage someone taking the same learning journey.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {communityValues.map(({ icon: Icon, title, text }) => (
                <div key={title} className="rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/30">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10"><Icon className="h-4.5 w-4.5 text-primary" /></span>
                  <h3 className="mt-3 text-sm font-semibold">{title}</h3>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
      <section className="container mx-auto max-w-6xl px-4 py-9 sm:py-12">
        <div className="mb-6 max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Community discussion</p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Conversations that move us forward</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">Read the latest posts or add your own question, idea, or learning update.</p>
        </div>
      </section>
      <div id="community-discussion" className="scroll-mt-24 border-t border-border">
        <CommentsSection user={user} isAuthenticated={isAuthenticated} />
      </div>
    </main>
  );
}
