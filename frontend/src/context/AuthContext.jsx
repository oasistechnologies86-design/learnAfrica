import { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import io from 'socket.io-client';
import { useToast } from '../components/common/Toast';

const AuthContext = createContext();
export { AuthContext };
// In production: VITE_API_URL must be set to the current Render backend URL in Vercel
// In development: empty string (Vite proxy forwards /api → localhost:5000)
const API_BASE = import.meta.env.VITE_API_URL || '';

function reportNetworkFailure() {
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('learnafrica:network-error'));
    }
  } catch { /* diagnostics must never interrupt request handling */ }
}

async function api(endpoint, options = {}) {
  const token = sessionStorage.getItem('auth_token');
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  // Only replay requests that are safe by HTTP semantics. A network error
  // after a POST/PUT/PATCH/DELETE may mean the server committed the action
  // but the response was lost; replaying it can duplicate purchases, quiz
  // attempts, account changes or other mutations.
  const method = String(options.method || 'GET').toUpperCase();
  // Do not replay mutations automatically. An Idempotency-Key is useful only
  // when the server endpoint explicitly implements and persists that contract.
  const safeToRetry = ['GET', 'HEAD', 'OPTIONS'].includes(method);
  const retryableStatuses = new Set([502, 503, 504]);
  let res;

  try {
    res = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
  } catch (networkErr) {
    if (safeToRetry && !options.signal?.aborted) {
      await new Promise(r => setTimeout(r, 1200));
      try {
        res = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
      } catch {
        reportNetworkFailure();
        throw new Error(typeof navigator !== 'undefined' && navigator.onLine === false ? 'You appear to be offline. Reconnect to continue; this request was not automatically repeated.' : 'Network error. The request may not have completed; check its status before trying again.');
      }
    } else {
      reportNetworkFailure();
      throw new Error(typeof navigator !== 'undefined' && navigator.onLine === false ? 'You appear to be offline. Reconnect to continue; this request was not automatically repeated.' : 'Network error. The request may not have completed; check its status before trying again.');
    }
  }

  if (safeToRetry && retryableStatuses.has(res.status) && !options.signal?.aborted) {
    await new Promise(r => setTimeout(r, 1200));
    try {
      res = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
    } catch {
      throw new Error('The server response was interrupted. Please check the request status before trying again.');
    }
  }

  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    if (!res.ok) {
      throw new Error(`Server error (HTTP ${res.status}). Please try again.`);
    }
    throw new Error('Invalid response from server');
  }
  if (!res.ok) {
    const error = new Error(data.error || data.detail || `HTTP ${res.status}`);
    error.status = res.status;
    throw error;
  }
  return data;
}

function parseUser(raw) {
  if (!raw) return null;
  const u = raw.id ? raw : (raw.user?.id ? raw.user : null);
  if (!u?.id) return null;
  return {
    id: u.id, name: u.name || '', email: u.email || '',
    role: u.role || 'student', avatar: u.avatar || null,
    phone: u.phone || '',
    education_type: u.education_type || '',
    institution_id: u.institution_id || '',
    index_number: u.index_number || '',
    current_form_id: u.current_form_id || '',
    current_class_id: u.current_class_id || '',
    current_programme_id: u.current_programme_id || '',
    current_level_id: u.current_level_id || '',
    institution_name: u.institution_name || '',
    current_form_name: u.current_form_name || '',
    current_class_name: u.current_class_name || '',
    current_programme_name: u.current_programme_name || '',
    current_level_name: u.current_level_name || '',
    current_academic_year_name: u.current_academic_year_name || '',
    academic_status: u.academic_status || 'active',
    bio: u.bio || '', location: u.location || '', website: u.website || '',
    instructor_field: u.instructor_field || u.instructor_title || '',
    instructor_status: u.instructor_status || 'none',
    payment_method_configured: u.payment_method_configured,
    stats: u.stats || {}, badges: Array.isArray(u.badges) ? u.badges : [],
    settings: u.settings || {}, created_at: u.created_at || null,
    last_login: u.last_login || u.last_login_at || null,
    enrollments: Array.isArray(u.enrollments) ? u.enrollments : [],
  };
}

