import { useState, useEffect, useMemo, useCallback } from 'react';
import { useCourseTimeTracking } from '@/lib/useCourseTimeTracking';
import { sanitizeHtml } from '@/lib/sanitizeHtml';
import { EngagementCheckinModal } from '@/components/common/EngagementCheckinModal';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ChevronLeft, ChevronRight, CheckCircle, Play, FileText,
  MessageSquare, BookOpen, Clock, List, X, Save, Lock,
  FolderOpen, ExternalLink, Download, Image as ImageIcon,
  File, ArrowUpRight, HelpCircle, Loader2, AlertTriangle, Sparkles, ClipboardList
} from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { DiscussionBoard } from '@/components/lesson/DiscussionBoard';
import { API_BASE, parseErr } from '@/lib/api';
import { RichTextViewer } from '@/components/common/RichTextEditor';
import { formatHMS, formatDuration } from '@/components/common/TimePicker';
import { getCustomLesson } from '@/components/customLessons/registry';
import CustomLessonFrame from '@/components/customLessons/CustomLessonFrame';
import BoundedYouTubePlayer, { getYouTubeVideoId } from '@/components/common/BoundedYouTubePlayer';

// ── helpers ───────────────────────────────────────────────────────────────
const getEmbedUrl = (url, startSeconds = 0, endSeconds = 0) => {
  if (!url) return null;
  try {
    if (url.includes('youtube.com/watch')) {
      const id = new URL(url).searchParams.get('v');
      if (!id) return null;
      const params = new URLSearchParams();
      if (startSeconds > 0) params.set('start', String(Math.floor(startSeconds)));
      if (endSeconds > 0) params.set('end', String(Math.floor(endSeconds)));
      const query = params.toString();
      return `https://www.youtube.com/embed/${id}${query ? `?${query}` : ''}`;
    }
    if (url.includes('youtu.be/')) {
      const id = url.split('/').pop().split('?')[0];
      if (!id) return null;
      const params = new URLSearchParams();
      if (startSeconds > 0) params.set('start', String(Math.floor(startSeconds)));
      if (endSeconds > 0) params.set('end', String(Math.floor(endSeconds)));
      const query = params.toString();
      return `https://www.youtube.com/embed/${id}${query ? `?${query}` : ''}`;
    }
    if (url.includes('vimeo.com/')) {
      const id = url.split('/').pop().split('?')[0];
      return `https://player.vimeo.com/video/${id}`;
    }
  } catch {}
  return url.startsWith('http') ? url : null;
};

