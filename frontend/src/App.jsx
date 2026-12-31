import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { lazy, Suspense, useEffect, useState } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './components/common/Toast';
import { DialogProvider } from './components/common/DialogProvider';
import AfricaMapLoader from './components/common/AfricaMapLoader';
import ErrorBoundary from './components/common/ErrorBoundary';
import AppUpdateNotice from './components/common/AppUpdateNotice';

import MainLayout    from './layouts/MainLayout';
import DashboardLayout  from './layouts/DashboardLayout';
import InstructorLayout from './layouts/InstructorLayout';

// Retry one transient lazy-chunk failure before letting it reach the route
// ErrorBoundary. This helps with short network interruptions without forcing
// a full page reload that could discard active work.
const lazyWithRetry = importer => lazy(() => importer().catch(async firstError => {
  await new Promise(resolve => window.setTimeout(resolve, 300));
  try {
    return await importer();
  } catch (retryError) {
    window.dispatchEvent(new CustomEvent('learnafrica:chunk-load-failed', {
      detail: { message: String(retryError?.message || firstError?.message || 'Page update required') },
    }));
    throw retryError;
  }
}));

// Every page is loaded on demand. The landing page and layouts ship in the
// initial bundle; everything else is fetched when its route is opened, so a
// first-time visitor no longer downloads the admin panel, the course editor
// and the certificate renderer before seeing the homepage.
const LandingPage              = lazyWithRetry(() => import('./pages/Landing/LandingPage').then(m => ({ default: m.LandingPage })));
const AboutPage                 = lazyWithRetry(() => import('./pages/About/AboutPage'));
const LoginPage                = lazyWithRetry(() => import('./pages/Auth/LoginPage').then(m => ({ default: m.LoginPage })));
const SignupPage               = lazyWithRetry(() => import('./pages/Auth/SignupPage').then(m => ({ default: m.SignupPage })));
const ForgotPasswordPage       = lazyWithRetry(() => import('./pages/Auth/ForgotPasswordPage').then(m => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage        = lazyWithRetry(() => import('./pages/Auth/ResetPasswordPage').then(m => ({ default: m.ResetPasswordPage })));
const EmailVerificationPage    = lazyWithRetry(() => import('./pages/Auth/EmailVerificationPage'));
const CopyVerificationCodePage = lazyWithRetry(() => import('./pages/Auth/CopyVerificationCodePage'));
const InstructorOnboarding     = lazyWithRetry(() => import('./pages/Auth/InstructorOnboarding'));
const InstructorInfoPage       = lazyWithRetry(() => import('./pages/Auth/InstructorInfoPage'));
const InstructorProfileCompletion = lazyWithRetry(() => import('./pages/Auth/InstructorProfileCompletion'));
const CoursesPage              = lazyWithRetry(() => import('./pages/Courses/CoursesPage').then(m => ({ default: m.CoursesPage })));
const CourseDetailPage         = lazyWithRetry(() => import('./pages/Courses/CourseDetailPage').then(m => ({ default: m.CourseDetailPage })));
const PaymentPage              = lazyWithRetry(() => import('./pages/Payment/PaymentPage'));
const PaymentReturnPage        = lazyWithRetry(() => import('./pages/Payment/PaymentReturnPage'));
const LessonPage               = lazyWithRetry(() => import('./pages/Lessons/LessonPage').then(m => ({ default: m.LessonPage })));
const PreviewCoursePage        = lazyWithRetry(() => import('./pages/Instructor/PreviewCoursePage').then(m => ({ default: m.PreviewCoursePage })));
const QuizPage                 = lazyWithRetry(() => import('./pages/Quiz/QuizPage').then(m => ({ default: m.QuizPage })));
const QuizResultsPage          = lazyWithRetry(() => import('./pages/Quiz/QuizResultsPage').then(m => ({ default: m.QuizResultsPage })));
const StudentDashboard         = lazyWithRetry(() => import('./pages/Dashboard/StudentDashboard'));
const InstructorDashboard      = lazyWithRetry(() => import('./pages/Instructor/InstructorDashboard').then(m => ({ default: m.InstructorDashboard })));
const CreateCoursePage         = lazyWithRetry(() => import('./pages/Instructor/CreateCoursePage').then(m => ({ default: m.CreateCoursePage })));
const AnalyticsPage            = lazyWithRetry(() => import('./pages/Instructor/AnalyticsPage').then(m => ({ default: m.AnalyticsPage })));
const ManageCoursesPage        = lazyWithRetry(() => import('./pages/Instructor/ManageCoursesPage'));
const CourseTransfersPage     = lazyWithRetry(() => import('./pages/Instructor/CourseTransfersPage'));
const RegistrationPaymentPage  = lazyWithRetry(() => import('./pages/Instructor/RegistrationPaymentPage'));
const EditCoursePage           = lazyWithRetry(() => import('./pages/Instructor/EditCoursePage').then(m => ({ default: m.EditCoursePage })));
const InstructorCouponsPage    = lazyWithRetry(() => import('./pages/Instructor/InstructorCouponsPage'));
const ProfilePage              = lazyWithRetry(() => import('./pages/Profile/ProfilePage'));
const SettingsPage             = lazyWithRetry(() => import('./pages/Settings/SettingsPage'));
const CertificatePage          = lazyWithRetry(() => import('./pages/Certificate/CertificatePage'));
const MyCertificatesPage       = lazyWithRetry(() => import('./pages/Certificate/MyCertificatesPage'));
const LeaderboardPage          = lazyWithRetry(() => import('./pages/Leaderboard/LeaderboardPage'));
const NotFoundPage             = lazyWithRetry(() => import('./pages/NotFound/NotFoundPage'));
const AdminPage                = lazyWithRetry(() => import('./pages/Admin/AdminPage'));
const PaymentRecoveryPage       = lazyWithRetry(() => import('./pages/PaymentRecovery/PaymentRecoveryPage'));
const ReceiptsPage             = lazyWithRetry(() => import('./pages/Receipts/ReceiptsPage'));
const ReceiptStatementPage     = lazyWithRetry(() => import('./pages/Receipts/ReceiptStatementPage'));
const InstructorsPage          = lazyWithRetry(() => import('./pages/Directory/InstructorsPage'));
const InstructorProfilePage    = lazyWithRetry(() => import('./pages/Directory/InstructorProfilePage'));
const BlogPage                 = lazyWithRetry(() => import('./pages/Blog/BlogPage'));
const BlogPostPage             = lazyWithRetry(() => import('./pages/Blog/BlogPostPage'));
const VerifyCredentialPage     = lazyWithRetry(() => import('./pages/VerifyCredential/VerifyCredentialPage'));
const CommunityPage            = lazyWithRetry(() => import('./pages/Community/CommunityPage'));

// Shared full-screen loading state, used consistently by every route guard
// below instead of each one inventing its own behavior (previously
// ProtectedRoute showed a spinner while PublicOnlyRoute/StudentOnlyRoute
// silently rendered nothing, an inconsistent, confusing experience).
function RouteLoadingScreen() {
  return <AfricaMapLoader />;
}

// Vite's default preload-error action is an immediate full-page reload. Stop
// that action so active work is not discarded; lazyWithRetry performs one
// bounded retry and the existing full-screen update notice remains the only
// refresh path when a new build is required.
function ChunkLoadRecovery() {
  useEffect(() => {
    const handlePreloadError = event => {
      // Suppress Vite's unconditional full-page reload. The lazy import wrapper
      // performs one bounded retry; the update notice independently checks
      // version.json before asking the learner to refresh.
      event.preventDefault();
      window.dispatchEvent(new CustomEvent('learnafrica:chunk-load-failed', {
        detail: {
          path: window.location.pathname,
          at: Date.now(),
          message: String(event?.payload?.message || 'A page resource could not be loaded'),
        },
      }));
    };
    window.addEventListener('vite:preloadError', handlePreloadError);
    return () => window.removeEventListener('vite:preloadError', handlePreloadError);
  }, []);
  return null;
}

// App-wide connection notice. It preserves the current route and form state
// while offline; reconnecting never forces a reload or replays a pending write.
function NetworkStatusNotice() {
  const [status, setStatus] = useState(() => (
    typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'online'
  ));

  useEffect(() => {
    let clearTimer;
    const handleOffline = () => {
      window.clearTimeout(clearTimer);
      setStatus('offline');
    };
    const handleOnline = () => {
      window.clearTimeout(clearTimer);
      setStatus('restored');
      clearTimer = window.setTimeout(() => setStatus('online'), 3500);
    };
    const handleNetworkIssue = () => setStatus('issue');
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    window.addEventListener('learnafrica:network-error', handleNetworkIssue);
    return () => {
      window.clearTimeout(clearTimer);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('learnafrica:network-error', handleNetworkIssue);
    };
  }, []);

  if (status === 'online') return null;
  const offline = status === 'offline';
  return (
    <div role="status" aria-live="polite"
      className={`sticky top-0 z-[100] w-full px-3 py-2 text-center text-xs font-semibold shadow-sm ${offline ? 'bg-amber-600 text-white' : 'bg-primary text-primary-foreground'}`}>
      {status === 'offline'
        ? 'You are offline. LearnAfrica will stay open, but changes cannot be saved until your connection returns.'
        : status === 'issue'
          ? 'The connection was interrupted. Check your internet and retry when it is stable.'
          : 'Connection restored. You can continue using LearnAfrica.'}
    </div>
  );
}

// ── Route Guards ──────────────────────────────────────────────────────────────
function ProtectedRoute({ children, allowedRoles, returnUrl }) {
  const { isAuthenticated, isLoading, user } = useAuth();
  if (isLoading) return <RouteLoadingScreen />;
  if (!isAuthenticated) return <Navigate to={returnUrl ? `/login?returnUrl=${encodeURIComponent(returnUrl)}` : '/login'} replace />;
  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    // Instructors go to instructor dashboard, not student dashboard
    if (user?.role === 'instructor') return <Navigate to="/instructor" replace />;
    if (['admin','superadmin'].includes(user?.role)) return <Navigate to="/admin" replace />;
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

// The course catalogue is for visitors and students only.
function CatalogRoute({ children }) {
  const { isLoading, user } = useAuth();
  if (isLoading) return <RouteLoadingScreen />;
  if (['admin','superadmin'].includes(user?.role)) return <Navigate to="/admin" replace />;
  if (user?.role === 'instructor') return <Navigate to="/instructor" replace />;
  return children;
}

function PublicOnlyRoute({ children }) {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();
  // Fast path: with no stored token the visitor is definitely logged out, so
  // render the login/signup form immediately instead of flashing a spinner
  // while the (token-less) session bootstrap runs.
  const hasToken = typeof window !== 'undefined' && !!sessionStorage.getItem('auth_token');
  if (!hasToken) return children;
  if (isLoading) return <RouteLoadingScreen />;
  if (isAuthenticated) {
    // Successful login/signup deliberately stays on the auth route for the
    // confirmation screen; the user chooses when to enter the dashboard.
    if (location.state?.authFlowInProgress || location.state?.showAuthSuccess) return children;
    if (['admin','superadmin'].includes(user?.role)) return <Navigate to="/admin" replace />;
    if (user?.role === 'instructor') return <Navigate to="/instructor" replace />;
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

// Students cannot access instructor routes and vice versa
function StudentOnlyRoute({ children }) {
  const { isAuthenticated, isLoading, user } = useAuth();
  if (isLoading) return <RouteLoadingScreen />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (['instructor','admin','superadmin'].includes(user?.role)) return <Navigate to="/instructor" replace />;
  return children;
}

// ── App Gate ──────────────────────────────────────────────────────────────
// Intentionally a pass-through. It used to render its own full-screen spinner
// on top of the per-route loading screen, so every refresh briefly showed two
// different spinners in a row (the login/signup "flicker"). The route guards
// below already render RouteLoadingScreen when they genuinely need to wait, so
// this wrapper no longer duplicates that wait.
function AppGate({ children }) {
  return children;
}

// Reset the viewport when navigating between pages. React Router keeps the
// previous scroll position by default, which can make a new page open near its
// footer. Preserve intentional in-page anchors such as the community discussion.
function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(decodeURIComponent(hash.slice(1)));
      if (target) {
        target.scrollIntoView({ block: 'start' });
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);

  return null;
}

function AppRoutes() {
  return (
    <Suspense fallback={<RouteLoadingScreen />}>
    <Routes>
      {/* ── Public ── */}
      <Route path="/" element={<MainLayout />}>
        <Route index element={<LandingPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="courses" element={<CatalogRoute><CoursesPage /></CatalogRoute>} />
        <Route path="courses/:courseId" element={<CourseDetailPage />} />
        <Route path="instructors" element={<InstructorsPage />} />
        <Route path="instructors/:instructorId" element={<InstructorProfilePage />} />
        <Route path="blog" element={<BlogPage />} />
        <Route path="blog/:slug" element={<BlogPostPage />} />
        <Route path="verify-credential" element={<VerifyCredentialPage />} />
        <Route path="verify" element={<Navigate to="/verify-credential" replace />} />
        <Route path="community" element={<ProtectedRoute><ErrorBoundary><CommunityPage /></ErrorBoundary></ProtectedRoute>} />
      </Route>

      {/* ── Auth ── */}
      {/* Every auth step renders its own full-page chrome (AuthCard), so none of
          them sit inside AuthLayout. Wrapping them in both stacked two back
          buttons, two theme toggles and two logos. */}
      <Route path="login"  element={<PublicOnlyRoute><LoginPage /></PublicOnlyRoute>} />
      <Route path="signup" element={<PublicOnlyRoute><SignupPage /></PublicOnlyRoute>} />
      <Route path="verify-email"    element={<PublicOnlyRoute><EmailVerificationPage /></PublicOnlyRoute>} />
      <Route path="copy-code"       element={<CopyVerificationCodePage />} />
      <Route path="forgot-password" element={<PublicOnlyRoute><ForgotPasswordPage /></PublicOnlyRoute>} />
      <Route path="reset-password"  element={<ResetPasswordPage />} />
      <Route path="signup/instructor-onboarding"
        element={<PublicOnlyRoute><InstructorOnboarding /></PublicOnlyRoute>} />
      <Route path="signup/instructor-info"
        element={<PublicOnlyRoute><InstructorInfoPage /></PublicOnlyRoute>} />

      {/* ── Payment (students only) ── */}
      <Route path="payment/return"
        element={<PaymentReturnPage />} />
      <Route path="payment/:courseId"
        element={<ProtectedRoute allowedRoles={['student']}><PaymentPage /></ProtectedRoute>} />

      {/* ── Student Dashboard ── */}
      <Route path="dashboard"
        element={<StudentOnlyRoute><DashboardLayout /></StudentOnlyRoute>}>
        <Route index element={<StudentDashboard />} />
        <Route path="leaderboard" element={<LeaderboardPage />} />
      </Route>
      {/* Keep older bookmarks working while sending learners to the registered route. */}
      <Route path="leaderboard" element={<Navigate to="/dashboard/leaderboard" replace />} />

      {/* ── Shared profile / settings (all authenticated) ── */}
      <Route element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
        <Route path="profile"  element={<ProfilePage />} />
        <Route path="my-certificates" element={<StudentOnlyRoute><MyCertificatesPage /></StudentOnlyRoute>} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="receipts" element={<ReceiptsPage />} />
        <Route path="receipts/:tid" element={<ReceiptStatementPage />} />
      </Route>

      {/* ── Certificate ── */}
      <Route path="/certificate/:courseId"
        element={<ProtectedRoute><CertificatePage /></ProtectedRoute>} />

      {/* ── Learning & Instructor Preview: use MainLayout (LearnAfrica nav on top) ── */}
      <Route path="/" element={<MainLayout />}>
        <Route path="instructor/preview/:courseId"
          element={<ProtectedRoute allowedRoles={['instructor','admin','superadmin']}><PreviewCoursePage /></ProtectedRoute>} />
        <Route path="learn/course/:courseId/lesson/:lessonId"
          element={<StudentOnlyRoute><LessonPage /></StudentOnlyRoute>} />
        {/* Quizzes share the lesson shell: navbar on top, fixed viewport height,
            contents sidebar + independently scrolling quiz pane. */}
        <Route path="learn/course/:courseId/quiz/:lessonId"
          element={<StudentOnlyRoute><QuizPage /></StudentOnlyRoute>} />
        <Route path="learn/course/:courseId/quiz/:lessonId/results"
          element={<StudentOnlyRoute><QuizResultsPage /></StudentOnlyRoute>} />
      </Route>

      {/* ── Instructor (instructor + admin only) ── */}
      <Route path="instructor"
        element={<ProtectedRoute allowedRoles={['instructor','admin','superadmin']}>
          <InstructorLayout />
        </ProtectedRoute>}>
        <Route index element={<InstructorDashboard />} />
        <Route path="courses"        element={<ManageCoursesPage />} />
        <Route path="course-transfers" element={<CourseTransfersPage />} />
        <Route path="courses/create"     element={<CreateCoursePage />} />
        <Route path="courses/edit/:courseId" element={<EditCoursePage />} />
        <Route path="coupons"        element={<InstructorCouponsPage />} />
        <Route path="analytics"      element={<AnalyticsPage />} />
        <Route path="receipts"       element={<ReceiptsPage />} />
        <Route path="settings"       element={<SettingsPage />} />
        <Route path="payment-issues" element={<PaymentRecoveryPage />} />
      </Route>

      {/* Registration checkout lives OUTSIDE the instructor layout: a pending
          instructor (the only person who owes the fee) is blocked by
          InstructorLayout, so nesting it there made checkout unreachable. */}
      <Route path="instructor/registration-payment"
        element={<ProtectedRoute allowedRoles={['instructor','admin','superadmin']}>
          <RegistrationPaymentPage />
        </ProtectedRoute>} />

      {/* Approved instructors whose country-aware profile is incomplete land
          here. Also outside InstructorLayout, which blocks them. */}
      <Route path="instructor/complete-profile"
        element={<ProtectedRoute allowedRoles={['instructor','admin','superadmin']}>
          <InstructorProfileCompletion />
        </ProtectedRoute>} />

      {/* ── Admin ── */}
      <Route path="admin"
        element={<ProtectedRoute allowedRoles={['admin','superadmin']}>
          <DashboardLayout />
        </ProtectedRoute>}>
        <Route index element={<AdminPage />} />
        <Route path="payment-recovery" element={<PaymentRecoveryPage admin />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ScrollToTop />
      <ChunkLoadRecovery />
      <AppUpdateNotice />
      <ThemeProvider>
        <ToastProvider>
          <DialogProvider>
          <AuthProvider>
            <AppGate>
              <NetworkStatusNotice />
              <ErrorBoundary>
                <AppRoutes />
              </ErrorBoundary>
            </AppGate>
          </AuthProvider>
          </DialogProvider>
        </ToastProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
