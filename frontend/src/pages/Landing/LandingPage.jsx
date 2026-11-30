import { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BookOpen, Users, Award, Play, ArrowRight, Star, Sparkles,
  Zap, Target, MessageSquare,
  ShieldCheck, Search, Quote, ChevronLeft, ChevronRight,
  LayoutDashboard, PlusCircle, BarChart2, Receipt, Trophy, Wallet, Ticket, Settings, GraduationCap
} from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';
import { API_BASE } from '@/lib/api';
import { courseThumbnail } from '@/lib/courseThumbnail';
import { useOnScreen, useCountUp } from '@/lib/useOnScreen';
import { HowItWorksSection } from './HowItWorksSection';

// ── Mini course card for landing ──────────────────────────────────────────
const CourseCard = ({ course }) => (
  <Card className="overflow-hidden transition-shadow duration-300 group flex flex-col h-full bg-card hover:shadow-lg cursor-pointer">
    <Link to={`/courses/${course.id}`}>
      <div className="relative aspect-video overflow-hidden bg-muted">
        <img src={courseThumbnail(course)} alt={course.title}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
        {course.is_free && (
          <span className="absolute top-2 left-2 text-[10px] font-bold bg-success text-white px-2 py-0.5 rounded-full">Free</span>
        )}
      </div>
    </Link>
    <div className="p-4 flex flex-col flex-1">
      <Link to={`/courses/${course.id}`}>
        <h3 className="font-bold text-sm line-clamp-2 hover:text-primary transition-colors">{course.title}</h3>
      </Link>
      <p className="mt-1 text-[11px] font-semibold tracking-wide text-primary">
        {course.course_code || course.courseCode || course.code || 'Course code pending'}
      </p>
      <p className="text-xs text-muted-foreground mt-1 line-clamp-2 flex-1">{course.description}</p>
      <div className="flex items-center justify-between mt-3 pt-3 border-t border-border/40 text-xs text-muted-foreground">
        <div className="flex items-center gap-1">
          <Star className="h-3 w-3 fill-warning text-warning" />
          {course.rating || '4.8'}
        </div>
        <div className="flex items-center gap-1"><Users className="h-3 w-3" />{course.enrollments || 0}</div>
        <span className="font-bold text-foreground">{course.is_free ? 'Free' : `$${course.price}`}</span>
      </div>
    </div>
  </Card>
);

// ── Testimonials Carousel ─────────────────────────────────────────────────
const TESTIMONIALS = [
  {
    quote: "LearnAfrica transformed my career. The courses are well-structured and the instructors are amazing. I went from zero coding knowledge to landing my dream job in just 6 months!",
    name:  "Adaeze Nwankwo",
    role:  "Software Developer",
    company: "TechAfrica Inc.",
    initial: "A",
    rating: 5,
    color: "from-primary to-primary/70",
  },
  {
    quote: "The Python for Data Science course was exactly what I needed. The hands-on projects and real-world examples made learning so much easier and more enjoyable than I expected.",
    name:  "Kofi Asante",
    role:  "Data Analyst",
    company: "DataHub Ghana",
    initial: "K",
    rating: 5,
    color: "from-accent to-accent/70",
  },
  {
    quote: "I love how the platform makes learning accessible and engaging. The UI/UX course helped me transition from graphic design to product design seamlessly.",
    name:  "Fatou Mbaye",
    role:  "UX Designer",
    company: "DesignLab Senegal",
    initial: "F",
    rating: 5,
    color: "from-purple-500 to-purple-400",
  },
  {
    quote: "The Cybersecurity course gave me the confidence to switch careers. The structured curriculum and real-world scenarios prepared me for everything I face at work today.",
    name:  "Emeka Okafor",
    role:  "Security Analyst",
    company: "NetGuard Lagos",
    initial: "E",
    rating: 5,
    color: "from-emerald-500 to-emerald-400",
  },
  {
    quote: "As a working mother, I needed flexible learning. LearnAfrica let me study at my own pace and I earned my Digital Marketing certificate without disrupting my family life.",
    name:  "Amina Diallo",
    role:  "Digital Marketing Lead",
    company: "BrandKinetics Dakar",
    initial: "A",
    rating: 5,
    color: "from-rose-500 to-rose-400",
  },
];