const authedFetch = (url) => {
  const token = sessionStorage.getItem('auth_token');
  return fetch(`${API_BASE}${url}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
};

// ── Resource item (teammate's exact component) ────────────────────────────
const ResourceItem = ({ resource }) => {
  const { title, url, type, file_type } = resource;
  const rtype = type || file_type || 'file';

  const handleOpen  = () => window.open(url, '_blank', 'noopener,noreferrer');
  const handleDownload = async (e) => {
    e.preventDefault(); e.stopPropagation();
    try {
      const res = await fetch(url, { mode: 'cors' });
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl; a.download = title;
      document.body.appendChild(a); a.click();
      document.body.removeChild(a); URL.revokeObjectURL(blobUrl);
    } catch {
      const a = document.createElement('a');
      a.href = url; a.target = '_blank'; a.click();
    }
  };

  return (
    <div onClick={handleOpen}
      className="flex items-center justify-between p-4 rounded-lg bg-card/50 border border-border hover:border-primary/50 hover:bg-card transition-all group cursor-pointer">
      <div className="flex items-center gap-4">
        <div className="p-2 rounded bg-secondary text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
          {rtype === 'image' && <ImageIcon className="h-5 w-5" />}
          {rtype === 'link'  && <ExternalLink className="h-5 w-5" />}
          {(rtype === 'file' || rtype === 'pdf') && <File className="h-5 w-5" />}
          {!['image','link','file','pdf'].includes(rtype) && <File className="h-5 w-5" />}
        </div>
        <div>
          <p className="text-sm font-bold text-foreground">{title}</p>
          <p className="text-3xs text-muted-foreground uppercase tracking-widest">{rtype}</p>
        </div>
      </div>
      <div className="flex items-center">
        {rtype === 'link' ? (
          <div className="text-muted-foreground group-hover:text-primary transition-colors">
            <ArrowUpRight className="h-4 w-4" />
          </div>
        ) : (
          <button onClick={handleDownload}
            className="p-2 -mr-2 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-full transition-all">
            <Download className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
};

// ── Sidebar lesson list ───────────────────────────────────────────────────
// Shows sections with nested lessons (from real API)
function SidebarContent({ sections, allLessons, lessonId, courseId, onClose }) {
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

// ── Main Page ─────────────────────────────────────────────────────────────
export function LessonPage() {
  const { courseId, lessonId } = useParams();
  const navigate = useNavigate();
  const { user, updateProgress } = useAuth();

  // Highlight scrollbars only while a scroll is actively happening.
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

  const [lesson,       setLesson]       = useState(null);
  const [sections,     setSections]     = useState([]);
  const [allLessons,   setAllLessons]   = useState([]);
  const [courseHasCertificate, setCourseHasCertificate] = useState(null);
  const [isCompleted,  setIsCompleted]  = useState(false);
  const [showSidebar,  setShowSidebar]  = useState(false);
  const [desktopContentsOpen, setDesktopContentsOpen] = useState(true);
  const [activeTab,    setActiveTab]    = useState('content');
  const [userNotes,    setUserNotes]    = useState('');
  const [saveStatus,   setSaveStatus]   = useState('idle');
  const [isSaving,     setIsSaving]     = useState(false);
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState(null);
  const [quizMeta, setQuizMeta] = useState(null);
  const [quizMetaLoading, setQuizMetaLoading] = useState(false);
  const [showStartConfirm, setShowStartConfirm] = useState(false);
  const [showStudyTimeWarning, setShowStudyTimeWarning] = useState(false);
  const [buyingExtraAttempt, setBuyingExtraAttempt] = useState(false);
  const [extraAttemptError, setExtraAttemptError] = useState('');

  // Align the mobile contents drawer to the real toolbar height.
  useEffect(() => {
    if (lesson?.type !== 'custom') return undefined;
    const root = document.querySelector('.la-zip-welcome-layout');
    const toolbar = document.querySelector('.la-lesson-toolbar');
    if (!root || !toolbar) return undefined;
    const updateOffset = () => {
      root.style.setProperty('--la-mobile-contents-top', `${Math.max(0, Math.ceil(toolbar.getBoundingClientRect().bottom))}px`);
    };
    updateOffset();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateOffset) : null;
    observer?.observe(toolbar);
    window.addEventListener('resize', updateOffset, { passive: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateOffset);
      root.style.removeProperty('--la-mobile-contents-top');
    };
  }, [lesson?.id, lesson?.type]);


  // Custom lessons expose Notes and Discussion rather than the generic Content
  // and Resources tabs. Select a real custom tab whenever the lesson changes so
  // the reader never opens with an empty tab panel.
  useEffect(() => {
    setActiveTab(lesson?.type === 'custom' ? 'notes' : 'content');
  }, [lesson?.id, lesson?.type]);

  // ── Time tracking (course-wide) ─────────────────────────────────────────
  // Now the single shared implementation (see useCourseTimeTracking), used
  // identically here and in QuizPage, with a visible bar and a 30-minute
  // engagement check-in that this page previously had neither of.
  const { timeSpent, timeRequired, timeEnforce, timeMet, showCheckin, confirmContinue, timeReady, timeLoadError } =
    useCourseTimeTracking(courseId, { ready: !loading });

  const purchaseExtraAttempt = async () => {
    if (buyingExtraAttempt || !quizMeta?.id) return;
    setBuyingExtraAttempt(true);
    setExtraAttemptError('');
    try {
      const token = sessionStorage.getItem('auth_token');
      const response = await fetch(`${API_BASE}/api/quizzes/${quizMeta.id}/extra-attempt/purchase`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ payment_method: 'any', payment_details: {} }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Could not start the extra-attempt payment.');
      if (result.checkout_url) {
        window.location.assign(result.checkout_url);
        return;
      }
      if (result.status === 'success') {
        window.location.reload();
        return;
      }
      throw new Error(result.message || 'Payment is not yet verified. Complete payment before starting the extra attempt.');
    } catch (error) {
      setExtraAttemptError(error.message || 'Could not start payment. Please try again.');
      setBuyingExtraAttempt(false);
    }
  };

  // Fetch lesson detail from real API
  useEffect(() => {
    if (!lessonId || lessonId === 'undefined') {
      setError('Invalid lesson'); setLoading(false); return;
    }
    let cancelled = false;
    setLoading(true); setError(null);
    authedFetch(`/api/courses/${courseId}/lessons/${lessonId}`)
      .then(async r => {
        const data = await r.json();
        if (r.status === 403) {
          // Not enrolled - redirect to course page instead of error screen
          if (!cancelled) navigate(`/courses/${courseId}`, { replace: true });
          return null;
        }
        if (!r.ok) throw new Error(data.error || data.message || 'Lesson not found');
        return data;
      })
      .then(d => { if (!cancelled && d) { setLesson(d.lesson); setIsCompleted(!!d.lesson?.isCompleted); setActiveTab(d.lesson?.type === 'custom' ? 'notes' : 'content'); } })
      .catch(e => { if (!cancelled) setError(e.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [courseId, lessonId]);

  // Fetch course structure (sections + flat lessons for nav)
  useEffect(() => {
    if (!courseId) return;
    let cancelled = false;
    authedFetch(`/api/courses/${courseId}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (cancelled || !data?.course) return;
        setCourseHasCertificate(!!data.course.has_certificate);
        const secs = (data.course.sections || []).map(s => ({
          ...s,
          lessons: (s.lessons || []).map(l => ({
            ...l, is_completed: l.is_completed || l.isCompleted || false
          }))
        }));
        setSections(secs);
        setAllLessons(secs.flatMap(s => s.lessons));
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [courseId]);

  // Load the quiz rules for the information screen only. This GET request does
  // not create an attempt or start the quiz timer.
  useEffect(() => {
    if (!courseId || !lessonId || lesson?.type !== 'quiz') {
      setQuizMeta(null);
      return;
    }
    let cancelled = false;
    setQuizMetaLoading(true);
    const token = sessionStorage.getItem('auth_token');
    fetch(`${API_BASE}/api/courses/${courseId}/quizzes/${lessonId}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then(async response => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || 'Could not load test information');
        return data.quiz;
      })
      .then(data => { if (!cancelled) setQuizMeta(data || null); })
      .catch(() => { if (!cancelled) setQuizMeta(null); })
      .finally(() => { if (!cancelled) setQuizMetaLoading(false); });
    return () => { cancelled = true; };
  }, [courseId, lessonId, lesson?.type]);

  // Keep completed flags in sync after marking complete
  const syncDone = useCallback((lid) => {
    setSections(p => p.map(s => ({ ...s, lessons: s.lessons.map(l =>
      String(l.id) === String(lid) ? { ...l, is_completed: true, isCompleted: true } : l
    )})));
    setAllLessons(p => p.map(l =>
      String(l.id) === String(lid) ? { ...l, is_completed: true, isCompleted: true } : l
    ));
  }, []);

  // Load notes
  useEffect(() => {
    if (user?.id && lessonId) {
      const key = `notes_user_${user.id}_${courseId}_${lessonId}`;
      setUserNotes(localStorage.getItem(key) || '');
    }
  }, [user?.id, courseId, lessonId]);

  const currentIndex = useMemo(
    () => allLessons.findIndex(l => String(l.id) === String(lessonId)),
    [allLessons, lessonId]
  );
  const prevLesson = currentIndex > 0                      ? allLessons[currentIndex - 1] : null;
  const nextLesson = currentIndex < allLessons.length - 1 ? allLessons[currentIndex + 1] : null;
  const currentLessonFinished = isCompleted || lesson?.isCompleted;
  const isQuizLesson = lesson?.type === 'quiz';
  const isLastLesson = currentIndex === allLessons.length - 1 && allLessons.length > 0;
  const isEditorialWelcomeLesson = String(courseId) === '70d18cfa-6322-430f-ad72-093fbb192d5d' && String(lesson?.id || '') === 'b4fe4263-27cb-442c-9977-e00ff9189f20';
  // Apply the ZIP reference reader shell consistently to every registered custom lesson.
  const isCustomLesson = lesson?.type === 'custom';
  const courseTitle = lesson?.courseTitle || (isEditorialWelcomeLesson ? 'Introduction to Web Development' : '');

  const handleMarkComplete = async () => {
    if (currentLessonFinished || isQuizLesson) return false;
    setIsSaving(true);
    try {
      await updateProgress(courseId, lessonId);
      setIsCompleted(true);
      setLesson(p => p ? { ...p, isCompleted: true } : p);
      syncDone(lessonId);
      return true;
    } catch (e) {
      console.error(e);
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  // Custom lessons are completed deliberately by the learner at the end of the page.

  const handleSaveNotes = async () => {
    if (!user?.id) return;
    setSaveStatus('saving');
    const key = `notes_user_${user.id}_${courseId}_${lessonId}`;
    localStorage.setItem(key, userNotes);
    await new Promise(r => setTimeout(r, 800));
    setSaveStatus('success');
    setTimeout(() => setSaveStatus('idle'), 3000);
  };

  // ── Guards ────────────────────────────────────────────────────────────
  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );

  if (error || !lesson) return (
    <div className="flex flex-col bg-background font-sans antialiased text-foreground">
      <header className="border-b border-border bg-background/95 backdrop-blur p-4">
        <Link to={`/courses/${courseId}`}
          className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-primary transition-colors">
          <ChevronLeft className="h-4 w-4" /> Back to Course
        </Link>
      </header>
      <main className="flex-1 flex items-center justify-center p-6">
        <div className="text-center space-y-4 max-w-sm">
          <div className="w-16 h-16 mx-auto rounded-full bg-destructive/10 flex items-center justify-center">
            <AlertTriangle className="h-7 w-7 text-destructive" />
          </div>
          <h2 className="text-xl font-bold">Lesson Not Available</h2>
          <p className="text-sm text-muted-foreground">{error || 'Could not load this lesson.'}</p>
          <Link to={`/courses/${courseId}`}><Button variant="outline">← Back to Course</Button></Link>
        </div>
      </main>
    </div>
  );

  const videoStartSeconds = Math.max(0, Number(lesson.video_start_seconds) || 0);
  const videoEndSeconds = Math.max(0, Number(lesson.video_end_seconds) || 0);
  const embedUrl = getEmbedUrl(lesson.videoUrl || lesson.video_url || '', videoStartSeconds, videoEndSeconds);
  const isIframe   = embedUrl && (embedUrl.includes('youtube.com/embed') || embedUrl.includes('vimeo.com'));
  const youtubeUrl = lesson.videoUrl || lesson.video_url || '';
  const isYouTube = !!getYouTubeVideoId(youtubeUrl);
  const resources  = lesson.resources || [];

  // Desktop controls stay comfortably sized; the mobile bottom bar uses its own compact sizing.
  const navBtnClass = "h-11 min-w-[124px] px-4 border-2 border-primary text-primary hover:bg-primary hover:text-primary-foreground transition-all duration-200 flex items-center justify-center gap-2 shrink-0 text-sm font-semibold shadow-sm";
  const mobileNavBtnClass = "rl-nb h-9 min-w-0 w-full px-1.5 sm:px-2 border-2 border-primary text-primary hover:bg-primary hover:text-primary-foreground transition-colors flex items-center justify-center gap-1 sm:gap-1.5 text-[10px] sm:text-xs font-semibold shadow-sm";

  return (
    <div className={cn(
      "la-lesson-workspace flex min-h-screen flex-col bg-background font-sans antialiased text-foreground lg:h-[calc(100dvh-4rem)] lg:min-h-0 lg:overflow-hidden",
      isCustomLesson && "la-zip-welcome-layout la-shell",
      isCustomLesson && (desktopContentsOpen ? "contents-open" : "contents-collapsed")
    )}>
      <EngagementCheckinModal show={showCheckin} onContinue={confirmContinue} />

      {/* Lesson toolbar follows the mobile and desktop reference screenshots. */}
      <header className="la-lesson-toolbar rl-tb sticky top-16 z-[55] shrink-0 border-b border-border bg-background/95 shadow-sm backdrop-blur lg:relative lg:top-auto">
        <div className="rl-tbin mx-auto w-full max-w-[1600px] px-3 sm:px-5 lg:px-7">
          {/* Mobile: back arrow, centred lesson count/progress, contents icon. */}
          <div className="rl-m grid min-h-14 grid-cols-[40px_minmax(0,1fr)_40px] items-center gap-3 py-2 lg:hidden">
            {showSidebar ? <span aria-hidden="true" className="h-10 w-10" /> : (
              <button type="button" onClick={() => navigate(`/courses/${courseId}`)} aria-label="Back to course" className="rl-ib rl-back inline-flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-primary">
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}
            <div className="rl-mid mx-auto w-full max-w-[220px] text-center">
              <p className="text-sm font-bold leading-tight text-foreground">Lesson {currentIndex + 1} of {allLessons.length || 1}</p>
              <div className="rl-bar mx-auto mt-2 h-1.5 w-full max-w-[210px] overflow-hidden rounded-full bg-muted">
                <div className="rl-fill h-full rounded-full bg-primary transition-all duration-500"
                  style={{ width: `${allLessons.length ? Math.round((allLessons.filter(l => l.is_completed || l.isCompleted).length / allLessons.length) * 100) : 0}%` }} />
              </div>
            </div>
            <Button type="button" variant="ghost" size="icon"
              onClick={() => setShowSidebar(open => !open)}
              aria-label={showSidebar ? "Close course contents" : "Open course contents"} className="rl-ib rl-gh h-10 w-10 justify-self-end">
              {showSidebar ? <X className="h-5 w-5 text-destructive" /> : <List className="h-5 w-5" />}
            </Button>
          </div>
          {timeEnforce && timeRequired > 0 && (() => {
            const requiredTimeMet = timeMet && timeSpent >= timeRequired;
            const statusClass = requiredTimeMet ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400';
            return (
              <div className={cn('flex items-center justify-center gap-2 pb-2 text-[11px] leading-none lg:hidden', statusClass)} aria-live="polite">
                {requiredTimeMet ? <CheckCircle className="h-3.5 w-3.5 shrink-0" /> : <Clock className="h-3.5 w-3.5 shrink-0" />}
                <span className="font-semibold">Required Study Time</span>
                <span className="font-bold tabular-nums">{formatHMS(timeSpent)} / {formatHMS(timeRequired)}</span>
                {requiredTimeMet && <span className="font-bold">Completed</span>}
              </div>
            );
          })()}
          {/* Desktop: course breadcrumb, progress, study time and contents. */}
          <div className="rl-d hidden min-h-14 items-center gap-4 py-2 lg:flex">
            <Link to={`/courses/${courseId}`} className="rl-bl inline-flex shrink-0 items-center gap-2 text-xs font-semibold text-muted-foreground hover:text-primary">
              <ChevronLeft className="h-4 w-4" /><span>Back to Course</span>
            </Link>
            {courseTitle && <>
              <span className="rl-vd h-5 w-px bg-border" />
              <p className="rl-ct max-w-[220px] shrink-0 truncate text-xs font-bold text-foreground">{courseTitle}</p>
            </>}
            <div className="rl-bar rl-bar-d h-1.5 min-w-[100px] max-w-[220px] flex-1 overflow-hidden rounded-full bg-muted">
              <div className="rl-fill h-full rounded-full bg-primary transition-all duration-500"
                style={{ width: `${allLessons.length ? Math.round((allLessons.filter(l => l.is_completed || l.isCompleted).length / allLessons.length) * 100) : 0}%` }} />
            </div>
            <span className="rl-cnt shrink-0 text-[10px] font-bold tabular-nums text-muted-foreground">Lesson {currentIndex + 1} of {allLessons.length || 1}</span>
            <div className="rl-st ml-auto flex shrink-0 flex-col items-end leading-tight" aria-live="polite">
              {timeEnforce && timeRequired > 0 ? (() => {
                const requiredTimeMet = timeMet && timeSpent >= timeRequired;
                const statusClass = requiredTimeMet ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400';
                return <>
                  <span className={cn('text-[10px] font-semibold uppercase tracking-wider', statusClass)}>Required Study Time{requiredTimeMet ? ' · Completed' : ''}</span>
                  <span className={cn('text-xs font-bold tabular-nums', statusClass)}>{formatHMS(timeSpent)} / {formatHMS(timeRequired)}</span>
                </>;
              })() : <span className="text-[10px] text-muted-foreground">Required Study Time not set</span>}
            </div>
            <Button type="button" variant="outline" size="sm"
              onClick={() => setDesktopContentsOpen(open => !open)}
              aria-label="Toggle course contents" className="rl-cb h-9 shrink-0 gap-1.5 px-2.5 text-xs font-semibold">
              <List className="h-4 w-4" /><span>Contents</span>
            </Button>
          </div>
        </div>
      </header>


      <div className="la-body flex flex-1 lg:overflow-hidden lg:min-h-0">

        {/* ── MAIN (scrollable) ── */}
        <main id="la-main" className={cn("la-main la-lesson-reading-pane min-w-0 flex-1 overflow-visible px-4 sm:px-6 lg:px-8 py-6 lg:overflow-y-auto lg:overscroll-contain lg:min-h-0")}>

          {/* CUSTOM PAGE lesson - plug in a pre-built React component.
              For custom pages, we render the lesson meta (title + duration + completed
              indicator) ABOVE the custom component so students see what lesson they're
              on before diving into the content. Video/text/quiz lessons keep the
              current layout (meta below the body). */}
          {lesson.type === 'custom' ? (() => {
            const registryEntry = getCustomLesson(lesson.component_key || lesson.componentKey);
            return (
              <div className="custom-lesson-content w-full min-w-0 max-w-none">
                {registryEntry?.component ? (
                  <div className="w-full min-w-0">
                    {(() => {
                      const Component = registryEntry.component;
                      return (
                        <CustomLessonFrame
                          lesson={lesson}
                          mode="student"
                          studentId={user?.id}
                          onComplete={handleMarkComplete}
                          isCompleted={!!currentLessonFinished}
                          isSaving={isSaving}
                          navigationOpen={desktopContentsOpen}
                          variant={isCustomLesson ? "zip-welcome" : "default"}
                        >
                          <Component student={user} lesson={lesson} layoutVariant={isCustomLesson ? "zip-welcome" : "default"} />
                        </CustomLessonFrame>
                      );
                    })()}
                    {/* Custom-reader desktop navigation mirrors the reference footer.
                        Completion remains inside CustomLessonFrame at the end of the reading. */}
                    <nav className="hidden lg:flex w-full max-w-[900px] mx-auto items-center justify-between gap-4 px-8 pb-8"
                      aria-label="Lesson navigation">
                      <div className="flex flex-1 justify-start">
                        {prevLesson ? (
                          <Link to={`/learn/course/${courseId}/lesson/${prevLesson.id}`}>
                            <Button type="button" variant="outline" className="h-10 gap-2 border-2 border-primary px-4 text-sm">
                              <ChevronLeft className="h-4 w-4" />
                              Previous
                            </Button>
                          </Link>
                        ) : <span aria-hidden="true" />}
                      </div>
                      <div className="flex flex-1 justify-end">
                        <Button type="button" variant="outline" className="h-10 gap-2 px-4 text-sm"
                          onClick={() => nextLesson && navigate(`/learn/course/${courseId}/lesson/${nextLesson.id}`)}
                          disabled={!currentLessonFinished || !nextLesson}
                          aria-label={nextLesson ? `Next lesson: ${nextLesson.title}` : "No next lesson"}>
                          Next
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </div>
                    </nav>
                  </div>
                ) : (
                  <Card className="p-6 border-warning/40 bg-warning/5">
                    <p className="text-sm font-semibold text-warning">
                      This custom page is no longer available.
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      The component "{lesson.component_key || lesson.componentKey || 'unknown'}" isn't
                      registered. Contact your instructor.
                    </p>
                  </Card>
                )}
              </div>
            );
          })() : embedUrl && (
            <>
              {/* Video is constrained to the same column as the rest of the lesson
                  (max-width of 720px on desktop) and centred, so it no longer dominates wide desktops.
                  aspect-video keeps a responsive 16:9 frame. */}
              <div className={cn(
                "w-full mx-auto max-w-[900px]",
                desktopContentsOpen ? "lg:max-w-[760px]" : "lg:max-w-[1120px]"
              )}>
                <div className="aspect-video w-full bg-slate-950 relative shadow-inner rounded-none overflow-hidden">
                  {isYouTube ? (
                    <BoundedYouTubePlayer
                      url={youtubeUrl}
                      startSeconds={videoStartSeconds}
                      endSeconds={videoEndSeconds}
                      title={lesson.title}
                    />
                  ) : isIframe ? (
                    <iframe src={embedUrl} className="w-full h-full" allowFullScreen
                      title={lesson.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" />
                  ) : (
                    <video
                      controls
                      className="w-full h-full object-cover"
                      preload="none"
                      onLoadedMetadata={e => {
                        if (videoStartSeconds > 0) e.currentTarget.currentTime = videoStartSeconds;
                      }}
                      onPlay={e => {
                        const video = e.currentTarget;
                        if (videoEndSeconds > 0 && video.currentTime >= videoEndSeconds - 0.25) {
                          // Replay the bounded lesson section from its configured start.
                          video.currentTime = videoStartSeconds;
                        }
                      }}
                      onTimeUpdate={e => {
                        const current = e.currentTarget.currentTime || 0;
                        if (videoEndSeconds > 0 && current >= videoEndSeconds) {
                          e.currentTarget.pause();
                          e.currentTarget.currentTime = videoEndSeconds;
                        }
                      }}
                      onSeeking={e => {
                        if (e.currentTarget.currentTime < videoStartSeconds) e.currentTarget.currentTime = videoStartSeconds;
                        if (videoEndSeconds > 0 && e.currentTarget.currentTime > videoEndSeconds) e.currentTarget.currentTime = videoEndSeconds;
                      }}
                    >
                      <source src={embedUrl} type="video/mp4" />
                    </video>
                  )}
                </div>
              </div>
            </>
          )}


          {/* Video/text lesson title and details appear before the learning content. Custom
                        pages provide their own heading, and quizzes have a separate information screen. */}
                    {lesson.type !== 'custom' && !isQuizLesson && (
                      <div className="w-full max-w-4xl mx-auto mb-2 sm:mb-4 lg:mb-2">
                        <h1 className="text-lg sm:text-2xl font-semibold tracking-tight mb-1.5 sm:mb-2">{lesson.title}</h1>
                        {currentLessonFinished && <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-success/10 px-3 py-1 text-xs font-semibold text-success"><CheckCircle className="h-3.5 w-3.5" /> Completed</p>}
                      </div>
                    )}

                    {/* Desktop lesson actions sit directly below the lesson title,
                        matching the supplied desktop reference. Mobile keeps its
                        fixed bottom navigation. */}
                    {lesson.type !== 'custom' && !isQuizLesson && (
                      <div className="sticky top-0 z-30 hidden lg:flex w-full max-w-4xl mx-auto items-center justify-between gap-4 border-b border-border bg-background/95 py-3 mb-2 lg:mb-3 shadow-sm backdrop-blur">
                        <div className="flex flex-1 justify-start">
                          {prevLesson && (
                            <Link to={`/learn/course/${courseId}/lesson/${prevLesson.id}`}>
                              <Button variant="outline" className={navBtnClass}>
                                <ChevronLeft className="h-5 w-5" />
                                <span>Previous</span>
                              </Button>
                            </Link>
                          )}
                        </div>
                        <div className="flex flex-1 justify-center">
                          {!currentLessonFinished ? (
                            <Button onClick={handleMarkComplete} disabled={isSaving}
                              className="w-full max-w-[190px] h-11 px-4 font-bold uppercase tracking-wide text-xs sm:text-sm shadow-md active:scale-95 transition-all flex items-center justify-center gap-2">
                              <CheckCircle className="h-4 w-4 shrink-0" />
                              <span>{isSaving ? 'Saving...' : 'Mark Complete'}</span>
                            </Button>
                          ) : (
                            <div className="px-4 py-2 rounded-full bg-success/10 border border-success/20 flex items-center gap-2">
                              <CheckCircle className="h-3.5 w-3.5 text-success" />
                              <span className="text-3xs font-black uppercase tracking-tighter text-success">Completed</span>
                            </div>
                          )}
                        </div>
                        <div className="flex flex-1 justify-end">
                          <Button variant="outline" className={navBtnClass}
                            onClick={() => nextLesson && navigate(`/learn/course/${courseId}/lesson/${nextLesson.id}`)}
                            disabled={!currentLessonFinished || !nextLesson}>
                            <span>Next</span>
                            <ChevronRight className="h-5 w-5" />
                          </Button>
                        </div>
                      </div>
                    )}

          {/* Safety fallback: if none of the above rendered anything,
              show a helpful placeholder instead of a blank white page. */}
          {lesson.type !== 'custom'
            && lesson.type !== 'text'
            && !embedUrl
            && !lesson.text_content
            && !lesson.textContent
            && lesson.type !== 'quiz' && (
            <Card className="p-6 bg-muted/20 border-dashed">
              <div className="text-center py-8">
                <FileText className="h-8 w-8 text-muted-foreground/40 mx-auto mb-3" />
                <p className="text-sm font-semibold text-muted-foreground">No content yet</p>
                <p className="text-xs text-muted-foreground/70 mt-1 max-w-md mx-auto">
                  This lesson doesn't have a video, notes, or custom content set. The instructor will add content soon.
                </p>
              </div>
            </Card>
          )}

          <div className={cn(lesson.type === 'custom' ? (isEditorialWelcomeLesson ? 'w-full max-w-none py-2' : 'w-full max-w-none py-8') : 'max-w-4xl mx-auto py-3 sm:py-4 lg:py-5', isEditorialWelcomeLesson && 'rl-pad rl-wrap')}>


            {/* Tabs (Content/Resources/Notes/Discussion) never apply to quiz
                lessons - a quiz gets its own clean, dedicated screen below
                instead of being buried inside a tab. */}
            {!isQuizLesson && (
            <>
            {/* ── TABS ── */}
            <div className="rl-tabs border-b border-border mb-4 sm:mb-5 w-full max-w-full overflow-hidden">
              <div className="rl-tabrow flex items-center gap-3 sm:gap-10 overflow-x-auto pb-px">
                {(lesson.type === 'custom'
                  ? ['notes','discussion']
                  : ['content','resources','notes','discussion']
                ).map(id => (
                  <button key={id} onClick={() => setActiveTab(id)}
                    className={cn(
                      'rl-tab flex items-center gap-1.5 sm:gap-2 pb-4 text-xs sm:text-sm font-bold transition-all whitespace-nowrap capitalize border-b-2 tracking-wide shrink-0',
                      activeTab === id
                        ? 'on border-primary text-primary translate-y-[1px]'
                        : 'border-transparent text-muted-foreground hover:text-foreground'
                    )}>
                    {id === 'content'    && <FileText    className="h-4 w-4 shrink-0" />}
                    {id === 'resources'  && <FolderOpen  className="h-4 w-4 shrink-0" />}
                    {id === 'notes'      && <BookOpen    className="h-4 w-4 shrink-0" />}
                    {id === 'discussion' && <MessageSquare className="h-4 w-4 shrink-0" />}
                    <span>{id}</span>
                    {id === 'resources' && resources.length > 0 && (
                      <span className="ml-0.5 bg-primary/15 text-primary text-3xs font-black w-4 h-4 rounded-full flex items-center justify-center">
                        {resources.length}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* ── TAB CONTENT ── */}
            <div className="rl-tc min-h-[300px] leading-relaxed">

              {/* Content */}
              {activeTab === 'content' && (
                <div>
                  {(lesson.description || lesson.text_content || lesson.textContent || lesson.content) ? (
                    <div className="rounded-2xl border border-border bg-card/60 p-3 sm:p-6 shadow-sm text-left">
                      {lesson.description && <p className="mb-5 max-w-none text-left text-sm sm:text-base leading-relaxed text-muted-foreground">{lesson.description}</p>}
                      {(lesson.text_content || lesson.textContent || lesson.content) && <RichTextViewer html={lesson.text_content || lesson.textContent || lesson.content || ''} className="max-w-none px-3 py-4 sm:p-6 text-left text-sm sm:text-base" />}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-border px-5 py-10 text-center">
                      <FileText className="mx-auto mb-3 h-8 w-8 text-muted-foreground/40" />
                      <p className="text-sm font-semibold text-muted-foreground">No written content for this lesson.</p>
                    </div>
                  )}
                  {isQuizLesson && !currentLessonFinished && (
                    <div className="mt-6">
                      <Link to={`/learn/course/${courseId}/quiz/${lessonId}`}>
                        <Button size="lg" className="w-full gap-2">
                          <HelpCircle className="h-5 w-5" /> Start Quiz
                        </Button>
                      </Link>
                    </div>
                  )}
                </div>
              )}

              {/* Resources - real lesson resources from API */}
              {activeTab === 'resources' && (
                <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <h3 className="text-lg font-bold mb-4">Lesson Resources</h3>
                  {resources.length > 0 ? (
                    <div className="space-y-3">
                      {resources.map((res, i) => (
                        <ResourceItem key={res.id || i} resource={res} />
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-10 border border-dashed border-border rounded-xl">
                      <Download className="h-8 w-8 mx-auto text-muted-foreground/20 mb-3" />
                      <p className="text-muted-foreground">No resources available for this lesson.</p>
                    </div>
                  )}
                </div>
              )}

              {/* Notes */}
              {activeTab === 'notes' && (
                <Card className="rl-card p-6 sm:p-8 border-dashed bg-muted/30 relative overflow-hidden">
                  <div className="rl-nh flex items-center justify-between mb-4 gap-4">
                    <h3 className="font-bold text-lg tracking-tight text-foreground flex items-center gap-2 shrink-0">
                      <FileText className="h-5 w-5 text-primary" /> Quick Notes
                    </h3>
                    <div className={cn(
                      'rl-saved flex items-center gap-2 px-2 sm:px-3 py-1.5 rounded-full bg-success/10 border border-success/20 transition-all duration-500',
                      saveStatus === 'success' ? 'on opacity-100 scale-100' : 'opacity-0 scale-95 pointer-events-none'
                    )}>
                      <CheckCircle className="h-3.5 w-3.5 text-success" />
                      <span className="hidden sm:inline text-3xs font-bold uppercase tracking-tight text-success whitespace-nowrap">
                        Saved
                      </span>
                    </div>
                  </div>
                  <div className="rl-ta relative group">
                    <textarea value={userNotes}
                      onChange={e => { setUserNotes(e.target.value); if (saveStatus === 'success') setSaveStatus('idle'); }}
                      placeholder="Type your study notes here..."
                      className="w-full min-h-[220px] rounded-xl border border-input bg-background/50 px-4 py-3 text-sm focus:ring-2 focus:ring-primary/20 outline-none resize-none transition-all mb-4 placeholder:text-muted-foreground/50" />
                    {!userNotes.trim() && (
                      <div className="rl-empty absolute inset-0 flex flex-col items-center justify-center pointer-events-none opacity-20 transition-opacity group-focus-within:opacity-0">
                        <BookOpen className="h-8 w-8 mb-2" />
                        <p className="text-3xs font-bold uppercase tracking-widest">Empty Workspace</p>
                      </div>
                    )}
                  </div>
                  <div className="rl-sw flex justify-center">
                    <Button onClick={handleSaveNotes}
                      disabled={saveStatus === 'saving' || !userNotes.trim()}
                      variant={saveStatus === 'success' ? 'outline' : 'default'}
                      className={cn(
                        'rl-save font-bold uppercase tracking-wider text-2xs sm:text-xs h-10 px-8 flex items-center gap-2 transition-all duration-300',
                        saveStatus === 'success' && 'ok border-success text-success hover:bg-success/5',
                        !userNotes.trim() && 'opacity-50 cursor-not-allowed grayscale'
                      )}>
                      {saveStatus === 'saving' ? (
                        <><div className="h-3 w-3 border-2 border-current border-t-transparent rounded-full animate-spin" /><span>Syncing...</span></>
                      ) : saveStatus === 'success' ? (
                        <><CheckCircle className="h-3.5 w-3.5" /><span>Saved</span></>
                      ) : (
                        <><Save className="h-3.5 w-3.5" /><span>Save Session Notes</span></>
                      )}
                    </Button>
                  </div>
                </Card>
              )}

              {/* Discussion - real DiscussionBoard */}
              {activeTab === 'discussion' && (
                <DiscussionBoard courseId={courseId} lessonId={lessonId} layoutVariant={isCustomLesson ? "zip-welcome" : "default"} />
              )}
            </div>
            </>
            )}

            {/* Quiz information screen. The student sees the rules before an
                attempt is created or the quiz timer can begin. */}
            {isQuizLesson && (
              <>
              <div className="max-w-2xl mx-auto py-5 sm:py-6 px-4">
                <div className="text-left mb-5">
                  <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center mb-3">
                    <HelpCircle className="h-5 w-5 text-primary" />
                  </div>
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary mb-2">
                    {lesson.is_final ? 'Final Examination' : 'Lesson Test'}
                  </p>
                  <h2 className="text-lg sm:text-xl font-bold mb-2">{lesson.title || (lesson.is_final ? 'Final Examination' : 'Lesson Test')}</h2>
                  <p className="text-sm text-muted-foreground leading-relaxed max-w-xl">
                    {lesson.description || (lesson.is_final
                      ? courseHasCertificate === true
                        ? 'Passing this Final Examination contributes to course completion and certificate eligibility, provided all course requirements are met.'
                        : courseHasCertificate === false
                          ? 'Passing this Final Examination contributes to course completion. This course does not offer a certificate.'
                          : 'Review the assessment rules below before starting. Your result contributes to course completion according to the course requirements.'
                      : 'Review the assessment rules below before starting. Your result will be recorded when you submit the Lesson Test.')}
                  </p>
                </div>

                {quizMetaLoading ? (
                  <Card className="p-5 text-center text-sm text-muted-foreground">Loading test information…</Card>
                ) : quizMeta ? (
                  <Card className="p-3 sm:p-4 mb-4">
                    <h3 className="font-bold text-sm mb-3 flex items-center gap-2">
                      <ClipboardList className="h-5 w-5 text-primary" /> Before you begin
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-lg bg-muted/60 p-3">
                        <p className="text-xs text-muted-foreground mb-1">Number of questions</p>
                        <p className="text-base font-bold">{Number(quizMeta.questions_for_attempt_count ?? quizMeta.question_count ?? 0)}</p>
                      </div>
                      <div className="rounded-lg bg-muted/60 p-3">
                        <p className="text-xs text-muted-foreground mb-1">Time allowed</p>
                        <p className="text-sm font-bold">{quizMeta.timer_enabled && Number(quizMeta.duration_seconds) > 0
                          ? formatDuration(Number(quizMeta.duration_seconds))
                          : 'No time limit'}</p>
                      </div>
                      <div className="rounded-lg bg-muted/60 p-3">
                        <p className="text-xs text-muted-foreground mb-1">Attempts remaining</p>
                        <p className="text-sm font-bold">{quizMeta.attempts_enabled && Number(quizMeta.max_attempts) > 0
                          ? `${Math.max(0, Number(quizMeta.attempts_remaining ?? quizMeta.max_attempts))} of ${Number(quizMeta.effective_max_attempts ?? quizMeta.max_attempts)} available`
                          : 'Unlimited attempts'}</p>
                        {quizMeta.attempts_enabled && Number(quizMeta.max_attempts) > 0 && (
                          <p className="text-xs text-muted-foreground mt-1">Completed attempts in this allowance period: {Number(quizMeta.attempts_used || 0)}</p>
                        )}
                      </div>
                      <div className="rounded-lg bg-muted/60 p-3">
                        <p className="text-xs text-muted-foreground mb-1">Passing score</p>
                        <p className="text-sm font-bold">{Number(quizMeta.pass_score ?? 70)}%</p>
                      </div>
                      {quizMeta.attempts_enabled && Number(quizMeta.max_attempts) > 0 && Number(quizMeta.extra_attempt_price) > 0 && (
                        <div className="rounded-lg bg-muted/60 p-3">
                          <p className="text-xs text-muted-foreground mb-1">Extra attempt fee</p>
                          <p className="text-sm font-bold">GHS {Number(quizMeta.extra_attempt_price).toFixed(2)}</p>
                          <p className="text-xs text-muted-foreground mt-1">Only applies after your included attempts are used and payment is verified.</p>
                        </div>
                      )}
                    </div>
                    <div className="mt-3 rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs text-muted-foreground space-y-1">
                      <p className="font-semibold text-foreground">Please note</p>
                      {quizMeta.timer_enabled && Number(quizMeta.duration_seconds) > 0 ? (
                        <p>Your {formatDuration(Number(quizMeta.duration_seconds))} countdown starts when you begin. It continues if you leave this page, so submit your answers before it reaches zero.</p>
                      ) : (
                        <p>There is no countdown for this assessment. Take the time you need to complete and submit your answers.</p>
                      )}
                      <p>Your result is marked using the instructor’s passing score.</p>
                    </div>
                    {quizMeta.attempts_enabled && Number(quizMeta.max_attempts) > 0 && (
                      <div className="mt-3 rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs text-muted-foreground space-y-1">
                        <p className="font-semibold text-foreground">{Number(quizMeta.extra_attempt_price) > 0 ? 'About extra attempts' : 'When you use your attempts'}</p>
                        {Number(quizMeta.extra_attempt_price) > 0 ? (
                          <p>After your included attempts are used, a verified payment of GHS {Number(quizMeta.extra_attempt_price).toFixed(2)} adds one attempt. {lesson.is_final ? 'When you pass this Final Examination for the first time, the attempt allowances for quizzes across this course reset to the instructor’s original settings.' : allLessons.some(item => item.is_final) ? 'The course-wide attempt allowances reset to the instructor’s original settings the first time you pass the course Final Examination.' : ''} Previous attempts and payment records remain in your history.</p>
                        ) : (
                          <p>After using your included attempts, contact your instructor to ask about another attempt. {allLessons.some(item => item.is_final) ? 'The course-wide attempt allowances reset to the instructor’s original settings the first time you pass the course Final Examination.' : ''}</p>
                        )}
                      </div>
                    )}
                    {!lesson.description && !(lesson.content || lesson.text_content || lesson.textContent) && (
                      <p className="mt-3 text-center text-xs italic text-muted-foreground">No additional lesson content is attached to this assessment. Review the assessment rules above before starting.</p>
                    )}
                  </Card>
                ) : (
                  <Card className="p-5 mb-5 border-warning/40 bg-warning/5">
                    <p className="text-sm font-semibold">Test settings could not be loaded.</p>
                    <p className="text-xs text-muted-foreground mt-1">Please refresh this page before starting so you can review the test rules.</p>
                  </Card>
                )}

                {currentLessonFinished ? (
                  <p className="text-sm text-success font-medium text-center mb-4">You have passed this {lesson.is_final ? 'final exam' : 'test'}.</p>
                ) : lesson.quizScore !== null && lesson.quizScore !== undefined ? (
                  <p className="text-sm text-muted-foreground text-center mb-4">Your last score was {lesson.quizScore}%. Review the material and try again.</p>
                ) : null}

                {quizMeta && quizMeta.attempts_enabled && Number(quizMeta.max_attempts) > 0
                  && Number(quizMeta.attempts_remaining ?? quizMeta.max_attempts) <= 0 ? (
                  <Card className="p-4 border-warning/40 bg-warning/5 space-y-3">
                    <div>
                      <p className="font-semibold text-sm">You have used all available attempts.</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {Number(quizMeta.extra_attempt_price) > 0
                          ? `Pay GHS ${Number(quizMeta.extra_attempt_price).toFixed(2)} to unlock one additional attempt. Payment must be verified before you can start it.`
                          : 'The instructor has not set a price for extra attempts. Please contact the instructor.'}
                      </p>
                    </div>
                    {extraAttemptError && <p className="text-xs text-destructive" role="alert">{extraAttemptError}</p>}
                    {Number(quizMeta.extra_attempt_price) > 0 && (
                      <Button className="w-full sm:w-auto" disabled={buyingExtraAttempt} onClick={purchaseExtraAttempt}>
                        {buyingExtraAttempt ? 'Opening secure payment…' : `Buy one extra attempt · GHS ${Number(quizMeta.extra_attempt_price).toFixed(2)}`}
                      </Button>
                    )}
                  </Card>
                ) : (
                  <div className="flex items-center justify-between gap-2 sm:gap-3">
                    <div className="hidden min-w-0 flex-1 justify-start lg:flex">{prevLesson && <Link to={`/learn/course/${courseId}/lesson/${prevLesson.id}`}><Button type="button" variant="outline" className="h-11 px-3 text-xs border-2 border-primary"><ChevronLeft className="h-4 w-4" />Previous</Button></Link>}</div>
                    <div className="flex min-w-0 flex-1 justify-center">
                      <Button size="lg" className="w-full sm:w-auto gap-2 px-3 sm:px-10 text-xs sm:text-sm" disabled={quizMetaLoading || !quizMeta || (lesson.is_final && !timeReady)} onClick={() => {
                        if (lesson.is_final && timeLoadError) { setShowStudyTimeWarning(true); return; }
                        if (lesson.is_final && timeEnforce && timeRequired > 0 && !timeMet) { setShowStudyTimeWarning(true); return; }
                        setShowStartConfirm(true);
                      }}>
                        <HelpCircle className="h-5 w-5 shrink-0" />
                        <span>{lesson.quizScore !== null && lesson.quizScore !== undefined && !currentLessonFinished ? 'Try Again' : currentLessonFinished ? (lesson.is_final ? 'Retake Final Examination' : 'Retake Lesson Test') : (lesson.is_final ? 'Start Final Examination' : 'Start Lesson Test')}</span>
                      </Button>
                    </div>
                    <div className="hidden min-w-0 flex-1 justify-end lg:flex"><Button type="button" variant="outline" className="h-11 px-3 text-xs" onClick={() => nextLesson && navigate(`/learn/course/${courseId}/lesson/${nextLesson.id}`)} disabled={!currentLessonFinished || !nextLesson}>Next<ChevronRight className="h-4 w-4" /></Button></div>
                  </div>
                )}

                {showStudyTimeWarning && (
                  <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" role="dialog" aria-modal="true" aria-labelledby="study-time-warning-title">
                    <Card className="w-full max-w-md p-6 shadow-2xl">
                      <div className="h-12 w-12 rounded-xl bg-destructive/10 text-destructive flex items-center justify-center mb-4">
                        <Clock className="h-6 w-6" />
                      </div>
                      <h3 id="study-time-warning-title" className="text-lg font-bold mb-2">Required Study Time not completed</h3>
                      <p className="text-sm text-muted-foreground leading-relaxed mb-4">
                        {timeLoadError
                          ? 'We could not verify your study time. Please refresh the course page and try again.'
                          : timeSpent >= timeRequired
                            ? 'Your study time has reached the required duration. We are confirming it now; please try again in a few seconds.'
                            : `You need ${formatDuration(Math.max(0, timeRequired - timeSpent))} more study time before you can start or retake the Final Examination.`}
                      </p>
                      {!timeLoadError && (
                        <p className="text-sm font-semibold text-destructive mb-5 tabular-nums">
                          {Math.floor(timeSpent / 60)}m completed of {formatDuration(timeRequired)} required.
                        </p>
                      )}
                      <Button className="w-full" onClick={() => setShowStudyTimeWarning(false)}>Back to course</Button>
                    </Card>
                  </div>
                )}

                {showStartConfirm && (
                  <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
                    role="dialog" aria-modal="true" aria-labelledby="start-test-title">
                    <Card className="w-full max-w-md p-6 shadow-2xl">
                      <div className="h-12 w-12 rounded-xl bg-warning/15 text-warning flex items-center justify-center mb-4">
                        <AlertTriangle className="h-6 w-6" />
                      </div>
                      <h3 id="start-test-title" className="text-lg font-bold mb-2">{lesson.is_final ? 'Ready to start your Final Examination?' : 'Ready to start your Lesson Test?'}</h3>
                      <p className="text-sm text-muted-foreground leading-relaxed mb-5">
                        {quizMeta.timer_enabled && Number(quizMeta.duration_seconds) > 0
                          ? `Your ${formatDuration(Number(quizMeta.duration_seconds))} timer will begin when you start the questions.`
                          : 'Your assessment attempt will begin as soon as you start the questions.'}
                        {' '}Make sure you are ready before continuing.
                      </p>
                      <div className="flex flex-col-reverse sm:flex-row gap-3">
                        <Button variant="outline" className="flex-1" onClick={() => setShowStartConfirm(false)}>Not yet</Button>
                        <Button className="flex-1" onClick={() => {
                          setShowStartConfirm(false);
                          navigate(`/learn/course/${courseId}/quiz/${lessonId}`, { state: { confirmedQuizStart: true } });
                        }}>{lesson.is_final ? 'Yes, start Final Examination' : 'Yes, start Lesson Test'}</Button>
                      </div>
                    </Card>
                  </div>
                )}
              </div>
              </>
            )}

            {/* ── Sticky bottom nav bar ── */}
            <div className="h-24 lg:hidden" aria-hidden="true" />
            <div className={cn("rl-bot fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-background/95 backdrop-blur-md shadow-[0_-2px_12px_rgba(0,0,0,0.08)] lg:hidden", desktopContentsOpen ? "lg:right-80" : "lg:right-0")}>
              <div className="in max-w-4xl mx-auto px-3 sm:px-4 py-3">
                <div className="g grid grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,1fr)] items-center gap-2 sm:gap-3">

                {/* Previous */}
                <div className="c l min-w-0 flex-1 flex justify-start">
                  {prevLesson && (
                    <Link className="w-full min-w-0" to={`/learn/course/${courseId}/lesson/${prevLesson.id}`}>
                      <Button variant="outline" className={mobileNavBtnClass}>
                        <ChevronLeft className="h-4 w-4 shrink-0" />
                        <span className="truncate">Previous</span>
                      </Button>
                    </Link>
                  )}
                </div>

                {/* Custom lessons have their single completion action at the end of the content. */}
                <div className="c m min-w-0 flex justify-center">
                  {lesson.type === 'custom' || isQuizLesson ? null : !currentLessonFinished ? (
                    <Button onClick={handleMarkComplete} disabled={isSaving}
                      className="w-full min-w-0  h-9 px-1 sm:px-2 font-bold uppercase tracking-wide text-[9px] sm:text-xs shadow-md active:scale-95 transition-all flex items-center justify-center gap-1">
                      <CheckCircle className="h-4 w-4 shrink-0" />
                      <span>{isSaving ? 'Saving...' : 'Mark Complete'}</span>
                    </Button>
                  ) : (
                    <div className={cn(
                      'w-full min-w-0 justify-center px-1.5 sm:px-3 py-2 rounded-full bg-success/10 border border-success/20 flex items-center gap-1.5'
                    )}>
                      <CheckCircle className="h-3.5 w-3.5 text-success" />
                      <span className="text-3xs font-black uppercase tracking-tighter text-success">Completed</span>
                    </div>
                  )}
                </div>

                {/* Next */}
                <div className="c r min-w-0 flex-1 flex justify-end">
                  <Button variant="outline" className={mobileNavBtnClass}
                    onClick={() => nextLesson && navigate(`/learn/course/${courseId}/lesson/${nextLesson.id}`)}
                    disabled={!currentLessonFinished || !nextLesson}>
                    <span className="truncate">Next</span>
                    <ChevronRight className="h-4 w-4 shrink-0" />
                  </Button>
                </div>

              </div>
            </div>
          </div>
          </div>
        </main>

        {/* ── SIDEBAR (teammate's exact right sidebar) ──
            On mobile this drawer starts below the global navigation and lesson toolbar,
            keeping the lesson controls visible while the course contents scroll independently. */}
        <aside className={cn(
          'la-aside la-lesson-contents fixed right-0 bottom-0 z-50 w-full sm:w-80 border-l border-border bg-card transition-transform duration-300 lg:relative lg:inset-auto lg:z-30 lg:h-full lg:shrink-0',
          lesson.type === 'custom' ? 'top-[var(--la-mobile-contents-top,9rem)]' : 'top-[6.75rem]',
          showSidebar ? 'translate-x-0' : 'translate-x-full',
          desktopContentsOpen ? 'lg:w-80 lg:translate-x-0' : 'lg:w-0 lg:translate-x-full lg:overflow-hidden lg:border-0'
        )}>
          <div className="rl-ai flex flex-col h-full shadow-2xl lg:shadow-none">
            <div className="rl-ah shrink-0 px-4 pt-4 pb-1">
              <div className="rl-pc mb-2 flex items-center gap-3 rounded-xl border border-border bg-background/70 p-3">
                <div className="r relative h-14 w-14 shrink-0">
                  <svg viewBox="0 0 48 48" className="h-14 w-14 -rotate-90" aria-label={`Course progress ${allLessons.length ? Math.round(allLessons.filter(l => l.is_completed || l.isCompleted).length / allLessons.length * 100) : 0}%`}>
                    <circle cx="24" cy="24" r="19" fill="none" stroke="currentColor" strokeWidth="4" className="text-muted/80" />
                    <circle cx="24" cy="24" r="19" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" className="text-primary transition-all duration-500" strokeDasharray={`${(allLessons.length ? allLessons.filter(l => l.is_completed || l.isCompleted).length / allLessons.length : 0) * 119.38} 119.38`} />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center text-xs font-black tabular-nums">{allLessons.length ? Math.round(allLessons.filter(l => l.is_completed || l.isCompleted).length / allLessons.length * 100) : 0}%</span>
                </div>
                <div className="min-w-0">
                  <p className="a text-sm font-bold">Course progress</p>
                  <p className="b text-xs text-muted-foreground">{allLessons.filter(l => l.is_completed || l.isCompleted).length} of {allLessons.length} lessons completed</p>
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
      </div>
    </div>
  );
}
