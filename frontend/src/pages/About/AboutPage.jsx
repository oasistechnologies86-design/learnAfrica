import { Link } from 'react-router-dom';
import { ArrowRight, GraduationCap, Award, Users, ShieldCheck, Target, BookOpen } from 'lucide-react';
import { Button } from '@/components/common/Button';
import Logo from '@/components/common/Logo';

const pillars = [
  {
    icon: BookOpen,
    title: 'Courses and lessons',
    description: 'Browse courses, follow their lessons and use the learning materials provided by instructors.',
  },
  {
    icon: Target,
    title: 'Track your progress',
    description: 'See your course progress, complete quizzes and assessments, and keep your learning organised.',
  },
  {
    icon: Award,
    title: 'Course certificates',
    description: 'Earn a certificate when you successfully complete a course and meet its requirements.',
  },
];

export default function AboutPage() {
  return (
    <main className="bg-background text-foreground">
      <section className="relative overflow-hidden border-b border-border bg-gradient-to-br from-primary/10 via-background to-muted/40">
        <div className="container mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 sm:py-18 lg:grid-cols-[1.1fr_0.9fr] lg:py-20">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">About LearnAfrica</p>
            <h1 className="mt-4 max-w-2xl text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              A place to learn and teach
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-8 text-muted-foreground sm:text-lg">
              LearnAfrica is an online learning platform built in Ghana. It brings learners and instructors together, making it easier to access courses, share knowledge and follow learning progress.
            </p>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground">
              Learners can study lessons, take quizzes and assessments, and earn certificates when they complete the required work. Instructors can create courses, organise their teaching materials and earn from eligible course purchases.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/courses"><Button className="gap-2">Explore Courses <ArrowRight className="h-4 w-4" /></Button></Link>
              <Link to="/signup"><Button variant="outline">Join LearnAfrica</Button></Link>
            </div>
          </div>

          <div className="relative mx-auto flex min-h-[280px] w-full max-w-md items-center justify-center overflow-hidden rounded-3xl border border-primary/15 bg-card px-6 py-10 shadow-lg sm:min-h-[340px]">
            <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(circle_at_center, hsl(var(--primary)/0.16), transparent_68%)]" />
            <div className="relative flex flex-col items-center text-center">
              <Logo size={144} className="shadow-xl shadow-primary/15" />
              <p className="mt-6 text-3xl font-extrabold tracking-tight">Learn<span className="text-primary">Africa</span></p>
              <p className="mt-2 text-sm font-medium text-muted-foreground">Learn. Teach. Make progress.</p>
              <span className="mt-5 rounded-full border border-primary/20 bg-primary/5 px-4 py-1.5 text-xs font-semibold text-primary">Built in Ghana</span>
            </div>
          </div>
        </div>
      </section>

      <section className="container mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
        <div className="mx-auto mb-9 max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">The platform</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">What you can do on LearnAfrica</h2>
          <p className="mt-4 leading-7 text-muted-foreground">
            The tools you need to take a course, teach a course and keep track of the work.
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
        <div className="container mx-auto grid max-w-6xl gap-6 px-4 py-14 sm:px-6 md:grid-cols-2">
          <article className="rounded-2xl border border-border bg-card p-7 shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary"><Users className="h-6 w-6" /></div>
            <h2 className="mt-5 text-2xl font-bold">For learners</h2>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">
              Find a course, enrol, work through the lessons and complete the quizzes or exams included in your course. Your dashboard helps you follow your progress and access certificates you have earned.
            </p>
            <Link to="/courses" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">Browse courses <ArrowRight className="h-4 w-4" /></Link>
          </article>
          <article className="rounded-2xl border border-border bg-card p-7 shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary"><GraduationCap className="h-6 w-6" /></div>
            <h2 className="mt-5 text-2xl font-bold">For instructors</h2>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">
              Build and publish courses, add lessons and assessments, and manage your teaching activity from your instructor dashboard. Eligible paid course enrolments can also generate instructor earnings.
            </p>
            <Link to="/signup?type=instructor" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">Become an instructor <ArrowRight className="h-4 w-4" /></Link>
          </article>
        </div>
      </section>

      <section className="container mx-auto max-w-6xl px-4 py-14 text-center sm:px-6 sm:py-16">
        <ShieldCheck className="mx-auto h-9 w-9 text-primary" />
        <h2 className="mt-4 text-3xl font-bold tracking-tight">Start with LearnAfrica</h2>
        <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-muted-foreground">
          Whether you want to gain knowledge or share what you know, you can get started by exploring the courses on the platform.
        </p>
        <Link to="/courses" className="mt-7 inline-flex"><Button className="gap-2">Explore Courses <ArrowRight className="h-4 w-4" /></Button></Link>
      </section>
    </main>
  );
}