function TestimonialsSection() {
  const [current,   setCurrent]   = useState(0);
  const [animating, setAnimating] = useState(false);
  const [direction, setDirection] = useState('next'); // 'next' | 'prev'
  const [paused,    setPaused]    = useState(false);
  const timerRef = useRef(null);

  // A continuous photo filmstrip, kept separate from the named quote carousel.
  // The repeated set lets the track loop without jumping or leaving a blank gap.
  const COMMUNITY_PHOTOS = ['/carousel-collab.jpg', '/carousel-library.webp', '/carousel-lab.webp', '/carousel-study-outdoors.jpg', '/carousel-graduation-group.jpg'];
  const photoViewportRef = useRef(null);
  const photoTrackRef = useRef(null);
  const dragRef = useRef({ active: false, startX: 0, startDelay: 0 });
  const [photoDelay, setPhotoDelay] = useState(0);

  // The arrows and drag gesture adjust the animation's timeline without
  // changing the photo sizes, spacing, or seamless duplicated track.
  const movePhotos = useCallback((direction) => {
    setPhotoDelay(value => value - direction * 4);
    setPaused(true);
    window.setTimeout(() => setPaused(false), 900);
  }, []);

  const handlePhotoPointerDown = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    dragRef.current = { active: true, startX: event.clientX, startDelay: photoDelay };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setPaused(true);
  };

  const handlePhotoPointerMove = (event) => {
    if (!dragRef.current.active || !photoTrackRef.current) return;
    const halfWidth = photoTrackRef.current.scrollWidth / 2;
    if (!halfWidth) return;
    const delta = event.clientX - dragRef.current.startX;
    setPhotoDelay(dragRef.current.startDelay + (delta / halfWidth) * 38);
  };

  const handlePhotoPointerUp = () => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    setPaused(false);
  };

  const handlePhotoWheel = (event) => {
    if (Math.abs(event.deltaX) > 0 || Math.abs(event.deltaY) > 0) {
      setPhotoDelay(value => value + ((event.deltaX || event.deltaY) / 120) * 1.5);
      setPaused(true);
      window.clearTimeout(photoWheelTimer.current);
      photoWheelTimer.current = window.setTimeout(() => setPaused(false), 700);
    }
  };
  const photoWheelTimer = useRef(null);

  const go = useCallback((idx, dir) => {
    if (animating) return;
    setDirection(dir);
    setAnimating(true);
    setTimeout(() => {
      setCurrent(idx);
      setAnimating(false);
    }, 350);
  }, [animating]);

  const next = useCallback(() => go((current + 1) % TESTIMONIALS.length, 'next'), [current, go]);
  const prev = useCallback(() => go((current - 1 + TESTIMONIALS.length) % TESTIMONIALS.length, 'prev'), [current, go]);

  // Auto-advance every 5 seconds
  useEffect(() => {
    if (paused) return;
    timerRef.current = setInterval(next, 5000);
    return () => clearInterval(timerRef.current);
  }, [next, paused]);

  const t = TESTIMONIALS[current];

  return (
    <section className="py-16 sm:py-24 bg-gradient-to-b from-muted/30 to-background overflow-hidden">
      <div className="container mx-auto px-4">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-12 sm:mb-16">
          <div className="inline-flex items-center gap-2 rounded-full bg-warning/10 px-4 py-1.5 text-sm font-semibold text-warning mb-4">
            <Star className="h-4 w-4 fill-warning" /> Learner Stories
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold">What Our Learners Say</h2>
          <p className="text-muted-foreground mt-3 text-base sm:text-lg">
            Join thousands of satisfied learners transforming their careers.
          </p>
        </div>

        {/* Large, evenly sized learner photos move together like a filmstrip.
            Only the photos that fit in the viewport are shown at one time. */}
        <style>{`
          @keyframes learner-photo-filmstrip {
            from { transform: translateX(0); }
            to { transform: translateX(-50%); }
          }
          .learner-photo-track {
            animation: learner-photo-filmstrip 38s linear infinite;
            will-change: transform;
          }
          @media (prefers-reduced-motion: reduce) {
            .learner-photo-track { animation: none !important; }
          }
        `}</style>
        <div
          ref={photoViewportRef}
          className="relative mx-auto mb-12 sm:mb-16 h-[190px] w-full max-w-6xl overflow-hidden sm:h-[230px] group"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => { if (!dragRef.current.active) setPaused(false); }}
          onPointerDown={handlePhotoPointerDown}
          onPointerMove={handlePhotoPointerMove}
          onPointerUp={handlePhotoPointerUp}
          onPointerCancel={handlePhotoPointerUp}
          onWheel={handlePhotoWheel}
          aria-label="LearnAfrica learner community photographs. Drag or scroll to browse."
          style={{ touchAction: 'pan-y', cursor: 'grab' }}
        >
          <button type="button" onClick={() => movePhotos(-1)} aria-label="Scroll learner photos left"
            className="absolute left-2 sm:left-3 top-1/2 z-20 -translate-y-1/2 flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-primary/20 bg-background/90 text-primary shadow-lg backdrop-blur transition hover:bg-primary hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button type="button" onClick={() => movePhotos(1)} aria-label="Scroll learner photos right"
            className="absolute right-2 sm:right-3 top-1/2 z-20 -translate-y-1/2 flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-primary/20 bg-background/90 text-primary shadow-lg backdrop-blur transition hover:bg-primary hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <ChevronRight className="h-5 w-5" />
          </button>
          <div
            ref={photoTrackRef}
            className="learner-photo-track flex h-full w-max"
            style={{ animationPlayState: paused ? 'paused' : 'running' }}
          >
            {[...COMMUNITY_PHOTOS, ...COMMUNITY_PHOTOS].map((src, i) => (
              <div
                key={`${src}-${i}`}
                className="mr-5 h-full w-[78vw] shrink-0 overflow-hidden rounded-2xl shadow-lg sm:w-[clamp(280px,30vw,360px)]"
              >
                <img
                  src={src}
                  alt="LearnAfrica learner community"
                  loading={i < COMMUNITY_PHOTOS.length ? 'eager' : 'lazy'}
                  className="h-full w-full object-cover"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Carousel */}
        <div className="relative max-w-4xl mx-auto"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}>

          {/* Card */}
          <div style={{
            opacity: animating ? 0 : 1,
            transition: 'opacity 0.4s ease',
          }}>
            <Card className="relative p-8 sm:p-12 overflow-hidden border-2 border-border/60 bg-card shadow-xl">
              {/* Decorative gradient blob */}
              <div className={cn(
                'absolute -top-16 -right-16 h-48 w-48 rounded-full blur-3xl opacity-10 bg-gradient-to-br',
                t.color
              )} />
              <div className={cn(
                'absolute -bottom-16 -left-16 h-48 w-48 rounded-full blur-3xl opacity-10 bg-gradient-to-br',
                t.color
              )} />

              {/* Quote icon */}
              <div className={cn(
                'inline-flex h-12 w-12 items-center justify-center rounded-2xl mb-6 bg-gradient-to-br text-white',
                t.color
              )}>
                <Quote className="h-6 w-6" />
              </div>

              {/* Stars */}
              <div className="flex gap-1 mb-5">
                {[...Array(t.rating)].map((_, i) => (
                  <Star key={i} className="h-5 w-5 fill-warning text-warning" />
                ))}
              </div>

              {/* Quote text */}
              <blockquote className="text-lg sm:text-xl text-foreground font-medium leading-relaxed mb-8 relative z-10">
                "{t.quote}"
              </blockquote>

              {/* Author */}
              <div className="flex items-center gap-4">
                <div className={cn(
                  'h-12 w-12 rounded-full flex items-center justify-center text-white font-bold text-lg shrink-0 bg-gradient-to-br',
                  t.color
                )}>
                  {t.initial}
                </div>
                <div>
                  <p className="font-bold text-foreground">{t.name}</p>
                  <p className="text-sm text-muted-foreground">{t.role} at <span className="text-primary font-medium">{t.company}</span></p>
                </div>
              </div>
            </Card>
          </div>

          {/* Prev / Next arrows */}
          <button onClick={prev}
            className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-4 sm:-translate-x-6 flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-background border-2 border-border shadow-lg hover:bg-primary hover:text-primary-foreground hover:border-primary transition-all z-10">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button onClick={next}
            className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-4 sm:translate-x-6 flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-background border-2 border-border shadow-lg hover:bg-primary hover:text-primary-foreground hover:border-primary transition-all z-10">
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {/* Dot indicators */}
        <div className="flex items-center justify-center gap-2 mt-8">
          {TESTIMONIALS.map((_, i) => (
            <button key={i} onClick={() => go(i, i > current ? 'next' : 'prev')}
              className={cn(
                'rounded-full transition-all duration-300',
                i === current
                  ? 'bg-primary w-8 h-2.5'
                  : 'bg-muted-foreground/30 hover:bg-muted-foreground/50 w-2.5 h-2.5'
              )} />
          ))}
        </div>


      </div>
    </section>
  );
}

