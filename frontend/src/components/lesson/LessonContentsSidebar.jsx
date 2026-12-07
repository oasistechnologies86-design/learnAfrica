import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle, ChevronRight, FolderOpen, HelpCircle, Lock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { API_BASE } from '@/lib/api';

const authedFetch = (url) => {
  const token = sessionStorage.getItem('auth_token');
  return fetch(`${API_BASE}${url}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
};

/** Course structure (sections + flat lesson list) for the contents sidebar. */
export function useCourseContents(courseId) {
  const [sections, setSections] = useState([]);
  const [allLessons, setAllLessons] = useState([]);

  useEffect(() => {
    if (!courseId) return undefined;
    let cancelled = false;
    authedFetch(`/api/courses/${courseId}`)
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (cancelled || !data?.course) return;
        const secs = (data.course.sections || []).map(s => ({
          ...s,
          lessons: (s.lessons || []).map(l => ({ ...l, is_completed: l.is_completed || l.isCompleted || false })),
        }));
        setSections(secs);
        setAllLessons(secs.flatMap(s => s.lessons));
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [courseId]);

  return { sections, allLessons, setSections, setAllLessons };
}

/** Adds `is-scrolling` to <html> while any region scrolls, so scrollbars only
    take the brand green while the learner is actually scrolling. */
export function useScrollActivity() {
  useEffect(() => {
    const root = document.documentElement;
    let hideTimer;
    const showScrollActivity = () => {
      root.classList.add('is-scrolling');
      window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => root.classList.remove('is-scrolling'), 700);
    };
    document.addEventListener('scroll', showScrollActivity, { capture: true, passive: true });
    window.addEventListener('scroll', showScrollActivity, { passive: true });
    return () => {
      document.removeEventListener('scroll', showScrollActivity, true);
      window.removeEventListener('scroll', showScrollActivity);
      window.clearTimeout(hideTimer);
      root.classList.remove('is-scrolling');
    };
  }, []);
}

// ── Sidebar lesson list ───────────────────────────────────────────────────
// Shows sections with nested lessons (from real API)
export function SidebarContent({ sections, allLessons, lessonId, courseId, onClose }) {
  const [openSections, setOpenSections] = useState(() => {
    const s = new Set();
    sections.forEach(sec => {
      if ((sec.lessons || []).some(l => String(l.id) === String(lessonId)))
        s.add(sec.id);
    });
    if (s.size === 0 && sections.length > 0) s.add(sections[0].id);
    return s;
  });

  useEffect(() => {
    sections.forEach(sec => {
      if ((sec.lessons || []).some(l => String(l.id) === String(lessonId)))
        setOpenSections(prev => new Set([...prev, sec.id]));
    });
  }, [lessonId, sections]);

  const toggle = (id) => setOpenSections(prev => {
    const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n;
  });

  const link = (l) => `/learn/course/${courseId}/lesson/${l.id}`;

  return (
    <div className="space-y-1.5">
      {sections.map(sec => {
        const secLessons = sec.lessons || [];
        const isOpen = openSections.has(sec.id);
        const doneCount = secLessons.filter(l => l.is_completed || l.isCompleted).length;

        return (
          <div key={sec.id}>
            {/* Section header */}
            <button onClick={() => toggle(sec.id)}
              className="rl-sec w-full flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-accent/50 transition-colors text-left">
              <FolderOpen className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <span className="tt2 flex-1 text-xs font-bold text-foreground truncate">{sec.title}</span>
              <span className="ct text-2xs text-muted-foreground shrink-0">{doneCount}/{secLessons.length}</span>
              <ChevronRight className={cn('chev h-3 w-3 text-muted-foreground/60 shrink-0 transition-transform', isOpen && 'rot rotate-90')} />
            </button>

            {isOpen && secLessons.map((l) => {
              const gIdx = allLessons.findIndex(x => String(x.id) === String(l.id));
              const isDone    = l.is_completed || l.isCompleted;
              const isLocked  = gIdx > 0 && !allLessons[gIdx-1]?.is_completed && !allLessons[gIdx-1]?.isCompleted;
              const isCurrent = String(l.id) === String(lessonId);
              const isQuiz    = l.type === 'quiz';

              return (
                <Link key={l.id}
                  to={isLocked ? '#' : link(l)}
                  onClick={e => { if (isLocked) e.preventDefault(); else onClose?.(); }}
                  className={cn(
                    'rl-row flex items-center gap-3 rounded-xl p-3 text-sm transition-all group ml-4',
                    isCurrent  ? 'cur bg-primary text-primary-foreground shadow-lg'
                      : isLocked ? 'lock opacity-50 cursor-not-allowed'
                      : 'hover:bg-accent'
                  )}>
                  <div className={cn(
                    'n flex h-7 w-7 items-center justify-center rounded-full shrink-0 text-xs font-black transition-colors',
                    isDone     ? 'dn bg-success text-white'
                      : isCurrent ? 'bg-white text-primary'
                      : 'bg-muted group-hover:bg-background'
                  )}>
                    {isDone     ? <CheckCircle className="h-4 w-4 stroke-[3px]" />
                      : isLocked ? <Lock className="h-3.5 w-3.5" />
                      : isQuiz   ? <HelpCircle className="h-3.5 w-3.5" />
                      : gIdx + 1}
                  </div>
                  <div className="tx flex-1 min-w-0">
                    <p className="t truncate font-bold tracking-tight leading-tight">{l.title}</p>
                    {isQuiz && (
                      <p className={cn('s text-2xs mt-0.5 font-medium opacity-70',
                        isCurrent ? 'text-primary-foreground' : 'text-muted-foreground')}>
                        {l.is_final ? 'Final Examination' : 'Lesson Test'}
                      </p>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Course contents panel shared by lesson and quiz pages.
 *
 * On desktop it is a flex sibling of the lesson pane: it animates between 20rem
 * and 0 width, so the lesson pane takes the freed space automatically. On mobile
 * it is a drawer that starts below the sticky toolbar.
 */
export function LessonContentsSidebar({
  sections,
  allLessons,
  lessonId,
  courseId,
  showSidebar,
  setShowSidebar,
  desktopContentsOpen,
  setDesktopContentsOpen,
  mobileTopClass = 'top-[var(--la-mobile-contents-top,9rem)]',
}) {
  const completed = allLessons.filter(l => l.is_completed || l.isCompleted).length;
  const percent = allLessons.length ? Math.round((completed / allLessons.length) * 100) : 0;

  return (
    <>
      <aside className={cn(
        'la-aside la-lesson-contents fixed right-0 bottom-0 z-50 w-full sm:w-80 border-l border-border bg-card transition-transform duration-300 lg:relative lg:inset-auto lg:z-30 lg:h-full lg:shrink-0',
        mobileTopClass,
        showSidebar ? 'translate-x-0' : 'translate-x-full',
        desktopContentsOpen ? 'lg:w-80 lg:translate-x-0' : 'lg:w-0 lg:translate-x-full lg:overflow-hidden lg:border-0'
      )}>
        <div className="rl-ai flex flex-col h-full shadow-2xl lg:shadow-none">
          <div className="rl-ah shrink-0 px-4 pt-4 pb-1">
            <div className="rl-pc mb-2 flex items-center gap-3 rounded-xl border border-border bg-background/70 p-3">
              <div className="r relative h-14 w-14 shrink-0">
                <svg viewBox="0 0 48 48" className="h-14 w-14 -rotate-90" aria-label={`Course progress ${percent}%`}>
                  <circle cx="24" cy="24" r="19" fill="none" stroke="currentColor" strokeWidth="4" className="text-muted/80" />
                  <circle cx="24" cy="24" r="19" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" className="text-primary transition-all duration-500" strokeDasharray={`${(percent / 100) * 119.38} 119.38`} />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-xs font-black tabular-nums">{percent}%</span>
              </div>
              <div className="min-w-0">
                <p className="a text-sm font-bold">Course progress</p>
                <p className="b text-xs text-muted-foreground">{completed} of {allLessons.length} lessons completed</p>
              </div>
            </div>
            <h3 className="rl-cl px-2 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">
              Course Content
            </h3>
          </div>
          <div className="rl-al min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 pt-1">
            {sections.length > 0 ? (
              <SidebarContent
                sections={sections}
                allLessons={allLessons}
                lessonId={lessonId}
                courseId={courseId}
                onClose={() => { setShowSidebar(false); setDesktopContentsOpen(true); }}
              />
            ) : (
              <p className="text-xs text-muted-foreground text-center py-4">Loading...</p>
            )}
          </div>
        </div>
      </aside>

      {showSidebar && (
        <div className="la-scrim fixed inset-0 z-10 bg-background/60 backdrop-blur-sm lg:hidden"
          onClick={() => { setShowSidebar(false); setDesktopContentsOpen(true); }} />
      )}
    </>
  );
}
