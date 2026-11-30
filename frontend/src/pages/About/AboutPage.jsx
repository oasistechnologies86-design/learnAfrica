import { Link } from 'react-router-dom';
import { ArrowRight, GraduationCap, Award, Users, ShieldCheck, Target, BookOpen } from 'lucide-react';
import { Button } from '@/components/common/Button';

const pillars = [
  {
    icon: BookOpen,
    title: 'Practical learning',
    description: 'Explore structured courses, lessons and assessments designed to help you build useful knowledge and skills.',
  },
  {
    icon: Target,
    title: 'Progress you can follow',
    description: 'Keep track of your learning, see how you are progressing and work towards clear learning goals.',
  },
  {
    icon: Award,
    title: 'Achievements that matter',
    description: 'Complete eligible courses and earn certificates that can be shared and independently verified.',
  },
];

export default function AboutPage() {
  return (
    <main className="bg-background text-foreground">
      <section className="relative overflow-hidden border-b border-border bg-gradient-to-br from-primary/10 via-background to-muted/40">
        <div className="container mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1.15fr_0.85fr] lg:py-24">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">About LearnAfrica</p>
            <h1 className="mt-4 max-w-2xl text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              Learning that moves you forward
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-8 text-muted-foreground sm:text-lg">
              LearnAfrica brings learners and instructors together through accessible online courses, practical lessons and meaningful learning progress.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/courses"><Button className="gap-2">Explore Courses <ArrowRight className="h-4 w-4" /></Button></Link>
              <Link to="/signup"><Button variant="outline">Join LearnAfrica</Button></Link>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-md">
            <div className="absolute -inset-4 rounded-[2rem] bg-primary/15 blur-2xl" />
            <div className="relative overflow-hidden rounded-3xl border border-border bg-card shadow-xl">
              <img
                src="/hero-community.jpg"
                alt="Learners studying and working together"
                className="h-[300px] w-full object-cover sm:h-[360px]"
                loading="eager"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/45 to-transparent px-6 pb-6 pt-16">
                <p className="text-2xl font-bold text-white">A place to learn, teach and grow</p>
                <p className="mt-2 text-sm leading-6 text-white/90">
                  Discover new subjects, learn at your pace, share expertise and celebrate the progress you make along the way.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="container mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">What we do</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Learning in one connected place</h2>
          <p className="mt-4 text-muted-foreground leading-7">
            From discovering a course to completing an assessment, LearnAfrica brings the key parts of the learning journey together.
          </p>
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          {pillars.map(({ icon: Icon, title, description }) => (
            <article key={title} className="rounded-2xl border border-border bg-card p-6 shadow-sm">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon className="h-6 w-6" />
              </span>
              <h3 className="mt-5 text-lg font-bold">{title}</h3>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="border-y border-border bg-muted/25">
        <div className="container mx-auto grid max-w-6xl gap-8 px-4 py-16 sm:px-6 md:grid-cols-2">
          <article className="rounded-2xl bg-card p-7 shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary"><Users className="h-6 w-6" /></div>
            <h2 className="mt-5 text-2xl font-bold">For learners</h2>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">
              Students can discover available courses, study at their own pace, complete quizzes and assessments, follow their progress and earn certificates when course requirements are met.
            </p>
            <Link to="/courses" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">Find a course <ArrowRight className="h-4 w-4" /></Link>
          </article>
          <article className="rounded-2xl bg-card p-7 shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary"><GraduationCap className="h-6 w-6" /></div>
            <h2 className="mt-5 text-2xl font-bold">For instructors</h2>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">
              Instructors can share their expertise by creating courses, organising lessons and assessments, reaching learners and earning from eligible course purchases.
            </p>
            <Link to="/signup?type=instructor" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">Become an instructor <ArrowRight className="h-4 w-4" /></Link>
          </article>
        </div>
      </section>

      <section className="container mx-auto max-w-6xl px-4 py-16 text-center sm:px-6 sm:py-20">
        <ShieldCheck className="mx-auto h-9 w-9 text-primary" />
        <h2 className="mt-4 text-3xl font-bold tracking-tight">Keep learning. Keep growing.</h2>
        <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-muted-foreground">
          Whether you are here to learn a new skill or share what you know, LearnAfrica gives you a place to take the next step.
        </p>
        <Link to="/courses" className="mt-7 inline-flex"><Button className="gap-2">Explore LearnAfrica <ArrowRight className="h-4 w-4" /></Button></Link>
      </section>
    </main>
  );
}