// ── Static data ────────────────────────────────────────────────────────────
const features = [
  { icon: BookOpen, title: 'Expert-Led Courses',  description: 'Learn from industry professionals with real-world experience.' },
  { icon: Zap,      title: 'Learn at Your Pace',  description: 'Access courses anytime, anywhere on any device.' },
  { icon: Target,   title: 'Practical Projects',  description: 'Build real projects that strengthen your portfolio.' },
  { icon: Award,    title: 'Earn Certificates',   description: 'Get recognised certificates upon course completion.' },
];

// ── Stats section with count-up animation ────────────────────────────────
function AnimatedStatsSection({ stats }) {
  const [ref, visible] = useOnScreen({ threshold: 0.3 });
  return (
    <section ref={ref} className="py-12 border-y border-border bg-card">
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          {stats.map((s, i) => (
            <AnimatedStat key={s.label} stat={s} active={visible} delay={i * 100} />
          ))}
        </div>
      </div>
    </section>
  );
}

function AnimatedStat({ stat, active, delay }) {
  // Try to extract a numeric portion so we can count up. Strip commas.
  const raw = String(stat.value).replace(/,/g, '');
  const numMatch = raw.match(/^([\d.]+)/);
  const target = numMatch ? parseFloat(numMatch[1]) : 0;
  const suffix = numMatch ? raw.slice(numMatch[1].length) : raw;
  const count = useCountUp(target, active, 1600);
  // Non-numeric values ("Free", "Verifiable") are shown as-is.
  const display = !numMatch
    ? raw
    : Number.isInteger(target) ? Math.round(count).toLocaleString() : count.toFixed(1);

  return (
    <div
      className={cn(
        'text-center transition-all duration-700 ease-out',
        active ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
      )}
      style={{ transitionDelay: `${delay}ms` }}
    >
      <p className="text-2xl sm:text-3xl font-bold text-primary tabular-nums">
        {display}{numMatch ? suffix : ''}
      </p>
      <p className="text-sm text-muted-foreground">{stat.label}</p>
    </div>
  );
}

