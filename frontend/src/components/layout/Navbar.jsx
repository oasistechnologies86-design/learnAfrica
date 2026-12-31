import { useState, useEffect, useCallback } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ThemeToggle } from './ThemeToggle';
import ProfileDropdown from './ProfileDropdown';
import NotificationsDropdown from './NotificationsDropdown';
import { Button } from '../common/Button';
import Logo from '../common/Logo';
import ChristmasLights from './ChristmasLights';
import LogoutButton from '../common/LogoutButton';
import { cn } from '../../lib/utils';
import {
  X, ChevronRight, ArrowLeft, LayoutDashboard, BookOpen, Home, Shield, Trophy, Compass,
  GraduationCap, BarChart2, BookMarked, ShieldCheck, MessageSquare,
  Info, Menu, FileText
} from 'lucide-react';

// Scroll to section by ID or navigate to landing page then scroll
function useScrollTo() {
  const navigate = useNavigate();
  const location = useLocation();

  return useCallback((sectionId) => {
    const doScroll = () => {
      const el = document.getElementById(sectionId);
      if (el) {
        const offset = 80; // navbar height
        const top = el.getBoundingClientRect().top + window.scrollY - offset;
        window.scrollTo({ top, behavior: 'smooth' });
      }
    };
    if (location.pathname === '/') {
      doScroll();
    } else {
      navigate('/');
      setTimeout(doScroll, 400);
    }
  }, [navigate, location.pathname]);
}

