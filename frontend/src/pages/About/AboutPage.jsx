import { Link } from 'react-router-dom';
import { ArrowRight, GraduationCap, Award, Users, Target, BookOpen } from 'lucide-react';
import { Button } from '@/components/common/Button';
import Logo from '@/components/common/Logo';
import PublicPageBackButton from '@/components/common/PublicPageBackButton';

const pillars = [
  { icon: BookOpen, title: 'Courses and lessons', description: 'Browse courses, follow their lessons and use the learning materials provided by instructors.' },
  { icon: Target, title: 'Track your progress', description: 'See your course progress, complete quizzes and assessments, and keep your learning organised.' },
  { icon: Award, title: 'Course certificates', description: 'Earn a certificate when you successfully complete a course and meet its requirements.' },
];

export default function AboutPage() {
  return (
    <main className="bg-background text-foreground">
      <div className="container mx-auto max-w-6xl px-4 pt-4 sm:px-6"><PublicPageBackButton /></div>
      <section className="relative overflow-hidden bg-gradient-to-br from-primary/10 via-background to-muted/30">
        <div className="container mx-auto grid max-w-6xl min-w-0 items-center gap-8 px-4 py-9 sm:px-6 sm:py-14 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-10 lg:py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">About LearnAfrica</p>
            <h1 className="mt-3 max-w-[16ch] text-[clamp(2rem,5vw,3.25rem)] font-extrabold leading-[1.12] tracking-tight">A place to learn and teach</h1>
            <p className="mt-5 text-base leading-8 text-muted-foreground sm:text-lg">
              LearnAfrica is an online learning platform built in Ghana. It brings learners and instructors together, making it easier to access courses, share knowledge and follow learning progress.
            </p>
            <p className="mt-3 text-sm leading-7 text-muted-foreground sm:text-base">
              Learners can study lessons, take quizzes and assessments, and earn certificates when they complete the required work. Instructors can create courses, organise their teaching materials and earn from eligible course purchases.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/courses"><Button className="gap-2">Explore Courses <ArrowRight className="h-4 w-4" /></Button></Link>
              <Link to="/signup"><Button variant="outline">Join LearnAfrica</Button></Link>
            </div>
          </div>
          <div className="flex min-h-[200px] min-w-0 flex-col items-center justify-center py-4 text-center sm:min-h-[270px]">
            <div className="rounded-full bg-primary/10 p-5"><Logo size={112} /></div>
            <p className="mt-5 break-words text-2xl font-extrabold tracking-tight sm:text-3xl">Learn<span className="text-primary">Africa</span></p>
            <p className="mt-2 text-sm font-medium text-muted-foreground">Learn. Teach. Make progress.</p>
            <span className="mt-4 inline-flex items-center rounded-full bg-primary/10 px-4 py-1.5 text-xs font-semibold text-primary">Built in Ghana</span>
          </div>
        </div>
      </section>

      <section className="container mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="mx-auto mb-9 max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">The platform</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">What you can do on LearnAfrica</h2>
          <p className="mt-3 leading-7 text-muted-foreground">The tools you need to take a course, teach a course and keep track of the work.</p>
        </div>
        <div className="grid gap-8 md:grid-cols-3 md:gap-10">
          {pillars.map(({ icon: Icon, title, description }, index) => (
            <article key={title} className="border-t-2 border-primary/25 pt-5">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" /></div>
                <span className="text-sm font-bold tabular-nums tracking-wider text-primary">0{index + 1}</span>
              </div>
              <h3 className="mt-4 text-lg font-bold">{title}</h3>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="bg-muted/25">
        <div className="container mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 sm:py-16 md:grid-cols-2 md:gap-14">
          <article>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Users className="h-5 w-5" /></div>
            <h2 className="mt-4 text-2xl font-bold">For learners</h2>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">
              Find a course, enrol, work through the lessons and complete the quizzes or exams included in your course. Your dashboard helps you follow your progress and access certificates you have earned.
            </p>
            <Link to="/courses" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">Browse courses <ArrowRight className="h-4 w-4" /></Link>
          </article>
          <article className="border-t border-border pt-8 md:border-l md:border-t-0 md:pl-10 md:pt-0">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><GraduationCap className="h-5 w-5" /></div>
            <h2 className="mt-4 text-2xl font-bold">For instructors</h2>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">
              Build and publish courses, add lessons and assessments, and manage your teaching activity from your instructor dashboard. Eligible paid course enrolments can also generate instructor earnings.
            </p>
            <Link to="/signup?type=instructor" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">Become an instructor <ArrowRight className="h-4 w-4" /></Link>
          </article>
        </div>
      </section>
    </main>
  );
}
