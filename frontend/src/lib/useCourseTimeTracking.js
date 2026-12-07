/**
 * useCourseTimeTracking — shared course minimum-time tracking logic.
 *
 * Previously this logic lived only, inline, inside LessonPage.jsx, so it
 * silently didn't apply during quizzes at all, and had no visible UI or
 * engagement check-in. This hook is now the single implementation, used by
 * both LessonPage and QuizPage, so the timer is genuinely present everywhere
 * a student can be "in" a course, matching how the platform's own minimum-
 * time rule is described.
 *
 * The server remains the authority on how much time actually gets credited
 * (see backend add_course_time); this hook's local counting is only for
 * showing the student a live, responsive number, it periodically re-syncs
 * to the server's own total after every heartbeat so it can't drift far.
 */
import { useState, useEffect, useRef, useCallback } from 'react';
import { API_BASE } from './api';

const HEARTBEAT_SECS = 30;
const CHECKIN_INTERVAL_SECS = 30 * 60; // every 30 real minutes of active time

export function useCourseTimeTracking(courseId, { ready = true } = {}) {
  const [timeSpent, setTimeSpent]       = useState(0);
  const [timeRequired, setTimeRequired] = useState(0);
  const [timeEnforce, setTimeEnforce]   = useState(false);
  const [trackingEnabled, setTrackingEnabled] = useState(false);
  const [showCheckin, setShowCheckin]   = useState(false);
  const [timeReady, setTimeReady] = useState(false);
  const [timeLoadError, setTimeLoadError] = useState(false);
  const [timeMet, setTimeMet] = useState(false);
  const timeSpentRef = useRef(0);
  const timeRequiredRef = useRef(0);
  useEffect(() => {
    timeSpentRef.current = timeSpent;
    timeRequiredRef.current = timeRequired;
  }, [timeSpent, timeRequired]);

  const timeTickRef      = useRef(0);
  const sinceCheckinRef  = useRef(0);
  const pageVisibleRef   = useRef(true);
  const showCheckinRef   = useRef(false);
  useEffect(() => { showCheckinRef.current = showCheckin; }, [showCheckin]);

  const authedFetch = useCallback((url, opts = {}) => {
    const token = sessionStorage.getItem('auth_token');
    return fetch(`${API_BASE}${url}`, {
      ...opts,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(opts.headers || {}) },
    });
  }, []);

  // Fetch current totals once when the course changes
  useEffect(() => {
    if (!courseId) return;
    let cancelled = false;
    // Clear the previous course's display immediately while the next policy loads.
    setTrackingEnabled(false);
    setTimeReady(false);
    setTimeLoadError(false);
    setTimeMet(false);
    setTimeSpent(0);
    setTimeRequired(0);
    timeSpentRef.current = 0;
    timeRequiredRef.current = 0;
    setTimeEnforce(false);
    setShowCheckin(false);
    timeTickRef.current = 0;
    sinceCheckinRef.current = 0;
    authedFetch(`/api/courses/${courseId}/time`)
      .then(r => r.ok ? r.json() : null)
      .then(async d => {
        if (cancelled) return;
        if (!d) { setTimeLoadError(true); setTimeReady(true); return; }
        const initialSpent = Math.max(0, Number(d.spent_seconds || 0));
        const initialRequired = Math.max(0, Number(d.required_seconds || 0));
        timeSpentRef.current = initialSpent;
        timeRequiredRef.current = initialRequired;
        setTimeSpent(initialSpent);
        setTimeRequired(initialRequired);
        setTimeMet(Boolean(d.met));
        setTimeEnforce(Boolean(d.enforce));
        const shouldTrack = Boolean(d.enforce) && initialRequired > 0 && initialSpent < initialRequired;
        if (shouldTrack) {
          // Establish a fresh server-side active session before the live timer
          // starts. This prevents time away from the course between visits
          // from being credited toward the requirement.
          const startResponse = await authedFetch(
            `/api/courses/${courseId}/time`,
            { method: 'POST', body: JSON.stringify({ seconds: 1, session_start: true }) }
          );
          const startData = startResponse.ok ? await startResponse.json() : null;
          if (!startData || typeof startData.total_seconds !== 'number') {
            setTimeLoadError(true);
            setTimeReady(true);
            return;
          }
          const startedTotal = Math.min(initialRequired, Math.max(0, startData.total_seconds));
          timeSpentRef.current = startedTotal;
          setTimeSpent(startedTotal);
          setTimeMet(Boolean(startData.met));
          setTrackingEnabled(!startData.met);
        } else {
          setTimeEnforce(Boolean(d.enforce));
          setTrackingEnabled(false);
        }
        setTimeReady(true);
      })
      .catch(() => { if (!cancelled) { setTimeLoadError(true); setTimeReady(true); } });
    return () => { cancelled = true; };
  }, [courseId, authedFetch]);

  const sendHeartbeat = useCallback((delta) => {
    if (delta <= 0 || !courseId || !trackingEnabled) return Promise.resolve(null);
    return authedFetch(`/api/courses/${courseId}/time`, { method: 'POST', body: JSON.stringify({ seconds: delta }) })
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        if (d && typeof d.total_seconds === 'number') {
          const total = Math.min(timeRequiredRef.current, Math.max(0, Number(d.total_seconds) || 0));
          timeSpentRef.current = total;
          setTimeSpent(total);
          setTimeMet(Boolean(d.met));
          if (d.met === true) setTrackingEnabled(false);
        }
        return d;
      })
      .catch(() => null);
  }, [courseId, authedFetch, trackingEnabled]);

  // Do not let the server count time while this tab is hidden. Flush the
  // foreground seconds accrued so far, then reset the server clock. On return,
  // establish a new baseline before allowing the local ticker to resume.
  useEffect(() => {
    const onVis = () => {
      const isVisible = !document.hidden;
      pageVisibleRef.current = false;
      if (!courseId || !trackingEnabled) {
        pageVisibleRef.current = isVisible;
        return;
      }
      const delta = timeTickRef.current;
      timeTickRef.current = 0;
      const flush = delta > 0 ? sendHeartbeat(delta) : Promise.resolve(null);
      flush.finally(() => {
        authedFetch('/api/courses/' + courseId + '/time', {
          method: 'POST',
          body: JSON.stringify({ seconds: 1, session_start: true }),
          keepalive: true,
        }).catch(() => null).finally(() => {
          pageVisibleRef.current = !document.hidden;
        });
      });
    };
    document.addEventListener('visibilitychange', onVis);
    pageVisibleRef.current = !document.hidden;
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [courseId, trackingEnabled, sendHeartbeat, authedFetch]);

  // Local ticker: increments the displayed time every second while visible,
  // sends a heartbeat every 30s, and pauses for an engagement check-in every
  // 30 real minutes of continuously active time.
  useEffect(() => {
    if (!courseId || !ready || !trackingEnabled) return;
    const id = setInterval(() => {
      if (!pageVisibleRef.current || showCheckinRef.current) return;
      const remaining = Math.max(0, timeRequiredRef.current - timeSpentRef.current);
      if (remaining <= 0) {
        // The browser may reach the visual cap a second or two before the
        // server's last heartbeat has credited the same elapsed interval.
        // Keep sending presence heartbeats (without increasing the display)
        // until the server confirms the requirement has been met.
        sinceCheckinRef.current += 1;
        if (sinceCheckinRef.current >= HEARTBEAT_SECS) {
          sinceCheckinRef.current = 0;
          sendHeartbeat(1);
        }
        return;
      }
      timeTickRef.current += 1;
      sinceCheckinRef.current += 1;
      // Advance the ref and UI together; do not wait for a React effect to sync.
      const nextSpent = Math.min(timeRequiredRef.current, timeSpentRef.current + 1);
      timeSpentRef.current = nextSpent;
      setTimeSpent(nextSpent);

      if (nextSpent >= timeRequiredRef.current) {
        const delta = timeTickRef.current;
        timeTickRef.current = 0;
        sinceCheckinRef.current = 0;
        sendHeartbeat(delta);
        return;
      }
      if (sinceCheckinRef.current >= CHECKIN_INTERVAL_SECS) {
        const delta = timeTickRef.current;
        timeTickRef.current = 0;
        sinceCheckinRef.current = 0;
        sendHeartbeat(delta);
        setShowCheckin(true);
        return;
      }
      if (timeTickRef.current >= HEARTBEAT_SECS) {
        const delta = timeTickRef.current;
        timeTickRef.current = 0;
        sendHeartbeat(delta);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [courseId, ready, trackingEnabled, sendHeartbeat]);

  // Flush using an authenticated keepalive request. sendBeacon cannot set
  // the Bearer header required by the protected endpoint.
  useEffect(() => {
    return () => {
      const delta = timeTickRef.current;
      if (!courseId || delta <= 0 || !trackingEnabled) return;
      try {
        const token = sessionStorage.getItem('auth_token');
        if (!token) return;
        fetch(`${API_BASE}/api/courses/${courseId}/time`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ seconds: delta }),
          keepalive: true,
        }).catch(() => {});
      } catch (_) {}
    };
  }, [courseId, trackingEnabled]);

  const confirmContinue = useCallback(() => setShowCheckin(false), []);

  return { timeSpent: Math.min(timeSpent, timeRequired || timeSpent), timeRequired, timeEnforce, timeMet, showCheckin, confirmContinue, timeReady, timeLoadError };
}