function buildEnrollmentMap(enrollments) {
  const map = {};
  if (!Array.isArray(enrollments)) return map;
  enrollments.forEach(e => { if (e?.course_id) map[e.course_id] = e.progress ?? 0; });
  return map;
}

export function AuthProvider({ children }) {
  const { showToast } = useToast();
  const [user, setUser]                         = useState(null);
  const [isLoading, setIsLoading]               = useState(true);
  const [sessionError, setSessionError]         = useState(null);
  const [notifications, setNotifications]       = useState([]);
  const [notificationSoundEnabledState, setNotificationSoundEnabledState] = useState(
    () => localStorage.getItem('learnafrica_notification_sound') !== 'off'
  );
  const notificationAudioRef = useRef(null);
  const seenLiveNotificationIdsRef = useRef(new Set());

  const setNotificationSoundEnabled = useCallback((enabled) => {
    setNotificationSoundEnabledState(Boolean(enabled));
    localStorage.setItem('learnafrica_notification_sound', enabled ? 'on' : 'off');
    if (enabled && notificationAudioRef.current?.state === 'suspended') {
      notificationAudioRef.current.resume().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const unlockNotificationAudio = () => {
      if (!notificationAudioRef.current) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) notificationAudioRef.current = new AudioContextClass();
      }
      if (notificationAudioRef.current?.state === 'suspended') {
        notificationAudioRef.current.resume().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', unlockNotificationAudio, { once: true });
    window.addEventListener('keydown', unlockNotificationAudio, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockNotificationAudio);
      window.removeEventListener('keydown', unlockNotificationAudio);
    };
  }, []);

  const playNotificationChime = useCallback(() => {
    if (!notificationSoundEnabledState) return;
    const audio = notificationAudioRef.current;
    if (!audio || audio.state !== 'running') return;
    const now = audio.currentTime;
    [880, 1174].forEach((frequency, index) => {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      const start = now + index * 0.13;
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.24);
    });
  }, [notificationSoundEnabledState]);
  const [rawCourses, setRawCourses]             = useState([]);
  const [enrollmentMap, setEnrollmentMap]       = useState({});
  // Pending instructor who still owes the registration fee. Set on login,
  // signup, email verification and session bootstrap so the paid flow can
  // route to checkout on every path (not only immediately after signup).
  const [registrationPaymentDue, setRegistrationPaymentDue] = useState(false);
  // Whether an instructor's country-aware profile is complete. Derived from the
  // server on every auth path; the client cannot set it.
  const [profileComplete, setProfileComplete] = useState(true);
  // Use a ref for socket so we never get stale closures in logout
  const socketRef = useRef(null);

  const courses = useMemo(() => rawCourses.map(c => ({
    ...c, progress: enrollmentMap[c.id] ?? 0, isEnrolled: c.id in enrollmentMap,
  })), [rawCourses, enrollmentMap]);

  const unreadCount = useMemo(() => notifications.filter(n => !n.read).length, [notifications]);

  // ── WebSocket ─────────────────────────────────────────────────────────────
  const disconnectSocket = useCallback(() => {
    if (socketRef.current) {
      try { socketRef.current.disconnect(); } catch {}
      socketRef.current = null;
    }
  }, []);

  const initSocket = useCallback((token) => {
    if (!token) return;
    // Always disconnect any existing socket first
    disconnectSocket();
    try {
      const socketUrl = API_BASE || (import.meta.env.DEV ? 'http://localhost:5000' : window.location.origin);
    const s = io(socketUrl, {
        // Send JWT in the Socket.IO handshake auth payload, never in the URL.
        auth: { token },
        transports: ['polling', 'websocket'], // polling first avoids invalid frame header
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 2000,
        timeout: 10000,
      });
      s.on('connect', () => { console.log('[WebSocket] connected'); window.__learnafricaSocket = s; });
      s.on('connect_error', (e) => console.warn('WS connect error:', e.message));
      s.on('disconnect', (reason) => {
        console.log('[WebSocket] disconnected:', reason);
        if (reason === 'io client disconnect') { window.__learnafricaSocket = null; return; }
      });
      s.on('new_notification', (n) => {
        const liveId = n?.id == null ? null : String(n.id);
        if (liveId && seenLiveNotificationIdsRef.current.has(liveId)) return;
        if (liveId) seenLiveNotificationIdsRef.current.add(liveId);
        setNotifications(prev => {
          if (liveId && prev.some(item => String(item.id) === liveId)) return prev;
          return [{ ...n, read: false }, ...prev];
        });
        playNotificationChime();
      });
      socketRef.current = s;
    } catch (e) {
      console.warn('Socket init error:', e.message);
    }
  }, [disconnectSocket, playNotificationChime]);

  // ── Loaders ───────────────────────────────────────────────────────────────
  const loadProfile = useCallback(async () => {
    const raw = await api('/api/users/profile');
    const parsed = parseUser(raw);
    if (!parsed) throw new Error('Profile missing id');
    setEnrollmentMap(buildEnrollmentMap(raw.enrollments));
    setUser(parsed);
    return parsed;
  }, []);

  // Re-check whether the registration fee is still outstanding. Called after a
  // successful payment so the pending-instructor redirect to checkout clears.
  const refreshRegistrationPayment = useCallback(async () => {
    try {
      const v = await api('/api/auth/verify');
      const due = !!v?.requires_registration_payment;
      setRegistrationPaymentDue(due);
      return due;
    } catch {
      return false;
    }
  }, []);

  const loadCourses = useCallback(async () => {
    try {
      const { courses: data } = await api('/api/courses');
      setRawCourses(Array.isArray(data) ? data : []);
    } catch (e) { console.error('loadCourses:', e.message); }
  }, []);

  const loadNotifications = useCallback(async () => {
    try {
      const { notifications: data } = await api('/api/notifications');
      const loaded = Array.isArray(data) ? data : [];
      loaded.forEach(item => {
        if (item?.id != null) seenLiveNotificationIdsRef.current.add(String(item.id));
      });
      setNotifications(loaded);
    } catch {}
  }, []);

  // ── Bootstrap ─────────────────────────────────────────────────────────────
  // The app is unblocked as soon as the session is verified and the profile is
  // loaded. Notifications, the course catalogue and the socket are refreshed in
  // the background so a slow backend (e.g. a Render cold start) never leaves the
  // whole UI behind a full-screen "getting things ready" gate.
  useEffect(() => {
    const init = async () => {
      setIsLoading(true);
      const token = sessionStorage.getItem('auth_token');
      if (token) {
        let verified = null;
        try {
          verified = await api('/api/auth/verify');
          setRegistrationPaymentDue(!!verified?.requires_registration_payment);
          setProfileComplete(verified?.profile_complete !== false);
        } catch (e) {
          const msg = String(e?.message || '');
          if (/suspended/i.test(msg)) {
            setSessionError(msg);
          } else if (e?.status === 401 || e?.status === 404) {
            // Only a server-confirmed unauthorized response invalidates the
            // stored session. Network/5xx failures must not erase a valid token.
            console.warn('Session expired or invalid:', msg);
            sessionStorage.removeItem('auth_token');
            disconnectSocket();
          } else {
            console.warn('Session verification temporarily unavailable:', msg);
            setSessionError('We could not verify your session. Please try again.');
          }
        }
        if (verified && sessionStorage.getItem('auth_token')) {
          try {
            await loadProfile();
          } catch (e) {
            if (e?.status === 401) {
              sessionStorage.removeItem('auth_token');
              disconnectSocket();
              setSessionError('Your session has expired. Please sign in again.');
            } else {
              // A transient profile/API failure is not proof that the JWT is invalid.
              console.error('Profile could not be loaded:', e?.message || e);
              setSessionError('Your session is active, but your profile could not be loaded. Please try again.');
            }
          }
        }
      }
      setIsLoading(false);
      const liveToken = sessionStorage.getItem('auth_token');
      if (liveToken) {
        initSocket(liveToken);
        loadNotifications();
      }
      loadCourses();
    };
    init();
    // Cleanup on unmount
    return () => disconnectSocket();
  }, []); // eslint-disable-line

  // ── Auth Actions ──────────────────────────────────────────────────────────
  const login = useCallback(async ({ email, password }) => {
    setSessionError(null);
    const data = await api('/api/auth/login', {
      method: 'POST', body: JSON.stringify({ email, password }),
    });
    if (!data.token) throw new Error('No token in login response');
    sessionStorage.setItem('auth_token', data.token);
    const parsed = parseUser(data.user);
    if (!parsed) throw new Error('Login response missing user');
    setUser(parsed);
    setEnrollmentMap(buildEnrollmentMap(data.user?.enrollments));
    void loadCourses();
    void loadNotifications();
    initSocket(data.token);
    showToast({ type: 'success', message: `Welcome back, ${parsed.name?.split(' ')[0] || ''}!` });
    // Pass through paid-registration info so a pending instructor who still owes
    // the fee is routed to checkout after login (not only after signup).
    setRegistrationPaymentDue(!!data.requires_registration_payment);
    setProfileComplete(data.profile_complete !== false);
    return { ...parsed, requires_registration_payment: !!data.requires_registration_payment,
             profile_complete: data.profile_complete !== false,
             registration_fee: data.registration_fee, currency: data.currency };
  }, [loadCourses, loadNotifications, initSocket, showToast]);

  const signup = useCallback(async (userData) => {
    const data = await api('/api/auth/signup', {
      method: 'POST', body: JSON.stringify(userData),
    });
    // If backend says the account needs email verification, return a marker so
    // the caller can redirect to /verify-email. Don't try to log in here.
    if (data.needs_verification) {
      showToast({ type: 'success', message: 'Account created, check your email for a verification code.' });
      return { needs_verification: true, email: data.email || userData.email };
    }
    if (!data.token) throw new Error('No token in signup response');
    sessionStorage.setItem('auth_token', data.token);
    const parsed = parseUser(data.user);
    if (!parsed) throw new Error('Signup response missing user');
    setUser(parsed);
    setEnrollmentMap(buildEnrollmentMap(data.user?.enrollments));
    void loadCourses();
    initSocket(data.token);
    showToast({ type: 'success', message: `Welcome to LearnAfrica, ${parsed.name?.split(' ')[0] || ''}!` });
    // Pass through paid-registration info so onboarding can route to checkout.
    setRegistrationPaymentDue(!!data.requires_registration_payment);
    setProfileComplete(data.profile_complete !== false);
    return { ...parsed, requires_registration_payment: !!data.requires_registration_payment,
             profile_complete: data.profile_complete !== false,
             registration_fee: data.registration_fee, currency: data.currency };
  }, [loadCourses, initSocket, showToast]);

  const loginWithGoogle = useCallback(async (credential, role = 'student') => {
    const data = await api('/api/auth/google', {
      method: 'POST', body: JSON.stringify({ credential, role }),
    });
    if (!data.token) throw new Error('No token in Google response');
    sessionStorage.setItem('auth_token', data.token);
    const parsed = parseUser(data.user);
    if (!parsed) throw new Error('Google response missing user');
    setUser(parsed);
    setEnrollmentMap(buildEnrollmentMap(data.user?.enrollments));
    void loadCourses();
    void loadNotifications();
    initSocket(data.token);
    showToast({ type: 'success', message: `Welcome${data.created ? '' : ' back'}, ${parsed.name?.split(' ')[0] || ''}!` });
    setRegistrationPaymentDue(!!data.requires_registration_payment);
    setProfileComplete(data.profile_complete !== false);
    return { ...parsed, requires_registration_payment: !!data.requires_registration_payment,
             profile_complete: data.profile_complete !== false,
             registration_fee: data.registration_fee, currency: data.currency };
  }, [loadCourses, loadNotifications, initSocket, showToast]);

  const logout = useCallback(async () => {
    // Revoke remotely in the background; local sign-out must not wait for a slow API.
    disconnectSocket();
    const revokeRequest = api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    sessionStorage.removeItem('auth_token');
    setUser(null);
    setEnrollmentMap({});
    setNotifications([]);
    setRawCourses([]);
    setRegistrationPaymentDue(false);
    setProfileComplete(true);
    void revokeRequest;
    void loadCourses();
    showToast({ type: 'success', message: "You've been signed out." });
  }, [disconnectSocket, loadCourses, showToast]);

  // ── Profile / Settings ────────────────────────────────────────────────────
  const updateUser = useCallback(async (updates) => {
    const data = await api('/api/users/profile', {
      method: 'PUT', body: JSON.stringify(updates),
    });
    const fresh = parseUser(data.user || data);
    if (fresh) { setUser(fresh); setEnrollmentMap(buildEnrollmentMap(fresh.enrollments)); }
    else setUser(prev => prev ? { ...prev, ...updates } : prev);
    if (updates.settings) {
      try { await api('/api/users/settings', { method: 'PUT', body: JSON.stringify(updates.settings) }); } catch {}
    }
  }, []);

  // ── Progress ──────────────────────────────────────────────────────────────
  const updateProgress = useCallback(async (courseId, lessonId, score = null) => {
    const data = await api('/api/progress/update', {
      method: 'POST',
      body: JSON.stringify({ course_id: courseId, lesson_id: lessonId, quiz_score: score }),
    });
    setEnrollmentMap(prev => ({ ...prev, [courseId]: data.progress }));
    // FIX: this used to only update the course progress percentage, leaving
    // stats like courses_completed and streak stale everywhere else in the
    // app (Dashboard, Profile) until the next login or enrollment. Now it
    // refreshes the shared profile right away, so anything reading from it
    // updates the moment something is actually completed.
    try { await loadProfile(); } catch (_) { /* non-fatal, progress itself already saved */ }
    return data;
  }, [loadProfile]);

  const enrollInCourse = useCallback(async (courseId) => {
    await api(`/api/courses/${courseId}/enroll`, { method: 'POST' });
    await loadProfile();
    await loadCourses();
  }, [loadProfile, loadCourses]);

  // ── Notifications ─────────────────────────────────────────────────────────
  const markAsRead = useCallback(async (nid) => {
    try {
      await api(`/api/notifications/${nid}/read`, { method: 'PUT' });
      setNotifications(prev => prev.map(n => n.id === nid ? { ...n, read: true } : n));
    } catch {}
  }, []);

  const markAllAsRead = useCallback(async () => {
    try {
      await api('/api/notifications/read-all', { method: 'PUT' });
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    } catch {}
  }, []);

  const deleteNotification = useCallback(async (nid) => {
    try {
      await api(`/api/notifications/${nid}`, { method: 'DELETE' });
      setNotifications(prev => prev.filter(n => n.id !== nid));
    } catch {}
  }, []);

  const clearAllNotifications = useCallback(async () => {
    await api('/api/notifications', { method: 'DELETE' });
    setNotifications([]);
  }, []);

  const value = useMemo(() => ({
    user, courses, isAuthenticated: !!user, isLoading, sessionError,
    clearSessionError: () => setSessionError(null),
    role: user?.role, notifications, unreadCount, notificationSoundEnabled: notificationSoundEnabledState, setNotificationSoundEnabled,
    registrationPaymentDue,
    profileComplete,
    refreshRegistrationPayment,
    login, signup, loginWithGoogle, logout, updateUser, updateProgress,
    enrollInCourse, markAsRead, markAllAsRead, deleteNotification, clearAllNotifications,
    refreshCourses: loadCourses,
    refreshProfile: loadProfile,
  }), [user, courses, isLoading, sessionError, notifications, unreadCount, notificationSoundEnabledState, setNotificationSoundEnabled,
      registrationPaymentDue, profileComplete, refreshRegistrationPayment,
      login, signup, loginWithGoogle, logout, updateUser, updateProgress,
      enrollInCourse, markAsRead, markAllAsRead, deleteNotification, clearAllNotifications,
      loadCourses, loadProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
