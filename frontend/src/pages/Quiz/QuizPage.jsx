import { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ChevronUp, ChevronDown, Clock, CheckCircle2, Loader2, Sparkles, ClipboardList, List, X } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { QuizQuestion } from '@/components/quiz/QuizQuestion';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { API_BASE, parseErr } from '@/lib/api';
import { useCourseTimeTracking } from '@/lib/useCourseTimeTracking';
import { CourseTimeBar } from '@/components/common/CourseTimeBar';
import { EngagementCheckinModal } from '@/components/common/EngagementCheckinModal';
import { LessonContentsSidebar, useCourseContents, useScrollActivity } from '@/components/lesson/LessonContentsSidebar';

export function QuizPage() {
  const { courseId, lessonId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const startConfirmed = location.state?.confirmedQuizStart === true;
  const { refreshProfile } = useAuth();

  // Same course-wide minimum-time tracking used on lesson pages, so the
  // indicator (and the 30-minute engagement check-in) is present during
  // quizzes too, not just lessons. This pauses only the minimum-time
  // ticker during a check-in, the quiz's own countdown (timeLeft below)
  // is a separate concern and keeps running regardless.
  const { timeSpent, timeRequired, timeEnforce, timeMet, showCheckin, confirmContinue } =
    useCourseTimeTracking(courseId, { ready: true });

  const { sections, allLessons } = useCourseContents(courseId);
  const [showSidebar, setShowSidebar] = useState(false);
  const [desktopContentsOpen, setDesktopContentsOpen] = useState(true);
  useScrollActivity();

  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [showQuestionNumbers, setShowQuestionNumbers] = useState(true);
  const [answers, setAnswers] = useState({});
  const [timeLeft, setTimeLeft] = useState(null);
  const [attemptId, setAttemptId] = useState(null);
  const [quiz, setQuiz] = useState(null);
  const [course, setCourse] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [isFinalQuiz,  setIsFinalQuiz]  = useState(false);
  const [timeGate, setTimeGate] = useState(null); // {required_seconds, spent_seconds, message}
  const [attemptLimit, setAttemptLimit] = useState(false);
  const [buyingAttempt, setBuyingAttempt] = useState(false);
  const attemptStorageKey = `learnafrica:quiz-attempt:${courseId}:${lessonId}`;
  const submittedRef = useRef(false);

  const purchaseExtraAttempt = async () => {
    if (buyingAttempt) return;
    setBuyingAttempt(true);
    try {
      const token = sessionStorage.getItem('auth_token');
      const response = await fetch(`${API_BASE}/api/quizzes/${quiz?.id}/extra-attempt/purchase`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
        body: JSON.stringify({ payment_method: 'any', payment_details: {} }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Could not start payment');
      if (result.checkout_url) {
        window.location.assign(result.checkout_url);
        return;
      }
      if (result.status === 'success') {
        window.location.reload();
        return;
      }
      throw new Error('Payment is pending. Return after completing payment to verify your receipt.');
    } catch (err) {
      setError(err.message);
      setBuyingAttempt(false);
    }
  };

  useEffect(() => {
    const fetchQuiz = async () => {
      // A confirmed start is required for a brand-new attempt. A valid
      // same-tab saved attempt is also sufficient, so a browser refresh or
      // app update can restore the learner instead of redirecting them out.
      let savedAttempt = null;
      try {
        const rawSavedAttempt = sessionStorage.getItem(attemptStorageKey);
        const parsedSavedAttempt = rawSavedAttempt ? JSON.parse(rawSavedAttempt) : null;
        if (
          parsedSavedAttempt?.attempt_id &&
          parsedSavedAttempt?.quiz_id &&
          Array.isArray(parsedSavedAttempt.questions)
        ) {
          savedAttempt = parsedSavedAttempt;
        }
      } catch {
        sessionStorage.removeItem(attemptStorageKey);
      }
      if (!startConfirmed && !savedAttempt) {
        navigate(`/learn/course/${courseId}/lesson/${lessonId}`, { replace: true });
        return;
      }
      setIsLoading(true);
      try {
        const token = sessionStorage.getItem('auth_token');
        const headers = token ? { Authorization: 'Bearer ' + token } : {};
        const [quizRes, courseRes] = await Promise.all([
          fetch(`${API_BASE}/api/courses/${courseId}/quizzes/${lessonId}`,  { headers }),
          fetch(`${API_BASE}/api/courses/${courseId}`,  { headers })
        ]);
        if (!quizRes.ok) throw new Error((await parseErr(quizRes, 'Failed to load quiz')) || 'Quiz not found');
        const quizData = await quizRes.json();
        let q = quizData.quiz;
        let courseData = null;
        let finalQuiz = false;
        if (courseRes.ok) {
          courseData = (await courseRes.json()).course;
          const allLessons = (courseData?.sections || []).flatMap(s => s.lessons || []);
          const thisLesson = allLessons.find(l => String(l.id) === String(lessonId));
          finalQuiz = !!thisLesson?.is_final;
          setIsFinalQuiz(finalQuiz);
          setCourse(courseData);
        }
        // Re-check the live course policy before restoring a saved attempt.
        // A stale sessionStorage attempt must not bypass a newly enabled gate.
        if (finalQuiz) {
          const timeRes = await fetch(`${API_BASE}/api/courses/${courseId}/time`, { headers });
          if (!timeRes.ok) throw new Error('Could not verify the required study time. Please return to the course and refresh.');
          const timeData = await timeRes.json();
          const required = Number(timeData.required_seconds || 0);
          const spent = Math.min(required || Number(timeData.spent_seconds || 0), Number(timeData.spent_seconds || 0));
          if (timeData.enforce && required > 0 && spent < required) {
            setTimeGate({
              required_seconds: required,
              spent_seconds: spent,
              message: `You need ${Math.ceil((required - spent) / 60)} more minutes of study time before starting or resuming the Final Examination.`,
            });
            setQuiz(q);
            return;
          }
        }
        // A saved active attempt takes priority over the attempt limit:
        // starting the final allowed attempt can make the remaining count zero,
        // but that must never prevent the same attempt from being resumed.
        let startData = savedAttempt?.quiz_id === q.id ? savedAttempt : null;
        if (savedAttempt && !startData) {
          sessionStorage.removeItem(attemptStorageKey);
        }
        // A stale saved record must not authorize a fresh attempt after a
        // refresh. Only the original confirmed-start flow may create one.
        if (!startConfirmed && !startData) {
          navigate(`/learn/course/${courseId}/lesson/${lessonId}`, { replace: true });
          return;
        }
        if (startData) {
          // Restore answers and the exact question position before rendering.
          setAnswers(startData.answers && typeof startData.answers === 'object' ? startData.answers : {});
          const restoredQuestion = Number(startData.current_question || 0);
          setCurrentQuestion(Number.isFinite(restoredQuestion)
            ? Math.max(0, Math.min(restoredQuestion, startData.questions.length - 1))
            : 0);
        } else {
          // Enforce the attempt limit only when a new attempt is actually needed.
          const effectiveLimit = Number(q.effective_max_attempts ?? q.max_attempts ?? 0);
          const attemptsRemaining = q.attempts_remaining == null
            ? (effectiveLimit > 0 ? Math.max(0, effectiveLimit - Number(q.attempts_used || 0)) : null)
            : Number(q.attempts_remaining);
          if (effectiveLimit > 0 && attemptsRemaining <= 0) {
            setAttemptLimit(true);
            setError('You have used all attempts for this quiz.');
            setQuiz(q);
            return;
          }
        }

        // Every new assessment attempt is created only after the student has
        // confirmed on the information page. This starts the configured timer
        // and fixes the exact question set used later for grading.
        if (!startData) {
          const startRes = await fetch(`${API_BASE}/api/quizzes/${q.id}/start`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...headers },
          });
          startData = await startRes.json().catch(() => ({}));
          if (!startRes.ok) {
            if (startData.error === 'attempt_limit') {
              setAttemptLimit(true);
              setError(startData.message || 'You have used all attempts for this quiz.');
              setQuiz(q);
              return;
            }
            if (startData.error === 'time_gate') {
              setTimeGate({
                required_seconds: startData.required_seconds || 0,
                spent_seconds:    startData.spent_seconds    || 0,
                message:          startData.message || 'You need more time on this course before taking the final examination.',
              });
              setQuiz(q);
              return;
            }
            throw new Error(startData.message || startData.error || 'Could not start assessment');
          }
          try {
            sessionStorage.setItem(attemptStorageKey, JSON.stringify({
              ...startData, quiz_id: q.id, answers: {}, current_question: 0,
            }));
          } catch {}
        }
        q = {
          ...q,
          questions: startData.questions || q.questions,
          _server_expires_at: startData.expires_at || null,
        };
        setAttemptId(startData.attempt_id || null);
        setQuiz(q);

      } catch (err) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    };
    fetchQuiz();
  }, [courseId, lessonId, startConfirmed, navigate, attemptStorageKey]);

  useEffect(() => {
    if (!quiz) return;
    // When the server issued a deadline, mirror it exactly. The server clock is
    // what counts - this display just shows the same thing, and a page refresh
    // resumes from the real remaining time instead of restarting the clock.
    if (quiz._server_expires_at) {
      const remaining = Math.floor((new Date(quiz._server_expires_at).getTime() - Date.now()) / 1000);
      setTimeLeft(Math.max(0, remaining));
      return;
    }
    // The dedicated duration_seconds field is authoritative. The legacy
    // `duration` column also held lesson estimates (e.g. "30 min"), so parsing
    // it here incorrectly imposed a timer when the instructor had disabled it.
    const explicit = quiz.timer_enabled ? Number(quiz.duration_seconds || 0) : 0;
    setTimeLeft(explicit > 0 ? explicit : null);
  }, [quiz]);

  // Keep the countdown aligned with the server-issued deadline. Browsers can
  // pause timers while a phone is locked or another app is in the foreground,
  // so recalculate from the deadline rather than losing seconds in the background.
  useEffect(() => {
    if (timeLeft === null || timeLeft <= 0 || isLoading || isSubmitting) return;
    const deadline = quiz?._server_expires_at
      ? new Date(quiz._server_expires_at).getTime()
      : null;
    if (deadline && Number.isFinite(deadline)) {
      const syncRemaining = () => {
        const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
        setTimeLeft(remaining);
      };
      syncRemaining();
      const timer = setInterval(syncRemaining, 1000);
      document.addEventListener('visibilitychange', syncRemaining);
      return () => {
        clearInterval(timer);
        document.removeEventListener('visibilitychange', syncRemaining);
      };
    }
    const timer = setInterval(() => setTimeLeft(prev => Math.max(0, prev - 1)), 1000);
    return () => clearInterval(timer);
  }, [quiz, isLoading, isSubmitting, timeLeft]);

  const handleSubmit = async () => {
    if (submittedRef.current || isSubmitting) return;
    setShowSubmitConfirm(false);
    submittedRef.current = true;
    setIsSubmitting(true);
    try {
      const token = sessionStorage.getItem('auth_token');
      const response = await fetch(`${API_BASE}/api/quizzes/submit`,  {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
        body: JSON.stringify({
          quiz_id: quiz.id, answers, course_id: courseId, lesson_id: lessonId,
          ...(attemptId && { attempt_id: attemptId }),
        })
      });
      const result = await response.json().catch(() => ({}));
      if (result.error === 'time_expired' || result.error === 'already_submitted'
          || result.error === 'invalid_attempt') {
        sessionStorage.removeItem(attemptStorageKey);
        // The server clock is authoritative. Surface it plainly and let the
        // student restart rather than silently retrying.
        setError(result.message || 'This attempt is no longer valid. Please start the quiz again.');
        submittedRef.current = false;
        setIsSubmitting(false);
        return;
      }
      if (response.status === 403 && result.error === 'time_gate') {
        // Time gate failed - show modal, don't error out
        setTimeGate({
          required_seconds: result.required_seconds || 0,
          spent_seconds:    result.spent_seconds    || 0,
          message:          result.message          || 'You need more time on this course before taking the final quiz.',
        });
        submittedRef.current = false;
        setIsSubmitting(false);
        return;
      }
      if (response.status === 429 && result.error === 'attempt_limit') {
        // Out of attempts - offer the secure paid extra-attempt flow.
        setAttemptLimit(true);
        setError(result.message || 'You have used all attempts for this quiz.');
        submittedRef.current = false;
        setIsSubmitting(false);
        return;
      }
      if (!response.ok) throw new Error(result.error || 'Submission failed');
      // The backend has updated the enrollment percentage with the quiz result.
      // Refresh the shared profile so the dashboard course card uses that value.
      sessionStorage.removeItem(attemptStorageKey);
      try { await refreshProfile(); } catch (_) { /* quiz result remains saved */ }
      navigate(`/learn/course/${courseId}/quiz/${lessonId}/results`, {
        state: {
          answers,
          questions: quiz.questions,
          quizTitle: quiz.title,
          courseId, lessonId,
          score: result.score,
          correctCount: result.correct_count,
          totalQuestions: result.total_questions,
          passed: result.passed,
          passScore: Number(quiz.pass_score ?? 70),
          correctAnswers: result.correct_answers,
          isFinalQuiz,
          hasCertificate: !!(course?.has_certificate),
          attemptAllowanceReset: !!result.attempt_allowance_reset,
        }
      });
    } catch (err) {
      setError(err.message);
      submittedRef.current = false;
      setIsSubmitting(false);
    }
  };

  // Auto-submit when time runs out
  useEffect(() => {
    if (timeLeft === 0 && !submittedRef.current && quiz) {
      handleSubmit();
    }
  }, [timeLeft]);

  const formatTime = (sec) => {
    if (sec === null || sec < 0) return '00:00';
    return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  };

  // Keep progress in the same tab's session storage. This survives refreshes
  // without creating a second attempt or changing the server-issued deadline.
  const saveAttemptProgress = (nextAnswers, nextQuestion) => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(attemptStorageKey) || '{}');
      if (saved?.attempt_id && saved?.quiz_id === quiz?.id) {
        sessionStorage.setItem(attemptStorageKey, JSON.stringify({
          ...saved,
          answers: nextAnswers,
          current_question: nextQuestion,
        }));
      }
    } catch {
      // A storage failure should not interrupt the active quiz.
    }
  };

  const handleSelectAnswer = (val) => {
    const current = questions[currentQuestion];
    let nextAnswers = answers;
    if ((current?.question_type || 'mcq') === 'mcq_multi') {
      const selected = Array.isArray(answers[currentQuestion]) ? answers[currentQuestion] : [];
      if (selected.includes(val)) {
        nextAnswers = { ...answers, [currentQuestion]: selected.filter(index => index !== val) };
      } else {
        const required = Number(current?.required_answers || 0);
        if (required > 0 && selected.length >= required) return;
        nextAnswers = { ...answers, [currentQuestion]: [...selected, val] };
      }
    } else if (val === null || val === undefined || val === '') {
      nextAnswers = { ...answers };
      delete nextAnswers[currentQuestion];
    } else {
      nextAnswers = { ...answers, [currentQuestion]: val };
    }
    setAnswers(nextAnswers);
    saveAttemptProgress(nextAnswers, currentQuestion);
  };
  const goToQuestion = (index) => {
    const nextQuestion = Math.max(0, Math.min(index, questions.length - 1));
    setCurrentQuestion(nextQuestion);
    saveAttemptProgress(answers, nextQuestion);
  };
  const handleNext = () => currentQuestion < questions.length - 1 && goToQuestion(currentQuestion + 1);
  const handlePrev = () => currentQuestion > 0 && goToQuestion(currentQuestion - 1);

  const questions = quiz?.questions || [];
  const isAnswered = (question, answer) => {
    if (answer === undefined || answer === null) return false;
    if ((question?.question_type || 'mcq') === 'fill_blank') return String(answer).trim().length > 0;
    if (question?.question_type === 'mcq_multi') return Array.isArray(answer) && answer.length > 0;
    return answer !== '';
  };
  const answeredCount = questions.reduce((count, question, index) =>
    count + (isAnswered(question, answers[index]) ? 1 : 0), 0);
  const unansweredCount = Math.max(0, questions.length - answeredCount);

  if (isLoading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  if (error || !quiz) return (
    <div className="min-h-screen flex items-center justify-center">
      <Card className="p-8 text-center max-w-sm">
        <p className="text-destructive font-medium">{error || 'Quiz not available'}</p>
        {attemptLimit && (
          <div className="mt-4 space-y-2">
            {Number(quiz?.extra_attempt_price || 0) > 0 ? (
              <>
                <p className="text-sm text-muted-foreground">A verified payment of GHS {Number(quiz.extra_attempt_price).toFixed(2)} unlocks one additional attempt. {isFinalQuiz ? 'Passing this Final Examination for the first time resets the course quiz allowances to the instructor’s original included amounts.' : 'A full course-wide reset happens only when the course Final Examination is passed for the first time.'}</p>
                <Button className="w-full" onClick={purchaseExtraAttempt} disabled={buyingAttempt}>
                  {buyingAttempt ? 'Starting secure payment…' : `Buy One More Attempt · GHS ${Number(quiz.extra_attempt_price).toFixed(2)}`}
                </Button>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Additional paid attempts are not configured for this quiz. Please contact the instructor.</p>
            )}
          </div>
        )}
        <Link to={`/learn/course/${courseId}/lesson/${lessonId}`}><Button className="mt-4">Back to Lesson</Button></Link>
      </Card>
    </div>
  );

  return (
    <div className="la-lesson-workspace la-quiz-workspace flex min-h-screen flex-col bg-gradient-to-br from-slate-50 via-background to-primary/10 lg:h-[calc(100dvh-4rem)] lg:min-h-0 lg:overflow-hidden">
      <CourseTimeBar timeSpent={timeSpent} timeRequired={timeRequired} timeEnforce={timeEnforce} timeMet={timeMet} />
      <EngagementCheckinModal show={showCheckin} onContinue={confirmContinue} />
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/90 backdrop-blur-xl shadow-sm">
        <div className="flex min-h-16 items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-1">
            <Link to={`/learn/course/${courseId}/lesson/${lessonId}`} onClick={() => sessionStorage.removeItem(attemptStorageKey)} className="flex items-center gap-1 rounded-full px-3 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
              <ChevronLeft className="h-4 w-4" /> Exit
            </Link>
            <button
              type="button"
              onClick={() => { setShowSidebar(false); setDesktopContentsOpen(open => !open); }}
              aria-label={desktopContentsOpen ? 'Hide course contents' : 'Show course contents'}
              className="hidden lg:inline-flex h-9 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <List className="h-4 w-4" /> Contents
            </button>
            <button
              type="button"
              onClick={() => setShowSidebar(open => !open)}
              aria-label={showSidebar ? 'Close course contents' : 'Open course contents'}
              className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {showSidebar ? <X className="h-4 w-4" /> : <List className="h-4 w-4" />}
            </button>
          </div>
          <div className="text-center">
            <p className="text-sm font-bold">{isFinalQuiz ? 'Final Examination' : 'Lesson Test'}</p>
            <p className="text-xs text-muted-foreground">{quiz.title}</p>
            {course && <p className="text-xs text-muted-foreground">{course.title}</p>}
            {(quiz.effective_max_attempts ?? quiz.max_attempts) > 0 && (
              <p className="text-2xs text-muted-foreground">
                {Math.max(0, quiz.attempts_remaining ?? ((quiz.effective_max_attempts ?? quiz.max_attempts) - (quiz.attempts_used || 0)))} of {quiz.effective_max_attempts ?? quiz.max_attempts} attempt{(quiz.effective_max_attempts ?? quiz.max_attempts) > 1 ? 's' : ''} remaining
              </p>
            )}
          </div>
          <div className={cn('flex items-center gap-2 text-xs bg-muted px-2 py-1 rounded-md',
            timeLeft !== null && timeLeft < 60 && 'text-destructive bg-destructive/10')}>
            <Clock className="h-3.5 w-3.5" />
            {timeLeft !== null ? formatTime(timeLeft) : 'No limit'}
          </div>
        </div>
        <div className="h-1 w-full bg-muted">
          <div className="h-full bg-primary transition-all" style={{ width: `${(answeredCount / questions.length) * 100}%` }} />
        </div>
      </header>

      <div className="la-body flex flex-1 lg:overflow-hidden lg:min-h-0">
      <div id="la-main" className="la-main la-lesson-reading-pane min-w-0 flex-1 overflow-visible px-4 py-5 sm:py-7 lg:overflow-y-auto lg:overscroll-contain lg:min-h-0">
        <section className="mb-5 overflow-hidden rounded-2xl border border-primary/15 bg-card/90 p-4 shadow-sm sm:p-5">
          <div className="flex items-start gap-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">{isFinalQuiz ? 'Final Examination in progress' : 'Lesson Test in progress'}</p>
              <h1 className="mt-1 text-lg font-bold tracking-tight text-foreground sm:text-xl">{quiz.title}</h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Read each question carefully. Your answers stay on this page until you submit your {isFinalQuiz ? 'final exam' : 'test'}.</p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <div className="rounded-xl bg-muted/70 p-2.5">
              <div className="flex items-center gap-2 text-xs text-muted-foreground"><ClipboardList className="h-4 w-4" /> Questions</div>
              <p className="mt-1 text-lg font-bold tabular-nums">{questions.length}</p>
            </div>
            <div className="rounded-2xl bg-muted/70 p-3">
              <div className="flex items-center gap-2 text-xs text-muted-foreground"><CheckCircle2 className="h-4 w-4" /> Answered</div>
              <p className="mt-1 text-lg font-bold tabular-nums">{answeredCount}<span className="ml-1 text-sm font-medium text-muted-foreground">/ {questions.length}</span></p>
            </div>
            <div className="col-span-2 rounded-2xl bg-primary/5 p-3 sm:col-span-1">
              <div className="text-xs text-muted-foreground">Completion</div>
              <p className="mt-1 text-lg font-bold tabular-nums">{questions.length ? Math.round(answeredCount / questions.length * 100) : 0}%</p>
            </div>
          </div>
        </section>

        {/* Question navigator */}
        <div className="mb-4 rounded-xl border border-border/70 bg-card/80 p-3 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-bold">Question numbers</p>
              <p className="text-xs text-muted-foreground">{answeredCount} of {questions.length} answered</p>
            </div>
            <Button type="button" size="sm" variant="outline" onClick={() => setShowQuestionNumbers(value => !value)}
              aria-label={showQuestionNumbers ? 'Hide question numbers' : 'Show question numbers'}
              aria-expanded={showQuestionNumbers}>
              {showQuestionNumbers ? <><ChevronUp className="h-4 w-4" /> Hide</> : <><ChevronDown className="h-4 w-4" /> Show</>}
            </Button>
          </div>
          {showQuestionNumbers && (
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {questions.map((_, idx) => (
                <button key={idx} type="button" onClick={() => goToQuestion(idx)}
                  aria-label={`Go to question ${idx + 1}`}
                  aria-current={currentQuestion === idx ? 'step' : undefined}
                  className={cn('relative flex h-10 w-10 items-center justify-center rounded-xl text-xs font-bold transition-all',
                    currentQuestion === idx ? 'bg-primary text-primary-foreground scale-110' :
                    isAnswered(questions[idx], answers[idx]) ? 'bg-success/10 text-success border border-success/30' :
                    'bg-card border border-border')}>
                  {idx + 1}
                  {isAnswered(questions[idx], answers[idx]) && currentQuestion !== idx &&
                    <CheckCircle2 className="absolute -top-1 -right-1 h-3 w-3 bg-background rounded-full fill-success text-white" />}
                </button>
              ))}
            </div>
          )}
        </div>

        <Card className="overflow-hidden rounded-2xl border border-border/70 bg-card p-4 shadow-md sm:p-6">
          <QuizQuestion
            question={questions[currentQuestion]}
            questionNumber={currentQuestion + 1}
            totalQuestions={questions.length}
            selectedAnswer={answers[currentQuestion]}
            onSelectAnswer={handleSelectAnswer}
          />
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-4">
            <Button variant="ghost" onClick={handlePrev} disabled={currentQuestion === 0}>
              <ChevronLeft className="h-4 w-4" /> Previous
            </Button>
            <span className="text-xs text-muted-foreground self-center">{currentQuestion + 1} / {questions.length}</span>
            <div className="flex items-center gap-2">
              {currentQuestion < questions.length - 1 && (
                <Button onClick={handleNext} className="rounded-xl px-5 font-bold shadow-md transition-transform hover:-translate-y-0.5">Next <ChevronRight className="h-4 w-4" /></Button>
              )}
              {currentQuestion === questions.length - 1 && (
                <Button onClick={() => setShowSubmitConfirm(true)} disabled={isSubmitting} className="rounded-xl px-5 font-bold shadow-lg shadow-primary/20 transition-transform hover:-translate-y-0.5">
                  {isSubmitting ? 'Submitting...' : (isFinalQuiz ? 'Submit Final Examination' : 'Submit Test')}
                </Button>
              )}
            </div>
          </div>
        </Card>
        {showSubmitConfirm && (
          <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" role="dialog" aria-modal="true" aria-labelledby="quiz-submit-title">
            <Card className="w-full max-w-md space-y-4 p-6 sm:p-7">
              <div className="text-center space-y-2">
                <h2 id="quiz-submit-title" className="text-xl font-bold">Submit your {isFinalQuiz ? 'Final Examination' : 'Test'}?</h2>
                <p className="text-sm text-muted-foreground">You have answered {answeredCount} out of {questions.length} questions.</p>
              </div>
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="rounded-xl bg-success/10 p-3">
                  <p className="text-2xl font-bold text-success tabular-nums">{answeredCount}</p>
                  <p className="text-xs text-muted-foreground">Answered</p>
                </div>
                <div className="rounded-xl bg-muted p-3">
                  <p className="text-2xl font-bold tabular-nums">{unansweredCount}</p>
                  <p className="text-xs text-muted-foreground">Unanswered</p>
                </div>
              </div>
              {timeLeft !== null && (
                <p className="rounded-lg bg-primary/5 p-3 text-center text-sm">Time remaining: <strong className="tabular-nums">{formatTime(timeLeft)}</strong></p>
              )}
              {unansweredCount > 0 && <p className="text-sm text-warning text-center">Unanswered questions will be marked incorrect. You can go back and finish them, or submit now.</p>}
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <Button variant="outline" className="flex-1" onClick={() => setShowSubmitConfirm(false)}>Go back</Button>
                <Button className="flex-1" onClick={handleSubmit} disabled={isSubmitting}>{isSubmitting ? 'Submitting...' : 'Yes, submit'}</Button>
              </div>
            </Card>
          </div>
        )}

        {/* Time gate modal - only shows if backend returned 403 time_gate */}
        {timeGate && (
          <div
            className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={() => setTimeGate(null)}
          >
            <Card className="max-w-md w-full p-6 sm:p-8 space-y-4" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-center w-14 h-14 mx-auto rounded-full bg-warning/15">
                <Clock className="h-7 w-7 text-warning" />
              </div>
              <div className="text-center space-y-1.5">
                <h2 className="text-xl font-bold">More learning time needed</h2>
                <p className="text-sm text-muted-foreground">
                  {timeGate.message}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="p-3 rounded-lg bg-muted/40">
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">Required</p>
                  <p className="text-lg font-bold tabular-nums">
                    {Math.floor((timeGate.required_seconds || 0) / 60)} min
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-muted/40">
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">You have</p>
                  <p className="text-lg font-bold tabular-nums">
                    {Math.floor((timeGate.spent_seconds || 0) / 60)} min
                  </p>
                </div>
              </div>
              <p className="text-xs text-center text-muted-foreground">
                Go back to the course lessons and continue learning. Your time accumulates automatically.
              </p>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => setTimeGate(null)}>
                  Close
                </Button>
                <Button className="flex-1" onClick={() => navigate(`/learn/course/${courseId}/lesson/${lessonId}`)}>
                  Back to lesson
                </Button>
              </div>
            </Card>
          </div>
        )}
      </div>

      <LessonContentsSidebar
        sections={sections}
        allLessons={allLessons}
        lessonId={lessonId}
        courseId={courseId}
        showSidebar={showSidebar}
        setShowSidebar={setShowSidebar}
        desktopContentsOpen={desktopContentsOpen}
        setDesktopContentsOpen={setDesktopContentsOpen}
        mobileTopClass="top-16"
      />
      </div>
    </div>
  );
}