export default function Navbar({ authMode = false } = {}) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { isAuthenticated, user, isLoading } = useAuth();
  const location = useLocation();
  const scrollTo = useScrollTo();

  const isStudent    = isAuthenticated && user?.role === 'student';
  const isAdmin      = isAuthenticated && ['admin','superadmin'].includes(user?.role);
  // Approved instructor: role is instructor AND status is approved, OR an admin/superadmin
  const isInstructor = isAuthenticated && (
    isAdmin || (user?.role === 'instructor' && user?.instructor_status === 'approved')
  );
  // Pending or rejected instructor — gets a single Dashboard link only (sees status screen)
  const isPendingInstructor = isAuthenticated &&
    user?.role === 'instructor' &&
    (user?.instructor_status === 'pending' || user?.instructor_status === 'rejected');
  const isPublicPage = location.pathname === '/';
  const isStudentDashboard = isStudent && location.pathname === '/dashboard';

  const scrollToDashboardSection = (sectionId) => {
    const el = document.getElementById(sectionId);
    if (!el) return;
    const headerHeight = document.querySelector('header')?.getBoundingClientRect().height || 108;
    const top = el.getBoundingClientRect().top + window.scrollY - headerHeight - 12;
    window.scrollTo({ top, behavior: 'smooth' });
  };

  // Nav links per role
  const navLinks = isAdmin ? [
    { href: '/',            label: 'Home',        icon: Home },
    { href: '/blog',        label: 'Blog',        icon: FileText },
    { href: '/instructors', label: 'Instructors', icon: GraduationCap },
    { href: '/admin',       label: 'Admin Panel', icon: Shield },
    { href: '/instructor',  label: 'Instructor',  icon: GraduationCap },
  ] : isInstructor ? [
    { href: '/',                        label: 'Home',        icon: Home },
    { href: '/blog',                    label: 'Blog',        icon: FileText },
    { href: '/instructors',             label: 'Instructors', icon: GraduationCap },
    { href: '/instructor',              label: 'Dashboard',   icon: LayoutDashboard },
    { href: '/instructor/courses',      label: 'My Courses',  icon: BookMarked },
    { href: '/instructor/analytics',    label: 'Analytics',   icon: BarChart2 },
  ] : isPendingInstructor ? [
    { href: '/',            label: 'Home',        icon: Home },
    { href: '/blog',        label: 'Blog',        icon: FileText },
    { href: '/instructors', label: 'Instructors', icon: GraduationCap },
    { href: '/instructor',  label: 'Dashboard',   icon: LayoutDashboard },
  ] : isStudent ? [
    { href: '/',            label: 'Home',        icon: Home },
    { href: '/courses',     label: 'Courses',     icon: BookOpen },
    { href: '/instructors', label: 'Instructors', icon: GraduationCap },
    { href: '/blog',        label: 'Blog',        icon: FileText },
    { href: '/dashboard',   label: 'Dashboard',   icon: LayoutDashboard },
  ] : [
    { href: '/',            label: 'Home',        icon: Home },
    { href: '/courses',     label: 'Courses',     icon: BookOpen },
    { href: '/instructors', label: 'Instructors', icon: GraduationCap },
    { href: '/blog',        label: 'Blog',        icon: FileText },
  ];

  // Public destinations use direct page links, including the dedicated About page.
  const pageLinks = [
    { href: '/about', label: 'About', icon: Info },
    { href: '/verify-credential', label: 'Verify Certificate', icon: ShieldCheck },
    { href: '/community', label: 'Community', icon: MessageSquare },
  ];

  // Lock body scroll when mobile menu open
  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const y = window.scrollY;
    document.body.style.position = 'fixed';
    document.body.style.top = `-${y}px`;
    document.body.style.width = '100%';
    document.body.style.overflowY = 'hidden';
    return () => {
      document.body.style.position = '';
      document.body.style.top = '';
      document.body.style.width = '';
      document.body.style.overflowY = '';
      window.scrollTo(0, y);
    };
  }, [isMobileMenuOpen]);

  const closeMenu = () => setIsMobileMenuOpen(false);
  const isActive = (href) => {
    if (href === '/') return location.pathname === '/';
    // Avoid marking a parent destination active alongside its selected child.
    return location.pathname === href || location.pathname.startsWith(`${href}/`);
  };

  if (isLoading && !authMode) return <div className="h-16 bg-background border-b border-border" />;

  // Auth pages use two floating controls only; no coloured or full-width header bar.
  if (authMode) {
    return (
      <div
        role="group"
        aria-label="Authentication page controls"
        className="relative z-[60] mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-3 pt-4 sm:px-6 sm:pt-6"
      >
        <Link
          to="/"
          className="group inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-border/80 bg-card/75 px-3 text-xs font-semibold text-foreground shadow-lg shadow-black/5 backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:bg-primary/10 hover:shadow-primary/10 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:px-4 sm:text-sm"
        >
          <ArrowLeft className="h-[18px] w-[18px] shrink-0 text-primary transition-transform group-hover:-translate-x-0.5" />
          <span>Back to LearnAfrica</span>
        </Link>
        <ThemeToggle responsive />
      </div>
    );
  }

  return (
    <>
      <header className="la-inverted-header sticky top-0 z-[60] w-full border-b border-border bg-background text-foreground shadow-sm">
        <div className="la-header-snowfall" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <span key={i}>❄</span>)}</div>
        <ChristmasLights />
        <div className={cn("container mx-auto flex w-full min-w-0 max-w-full items-center justify-between px-3 sm:px-4 gap-2 sm:gap-4", isAuthenticated ? "h-14 sm:h-16" : "h-16")}>
          {isAuthenticated ? (
            <div className="flex w-full min-w-0 items-center justify-between gap-2 sm:gap-4">
              <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3 lg:flex-none">
                <ProfileDropdown dashboardHeader />
                <div className="min-w-0 flex-1 lg:w-44 lg:flex-none">
                  <p className="text-[11px] font-medium leading-tight text-foreground/70 sm:text-sm">Welcome,</p>
                  <p className="max-w-full truncate text-sm font-bold leading-snug text-foreground sm:text-lg">
                    {user?.name?.trim() || (isAdmin ? 'Administrator' : isInstructor || isPendingInstructor ? 'Instructor' : 'Student')}
                  </p>
                  <p className="hidden text-xs text-muted-foreground sm:block">{user?.last_login && !Number.isNaN(new Date(user.last_login).getTime()) ? `Last login: ${new Date(user.last_login).toLocaleString()}` : `Your ${isAdmin ? 'admin' : isInstructor || isPendingInstructor ? 'instructor' : 'learning'} workspace`}</p>
                </div>
              </div>

              <nav aria-label="Main navigation" className="hidden min-w-0 flex-1 items-center justify-center gap-3 xl:flex xl:gap-5">
                {navLinks.map(link => (
                  <Link key={link.href} to={link.href}
                    className={cn('whitespace-nowrap rounded-md px-2 py-2 text-xs font-semibold transition-colors hover:bg-muted hover:text-foreground xl:text-sm',
                      isActive(link.href) ? 'bg-primary/10 text-primary' : 'text-foreground/75')}>
                    {link.label}
                  </Link>
                ))}
                {pageLinks.map(link => (
                  <Link key={link.href} to={link.href}
                    className={cn('whitespace-nowrap rounded-md px-2 py-2 text-xs font-semibold transition-colors hover:bg-muted hover:text-foreground xl:text-sm',
                      location.pathname.startsWith(link.href) ? 'bg-primary/10 text-primary' : 'text-foreground/75')}>
                    {link.label}
                  </Link>
                ))}
              </nav>

              <div className="relative z-[70] flex shrink-0 items-center gap-1 sm:gap-2">
                <NotificationsDropdown compact />
                <ThemeToggle compact iconOnlyOnMobile />
                <LogoutButton variant="icon" label="Logout" className="text-red-300 dark:text-red-700" />
                <button type="button" onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} aria-label={isMobileMenuOpen ? "Close navigation menu" : "Open navigation menu"} aria-expanded={isMobileMenuOpen} aria-controls="learnafrica-navigation-menu" className="relative z-[90] flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-input bg-card text-foreground shadow-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 xl:hidden">
                  {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                </button>
              </div>
            </div>
          ) : (
            <>

          {/* Logo */}
          <Link
            to={authMode ? '/' : isAdmin ? '/admin' : isInstructor ? '/instructor' : isStudent ? '/dashboard' : '/'}
            className="flex items-center gap-2 shrink-0 hover:opacity-80 transition-opacity"
          >
            <Logo size={44} className="shadow-lg shadow-primary/20" />
            <span className="text-xl font-bold tracking-tight hidden sm:block">
              Learn<span className="text-primary">Africa</span>
            </span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden lg:flex items-center gap-6 flex-1 justify-center">
            {navLinks.map(link => (
              <Link key={link.href} to={link.href}
                className={cn('text-sm font-semibold transition-colors hover:text-primary',
                  isActive(link.href) ? 'text-primary' : 'text-muted-foreground')}>
                {link.label}
              </Link>
            ))}
            {pageLinks.map(link => (
              <Link key={link.href} to={link.href}
                className={cn('text-sm font-semibold transition-colors hover:text-primary',
                  location.pathname.startsWith(link.href) ? 'text-primary' : 'text-muted-foreground')}>
                {link.label}
              </Link>
            ))}

          </nav>

          {/* Desktop right */}
          <div className="hidden lg:flex items-center gap-3 shrink-0">
            <ThemeToggle />
            <div className="h-5 w-px bg-border/60" />
            {authMode ? (
              <Link to="/">
                <Button variant="outline" size="sm" className="gap-2">
                  <ArrowLeft className="h-4 w-4" />
                  Back to LearnAfrica
                </Button>
              </Link>
            ) : isAuthenticated ? (
              <div className="flex items-center gap-3">
                <NotificationsDropdown />
                <ProfileDropdown user={user} />
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/login"><Button variant="ghost" size="sm">Log in</Button></Link>
                <Link to="/signup"><Button size="sm" className="px-5">Get Started</Button></Link>
              </div>
            )}
          </div>

          {/* Mobile: always-visible notifications, theme toggle + hamburger.
              The bell used to exist only in the desktop block (hidden lg:flex),
              so it vanished on phones. It is rendered here for every signed-in
              user; shrink-0 keeps it from colliding with the logo or the
              hamburger, and it is dropped for guests who have no notifications.
              z-[70] keeps the hamburger ABOVE the mobile menu overlay (z-50) so the
              user can always toggle the menu closed — the overlay starts below the
              header (top-16) and never covers this control. */}
          <div className="lg:hidden relative z-[70] isolate ml-auto flex shrink-0 items-center gap-1 min-w-0">
            {!authMode && isAuthenticated && <NotificationsDropdown compact />}
            <ThemeToggle compact />
            {authMode ? (
              <Link to="/" aria-label="Back to LearnAfrica" className="inline-flex h-11 shrink-0 items-center gap-1 rounded-lg border border-input bg-card px-2 text-xs font-semibold text-foreground transition-colors hover:border-primary/50 hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </Link>
            ) : isAuthenticated && <LogoutButton variant="icon" label="Logout" className="dark:text-red-600" />}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label="Toggle menu"
              aria-expanded={isMobileMenuOpen}
              className={cn(
                'relative z-[90] flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border transition-colors active:scale-95 touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
                isMobileMenuOpen
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-input bg-background hover:bg-muted'
              )}
            >
              {isMobileMenuOpen
                ? <X className="h-5 w-5" strokeWidth={2.5} />
                : <Menu className="h-5 w-5" strokeWidth={2.5} />}
            </button>
          </div>
            </>
          )}
        </div>
      </header>

      {isStudentDashboard && (
        <nav aria-label="Dashboard sections" className="relative z-[59] lg:hidden flex min-h-9 items-center justify-center gap-2 border-b border-border bg-background px-3 py-1">
          <button type="button" onClick={() => scrollToDashboardSection('continue-learning')}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-border bg-muted/70 px-3 py-1 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <BookOpen className="h-3.5 w-3.5" /> Progress
          </button>
          <button type="button" onClick={() => scrollToDashboardSection('badges-section')}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-border bg-muted/70 px-3 py-1 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <Trophy className="h-3.5 w-3.5" /> Badges
          </button>
          <button type="button" onClick={() => scrollToDashboardSection('recommendations')}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-border bg-muted/70 px-3 py-1 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <Compass className="h-3.5 w-3.5" /> For You
          </button>
        </nav>
      )}

      {/* ── Mobile Menu Overlay ──
          Starts BELOW the sticky header (top-16 = 4rem) so the header — and the
          hamburger/X toggle inside it — stays visible and clickable at all times. */}
      {isMobileMenuOpen && (
        <div
          id="learnafrica-navigation-menu"
          className={cn("fixed inset-x-0 bottom-0 z-[58] bg-background flex flex-col", isStudentDashboard ? "top-[5.75rem] lg:top-16" : isAuthenticated ? "top-14 sm:top-16" : "top-16")}
        >
          <div className="flex-1 overflow-y-auto">
            <div className="px-4 pt-6 pb-10 space-y-8 max-w-sm mx-auto">

              {/* Main nav links */}
              <nav className="space-y-2">
                <p className="text-3xs font-black uppercase tracking-[0.25em] text-muted-foreground/60 px-3 mb-3">Navigation</p>
                {navLinks.map(link => {
                  const active = isActive(link.href);
                  return (
                    <Link key={link.href} to={link.href} onClick={closeMenu}
                      className={cn(
                        'flex items-center gap-4 rounded-xl px-4 py-3.5 transition-all active:scale-[0.99]',
                        active
                          ? 'bg-primary/10 text-primary border border-primary/20'
                          : 'text-foreground/80 hover:bg-muted active:bg-muted border border-transparent'
                      )}>
                      <link.icon className={cn('h-5 w-5 shrink-0', active ? 'text-primary' : 'text-muted-foreground')} />
                      <span className="text-sm font-semibold">{link.label}</span>
                      <ChevronRight className="h-4 w-4 ml-auto text-muted-foreground/40" />
                    </Link>
                  );
                })}
              </nav>

              {/* Dedicated public pages */}
              <div className="space-y-2">
                <p className="text-3xs font-black uppercase tracking-[0.25em] text-muted-foreground/60 px-3">Quick Links</p>
                {pageLinks.map(link => (
                  <Link key={link.href} to={link.href} onClick={closeMenu}
                    className="w-full flex items-center gap-4 rounded-xl px-4 py-3.5 text-foreground/80 hover:bg-muted border border-transparent transition-all">
                    <link.icon className="h-5 w-5 shrink-0 text-muted-foreground" />
                    <span className="text-sm font-semibold">{link.label}</span>
                    <ChevronRight className="h-4 w-4 ml-auto text-muted-foreground/40" />
                  </Link>
                ))}
              </div>

              {/* Auth / Profile section */}
              <div className="space-y-3 pt-4 border-t border-border">
                <div className="flex justify-between items-center">
                  <ThemeToggle />
                </div>
                {isAuthenticated ? (
                  <>
                    <ProfileDropdown user={user} closeMainMenu={closeMenu} />
                    {/* One shared red logout control with its own confirm dialog */}
                    <LogoutButton onLoggedOut={closeMenu} />
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <Link to="/login" onClick={closeMenu}>
                      <Button variant="outline" className="w-full h-12 rounded-xl">Log In</Button>
                    </Link>
                    <Link to="/signup" onClick={closeMenu}>
                      <Button className="w-full h-12 rounded-xl">Sign Up</Button>
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}


    </>
  );
}