// ── Features section with scroll reveal + hover-lift ────────────────────
function AnimatedFeaturesSection({ features }) {
  const [ref, visible] = useOnScreen({ threshold: 0.15 });
  return (
    <section ref={ref} className="py-20">
      <div className="container mx-auto px-4">
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-16 items-center">
          {/* Real photo — a genuine campus moment, replacing what used to
              be a plain centered heading with nothing visual beside it. */}
          <div
            className={cn(
              'transition-all duration-700 order-2 lg:order-1',
              visible ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-6'
            )}
          >
            <img
              src="/feature-student.jpg"
              alt="A LearnAfrica student on campus"
              loading="lazy"
              className="rounded-2xl shadow-xl w-full h-auto object-cover aspect-[4/3]"
            />
          </div>

          <div className="order-1 lg:order-2">
            <div
              className={cn(
                'max-w-xl transition-all duration-700 mb-8',
                visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
              )}
            >
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary mb-3">Why LearnAfrica</p>
              <h2 className="text-3xl font-bold tracking-tight">Built for how Africa learns</h2>
              <p className="mt-3 text-muted-foreground">
                Practical, mobile-first and made by people who understand the context.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {features.map((f, i) => (
                <Card
                  key={f.title}
                  className={cn(
                    'p-6 border-border/60 transition-all',
                    visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
                  )}
                  style={{
                    transitionDuration: '700ms',
                    transitionDelay: `${100 + i * 120}ms`,
                  }}
                >
                  <div className="h-11 w-11 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
                    <f.icon className="h-5 w-5 text-primary" />
                  </div>
                  <h3 className="font-semibold text-base mb-1.5">{f.title}</h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">{f.description}</p>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ── Main LandingPage ────────────────────────────────────────────────────────
function heroFor(user, isAuthenticated) {
  if (!isAuthenticated) {
    return {
      badge: 'Built in Ghana, for learners across Africa',
      title: <>Learn skills that open doors, <span className="text-primary">right here in Africa</span></>,
      text: 'Practical courses from people who understand your world. Learn on your phone at your own pace, earn a certificate anyone can verify, and grow with a community that cheers you on.',
      primary: { to: '/signup', label: 'Get Started Free' },
      secondary: [
        { to: '/courses', label: 'Browse Courses', icon: Play },
        { to: '/login', label: 'Login' },
      ],
    };
  }
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = (user?.name || '').trim().split(/\s+/)[0] || 'friend';
  const title = <>Welcome back, <span className="text-primary">{firstName}</span></>;
  const badge = `${greeting}! Great to see you again`;
  const role = user?.role;

  if (['admin', 'superadmin'].includes(role)) {
    return {
      badge, title,
      text: 'Thanks for keeping LearnAfrica running. Review applications, look after courses and keep an eye on how learners are doing.',
      primary: { to: '/admin', label: 'Open Admin Panel' },
      secondary: [{ to: '/instructor/courses', label: 'Manage Courses' }],
      actions: [
        { to: '/admin', label: 'Admin Panel', desc: 'Users, applications & stats', icon: LayoutDashboard },
        { to: '/instructor/courses', label: 'Manage Courses', desc: 'Create and edit courses', icon: BookOpen },
        { to: '/receipts', label: 'Receipts', desc: 'Payment history', icon: Receipt },
        { to: '/settings', label: 'Settings', desc: 'Account preferences', icon: Settings },
      ],
    };
  }
  if (role === 'instructor' && ['pending', 'rejected'].includes(user?.instructor_status)) {
    return {
      badge, title,
      text: "Your instructor application is with our team. Make sure your payout method is saved on your Profile; we'll let you know as soon as you're approved.",
      primary: { to: '/instructor', label: 'View Application Status' },
      secondary: [{ to: '/profile', label: 'Add Payout Method' }],
      actions: [
        { to: '/instructor', label: 'Application Status', desc: 'See where things stand', icon: LayoutDashboard },
        { to: '/profile', label: 'Payout Method', desc: 'Required before approval', icon: Wallet },
        { to: '/settings', label: 'Settings', desc: 'Account preferences', icon: Settings },
      ],
    };
  }
  if (role === 'instructor') {
    return {
      badge, title,
      text: 'Your students are learning from you right now. See how your courses are doing, or share something new today.',
      primary: { to: '/instructor', label: 'Go to My Dashboard' },
      secondary: [{ to: '/instructor/courses/create', label: 'Create a Course', icon: PlusCircle }],
      actions: [
        { to: '/instructor/courses', label: 'My Courses', desc: 'Edit and publish', icon: BookOpen },
        { to: '/instructor/analytics', label: 'Analytics', desc: 'Students & progress', icon: BarChart2 },
        { to: '/instructor/coupons', label: 'Coupons', desc: 'Discounts for students', icon: Ticket },
        { to: '/instructor/receipts', label: 'Earnings', desc: 'Receipts & payouts', icon: Wallet },
      ],
    };
  }
  return {
    badge, title,
    text: 'Pick up where you left off, or discover something new to learn today. Every lesson brings you closer to your goal.',
    primary: { to: '/dashboard', label: 'Continue Learning' },
    secondary: [{ to: '/courses', label: 'Explore Courses', icon: Play }],
    actions: [
      { to: '/dashboard', label: 'My Learning', desc: 'Your courses & progress', icon: LayoutDashboard },
      { to: '/courses', label: 'Explore Courses', desc: 'Find your next skill', icon: Search },
      { to: '/dashboard/leaderboard', label: 'Leaderboard', desc: 'See how you rank', icon: Trophy },
      { to: '/receipts', label: 'Receipts', desc: 'Your purchases', icon: Receipt },
    ],
  };
}

function QuickActions({ actions }) {
  return (
    <section className="py-10 border-b border-border bg-muted/20">
      <div className="container mx-auto px-4">
        <h2 className="text-lg font-semibold mb-4">Jump back in</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {actions.map(({ to, label, desc, icon: Icon }) => (
            <Link key={label} to={to}
              className="group flex items-center gap-3 rounded-xl border border-border bg-card p-3 sm:p-4 hover-lift transition-colors hover:border-primary/40">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold group-hover:text-primary">{label}</span>
                <span className="block text-xs text-muted-foreground leading-snug">{desc}</span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

export function LandingPage() {
  const { user, courses, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  // Backwards compatibility for credential QR codes created before the
  // dedicated verification route existed.
  useEffect(() => {
    const hash = window.location.hash || '';
    if (!hash.startsWith('#verify-section')) return;
    const id = new URLSearchParams(hash.split('?')[1] || '').get('id');
    navigate(`/verify-credential${id ? `?id=${encodeURIComponent(id)}` : ''}`, { replace: true });
  }, [navigate]);

  // Live counters for the stats strip. Falls back to sensible defaults while
  // loading, and hides the strip entirely if the admin disabled it.
  const [homeStats, setHomeStats] = useState(null);
  useEffect(() => {
    let cancelled = false;
    fetch(`${API_BASE}/api/homepage/stats`)
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (!cancelled) setHomeStats(d); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  // Course browsing is for visitors and students only.
  const canBrowse = !isAuthenticated || user?.role === 'student';
  const hero = heroFor(user, isAuthenticated);
  const displayCourses = canBrowse ? courses.filter(c => !c.isEnrolled).slice(0, 3) : [];
  const statsOn = homeStats?.enabled !== false;
  // Admin-set marketing numbers (fall back to the real course count while loading).
  const statCourseCount = statsOn ? (homeStats?.courses ?? courses.length) : courses.length;
  const stats = [
    { value: `${statCourseCount}+`,          label: 'Courses'      },
    { value: `${homeStats?.students ?? 0}+`, label: 'Students'     },
    { value: `${homeStats?.instructors ?? 0}+`, label: 'Instructors' },
    { value: 'Verifiable',                   label: 'Certificates' },
  ];

  return (
    <div className="flex flex-col">

      {/* ── Hero ── */}
      <section className={cn('relative overflow-hidden border-b', !isAuthenticated ? 'min-h-[620px] sm:min-h-[680px] flex items-center bg-slate-950' : 'border-border bg-gradient-to-b from-muted/40 via-background to-background')}>
        {!isAuthenticated && (
          <>
            <img src="/hero-graduation-female.jpg" alt="" aria-hidden="true" fetchPriority="high" className="absolute inset-0 h-full w-full object-cover object-center" />
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-950/80 to-slate-950/35" />
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-slate-950/45 via-transparent to-slate-950/20" />
          </>
        )}
        {isAuthenticated && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
            <div className="absolute top-40 -left-24 h-72 w-72 rounded-full bg-accent/10 blur-3xl" />
          </div>
        )}

        <div className={cn('container mx-auto w-full min-w-0 max-w-full px-4 relative py-14 sm:py-20 lg:py-24', !isAuthenticated && 'z-10')}>
          <div className={cn('grid w-full min-w-0 grid-cols-1 items-center gap-12 lg:gap-16', isAuthenticated && 'lg:grid-cols-2')}>
            {/* ── Text column ── */}
            <div className={cn('w-full min-w-0', !isAuthenticated ? 'max-w-2xl lg:ml-6' : 'max-w-2xl')}>
              <div className={cn('inline-flex max-w-full min-w-0 items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-medium whitespace-normal break-words', !isAuthenticated ? 'border-white/25 bg-black/25 text-white/90 backdrop-blur-md' : 'border-border bg-background/70 text-muted-foreground')}>
                {!isAuthenticated ? <img src="/logo.png" alt="" className="h-5 w-5 shrink-0 object-contain" /> : <Zap className="h-4 w-4 text-primary" />} {hero.badge}
              </div>
              <h1 className={cn('mt-6 w-full min-w-0 max-w-full break-words text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl', !isAuthenticated && 'text-white')}>
                {hero.title}
              </h1>
              <p className={cn('mt-6 w-full min-w-0 max-w-full break-words [overflow-wrap:anywhere] text-lg leading-relaxed', !isAuthenticated ? 'text-white/85 sm:text-xl' : 'text-muted-foreground')}>
                {hero.text}
              </p>
              <div className="mt-8 flex w-full min-w-0 flex-wrap gap-3">
                <Link to={hero.primary.to}>
                  <Button size="lg" className="gap-2">{hero.primary.label} <ArrowRight className="h-5 w-5" /></Button>
                </Link>
                {hero.secondary.map(({ to, label, icon: Icon }) => (
                  <Link key={to} to={to}>
                    <Button variant="outline" size="lg" className={cn('gap-2', !isAuthenticated && 'border-white/50 bg-white/10 text-white hover:bg-white/20 hover:text-white')}>{Icon && <Icon className="h-5 w-5" />}{label}</Button>
                  </Link>
                ))}
              </div>
              <div className="mt-10 flex w-full min-w-0 flex-wrap items-center gap-4">
                <div className="flex -space-x-3">
                  {['/student1.jpg','/student2.jpg','/student3.jpg','/student4.jpg','/student5.jpg'].map((src, i) => (
                    <img key={i} src={src} alt="" loading="lazy"
                      className="h-10 w-10 rounded-full border-2 border-background object-cover" />
                  ))}
                </div>
                <div>
                  <div className="flex gap-0.5">{[...Array(5)].map((_,i) => <Star key={i} className="h-4 w-4 fill-warning text-warning" />)}</div>
                  <p className={cn('max-w-full break-words text-sm leading-snug', !isAuthenticated ? 'text-white/80' : 'text-muted-foreground')}>Trusted by learners across Africa</p>
                </div>
              </div>
            </div>

            {/* ── Visual column ── */}
            {isAuthenticated && <div className="relative mx-auto w-full max-w-lg lg:max-w-none">
              <div className="relative rounded-3xl overflow-hidden shadow-2xl ring-1 ring-border/60 aspect-[4/3]">
                  <img
                    src="/hero-study-female.jpg"
                    alt="A female LearnAfrica student using a laptop"
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
                </div>

                {/* Floating: live learners */}
                <div className="absolute -left-3 sm:-left-6 bottom-6 flex items-center gap-3 rounded-2xl border border-border bg-card/95 backdrop-blur px-4 py-3 shadow-xl">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                    <Users className="h-5 w-5 text-primary" />
                  </span>
                  <div>
                    <p className="text-sm font-bold leading-none">{statCourseCount}+ courses</p>
                    <p className="text-xs text-muted-foreground mt-1">across Africa</p>
                  </div>
                </div>

                {/* Floating: verifiable certificate */}
                <div className="absolute -right-2 sm:-right-5 top-6 flex items-center gap-3 rounded-2xl border border-border bg-card/95 backdrop-blur px-4 py-3 shadow-xl">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-success/10">
                    <ShieldCheck className="h-5 w-5 text-success" />
                  </span>
                  <div>
                    <p className="text-sm font-bold leading-none">Verifiable</p>
                    <p className="text-xs text-muted-foreground mt-1">certificates</p>
                  </div>
                </div>
              </div>}
          </div>
        </div>
      </section>

      {hero.actions && <QuickActions actions={hero.actions} />}

      {/* ── How It Works — sits directly under the hero so the journey reads
             as one continuous story ── */}
      {canBrowse && <HowItWorksSection isAuthenticated={isAuthenticated} />}

      {/* ── Stats ── */}
      {statsOn && <AnimatedStatsSection stats={stats} />}

      {/* ── Features ── */}
      <AnimatedFeaturesSection features={features} />

      {/* ── Popular Courses ── */}
      {displayCourses.length > 0 && (
        <section className="py-20 bg-muted/30">
          <div className="container mx-auto px-4">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary mb-3">Start learning</p>
                <h2 className="text-3xl font-bold tracking-tight">Popular Courses</h2>
                <p className="text-muted-foreground mt-2">Pick a course and begin today.</p>
              </div>
              <Link to="/courses">
                <Button variant="outline">View All <ArrowRight className="h-4 w-4 ml-2" /></Button>
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {displayCourses.map(c => <CourseCard key={c.id} course={c} />)}
            </div>
          </div>
        </section>
      )}

      {/* ── Testimonials Carousel ── */}
      <TestimonialsSection />

      {/* Certificate verification and learner community */}
      <section className="border-y border-border bg-muted/20 py-10 sm:py-14">
        <div className="container mx-auto px-4">
          <div className="mx-auto mb-8 max-w-2xl text-center">
            <p className="text-sm font-semibold text-primary">More from LearnAfrica</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Your learning does not stop at the course.</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">Show what you have achieved and stay connected with other learners.</p>
          </div>
          <div className="mx-auto grid max-w-6xl gap-5 lg:grid-cols-2">
            <article className="flex flex-col rounded-2xl border border-border bg-card p-5 sm:p-6">
              <div className="flex items-start gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><ShieldCheck className="h-5 w-5" /></div>
                <div>
                  <h3 className="text-lg font-bold">Verify a certificate</h3>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">Employers, schools, and anyone you share your certificate with can check its authenticity using its credential ID.</p>
                </div>
              </div>
              <div className="mt-5 rounded-lg border border-border bg-muted/50 p-3">
                <p className="text-xs font-medium text-muted-foreground">Certificate ID example</p>
                <p className="mt-1 font-mono text-sm">LA-CERT-ABCD-123456</p>
              </div>
              <Link to="/verify-credential" className="mt-5 inline-flex h-10 w-fit items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90">Verify certificate <ArrowRight className="h-4 w-4" /></Link>
            </article>
            <article className="flex flex-col rounded-2xl border border-border bg-card p-5 sm:p-6">
              <div className="flex items-start gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Users className="h-5 w-5" /></div>
                <div>
                  <h3 className="text-lg font-bold">Learn with the community</h3>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">Ask questions, share useful resources, discuss what you are studying, and encourage other learners.</p>
                </div>
              </div>
              <ul className="mt-5 grid gap-2 text-sm text-muted-foreground sm:grid-cols-3">
                <li className="flex items-center gap-2 rounded-lg bg-muted/50 p-3"><MessageSquare className="h-4 w-4 shrink-0 text-primary" /> Ask questions</li>
                <li className="flex items-center gap-2 rounded-lg bg-muted/50 p-3"><Users className="h-4 w-4 shrink-0 text-primary" /> Share ideas</li>
                <li className="flex items-center gap-2 rounded-lg bg-muted/50 p-3"><BookOpen className="h-4 w-4 shrink-0 text-primary" /> Learn together</li>
              </ul>
              <Link to="/community" className="mt-5 inline-flex h-10 w-fit items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90">{isAuthenticated ? 'Open community' : 'Visit the community'} <ArrowRight className="h-4 w-4" /></Link>
              <p className="mt-3 text-xs text-muted-foreground">Sign in to post, reply, and take part in discussions.</p>
            </article>
          </div>
        </div>
      </section>

      {/* ── Teach on LearnAfrica (shows the current instructor fee) ── */}
      {!isAuthenticated && <InstructorCTASection />}

      {/* ── CTA (last section on the page) ── */}
      {!isAuthenticated && <AnimatedFinalCTA />}

    </div>
  );
}

// ── "Become an instructor" CTA — reflects the admin's free/paid setting ────
function InstructorCTASection() {
  const [ref, visible] = useOnScreen({ threshold: 0.2 });
  const [reg, setReg] = useState(null);
  useEffect(() => {
    fetch(`${API_BASE}/api/instructor-registration`)
      .then(r => r.json())
      .then(setReg)
      .catch(() => {});
  }, []);
  const isFree = reg?.is_free === true;
  return (
    <section ref={ref} className="py-16 sm:py-20 border-t border-border">
      <div className={cn('container mx-auto px-4 transition-opacity duration-700', visible ? 'opacity-100' : 'opacity-0')}>
        <div className="grid lg:grid-cols-2 gap-10 items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary mb-3">Teach on LearnAfrica</p>
            <h2 className="text-3xl font-bold tracking-tight mb-4">Share your knowledge with Africa</h2>
            <p className="text-muted-foreground mb-6">
              Create courses, reach learners across the continent, and earn from your expertise.
              {' '}
              {reg && (reg.error
                ? 'The current instructor registration fee could not be confirmed. Please try again shortly.'
                : isFree
                  ? 'Instructor registration is currently free.'
                  : `Instructor registration is ${reg.currency || 'GHS'} ${Number(reg.fee || 0).toFixed(2)} — a one-time fee.`)}
            </p>
            <div className="flex gap-4 flex-wrap">
              <Link to="/signup/instructor-info">
                <Button size="lg">
                  Become an instructor <ArrowRight className="h-5 w-5 ml-2" />
                </Button>
              </Link>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {[
              { icon: GraduationCap, label: 'Create courses', desc: 'Build lessons, quizzes and resources' },
              { icon: Wallet, label: 'Earn money', desc: 'Get paid for every enrolment' },
              { icon: Users, label: 'Reach students', desc: 'Across Ghana and beyond' },
              { icon: Award, label: 'Get recognised', desc: 'Build your teaching profile' },
            ].map(({ icon: Icon, label, desc }) => (
              <Card key={label} className="p-4">
                <Icon className="h-6 w-6 text-primary mb-2" />
                <p className="font-semibold text-sm">{label}</p>
                <p className="text-xs text-muted-foreground mt-1">{desc}</p>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// ── Final CTA with animated background flourishes ─────────────────────────
function AnimatedFinalCTA() {
  const [ref, visible] = useOnScreen({ threshold: 0.2 });
  return (
    <section ref={ref} className="py-20">
      <div className="container mx-auto px-4">
        <Card className={cn(
          "relative overflow-hidden bg-primary p-12 text-center transition-opacity duration-700",
          visible ? 'opacity-100' : 'opacity-0'
        )}>
          <div className="relative">
            <h2 className="text-3xl font-bold text-primary-foreground mb-4">Ready to Start Learning?</h2>
            <p className="text-primary-foreground/80 mb-8">Join our growing community of African learners today.</p>
            <div className="flex gap-4 justify-center flex-wrap">
              <Link to="/signup"><Button size="lg" variant="secondary">Create Free Account</Button></Link>
              <Link to="/courses"><Button size="lg" variant="outline" className="bg-transparent border-2 border-white text-white hover:bg-white hover:text-primary transition-colors">Explore Courses</Button></Link>
            </div>
          </div>
        </Card>
      </div>
    </section>
  );
}
