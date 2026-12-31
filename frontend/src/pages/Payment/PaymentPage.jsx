import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  LockKeyhole, CheckCircle2, Loader2, AlertCircle, Ticket, ArrowLeft, Award, Calendar, Clock,
  Wallet, ArrowRightCircle, ShieldCheck, BookOpen, FileText, X, TicketCheck,
} from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { API_BASE } from '@/lib/api';
import { formatPrice } from '@/lib/money';
import { courseThumbnail } from '@/lib/courseThumbnail';
import { normalizeGhPhone, isValidIntlPhone } from '@/lib/payoutDetails';
import { PhoneField } from '@/components/common/PhoneField';
import { formatPaymentMethod } from '@/lib/paymentMethod';
import { ThemeToggle } from '@/components/layout/ThemeToggle';

// ────────────────────────────────────────────────────────────────────────────

function PaymentVerificationFeedback({ feedback, onDismiss }) {
  if (!feedback) return null;

  const isPending = feedback.type === 'pending';
  const isWarning = feedback.type === 'warning';
  const isSuccess = feedback.type === 'success';
  const isError = feedback.type === 'error' || feedback.type === 'failed';
  const Icon = isPending ? Clock : isWarning ? AlertCircle : isSuccess ? CheckCircle2 : AlertCircle;
  const tone = isPending || isWarning
    ? 'border-amber-300/70 bg-amber-50/80 text-amber-950 dark:border-amber-800/80 dark:bg-amber-950/25 dark:text-amber-100'
    : isSuccess
      ? 'border-emerald-300/70 bg-emerald-50/80 text-emerald-950 dark:border-emerald-800/70 dark:bg-emerald-950/25 dark:text-emerald-100'
      : 'border-destructive/30 bg-destructive/5 text-foreground';

  return (
    <div role={isError ? 'alert' : 'status'} aria-live={isError ? 'assertive' : 'polite'}
      className={cn('w-full rounded-md border px-2.5 py-2 text-left', tone)}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <Icon className={cn('mt-0.5 h-4 w-4 shrink-0',
            isPending || isWarning ? 'text-amber-700 dark:text-amber-300' :
              isSuccess ? 'text-emerald-700 dark:text-emerald-300' : 'text-destructive')}
            aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-xs font-semibold">{feedback.title}</p>
            <p className="mt-0.5 text-[11px] leading-snug">{feedback.message}</p>
          </div>
        </div>
        <button type="button" aria-label="Dismiss payment verification message" title="Dismiss"
          onClick={onDismiss}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-current/70 transition hover:bg-black/5 hover:text-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:hover:bg-white/10">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export default function PaymentPage() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const { user, refreshCourses, refreshProfile } = useAuth();

  // React Router's history index distinguishes an in-app visit from a direct
  // checkout URL. Never send a learner back to an unrelated external page.
  const handleBack = () => {
    if (window.history.state?.idx > 0) navigate(-1);
    else navigate(courseId ? `/courses/${courseId}` : '/courses');
  };

  const [course,  setCourse]  = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState('');
  const [step,    setStep]    = useState('form'); // form | processing | success
  const [error,   setError]   = useState('');
  const [receipt, setReceipt] = useState(null);
  const [pendingPaymentRef, setPendingPaymentRef] = useState('');
  const [pendingAccessCode, setPendingAccessCode] = useState('');
  const [fallbackCheckoutUrl, setFallbackCheckoutUrl] = useState('');
  const [showPendingRecovery, setShowPendingRecovery] = useState(false);
  const [verifyingPayment, setVerifyingPayment] = useState(false);
  const [verificationFeedback, setVerificationFeedback] = useState(null);
  const verificationInFlight = useRef(false);

  // Students tell us who they are here; payment details are collected securely
  // by Paystack's hosted or popup checkout. Raw card details never pass through
  // our servers (PCI scope stays with Paystack).
  const [details,  setDetails]  = useState({
    name:  user?.name  || '',
    phone: user?.phone || '',
    city:  '',
  });
  const [errs,     setErrs]     = useState({});
  const [learnerPaymentMethod, setLearnerPaymentMethod] = useState(() => {
    try { return sessionStorage.getItem(`learnafrica:payment-method:${courseId}`) || 'any'; } catch (_) { return 'any'; }
  });

  // The first screen collects the student's contact details for the receipt and
  // order reference only. The payment method (card / mobile money / bank) and
  // the number are entered once, on Paystack's hosted page — so the student
  // never types the same number twice.

  // ── Coupon state ─────────────────────────────────────────────────
  const [showCouponInput, setShowCouponInput] = useState(false);
  const [couponInput,     setCouponInput]     = useState('');
  const [couponLoading,   setCouponLoading]   = useState(false);
  const [couponError,     setCouponError]     = useState('');
  const [appliedCoupon,   setAppliedCoupon]   = useState(null); // {code, discount_amount, final_amount, original_amount}

  const applyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setCouponLoading(true); setCouponError('');
    try {
      const res = await fetch(`${API_BASE}/api/coupons/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, course_id: courseId }),
      });
      const data = await res.json();
      if (!res.ok || !data.valid) {
        setCouponError(data.error || 'Invalid coupon.');
        setAppliedCoupon(null);
      } else {
        setAppliedCoupon(data);
        setCouponInput(code);
        setShowCouponInput(false);
      }
    } catch {
      setCouponError('Could not validate coupon. Try again.');
    }
    setCouponLoading(false);
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponError('');
    setShowCouponInput(false);
  };

  const verifyPendingPayment = useCallback(async (reference, { manual = false } = {}) => {
    if (!reference) {
      setVerificationFeedback({
        type: 'error',
        title: 'Payment details not found',
        message: 'We could not find the saved payment reference. Please contact LearnAfrica support before making another payment.',
      });
      return;
    }
    const dismissedKey = `learnafrica:payment-verification-dismissed:${reference}`;
    if (manual) {
      try { localStorage.removeItem(dismissedKey); } catch (_) {}
    }
    const feedbackWasDismissed = () => {
      try { return localStorage.getItem(dismissedKey) === '1'; } catch (_) { return false; }
    };
    if (verificationInFlight.current) return;
    verificationInFlight.current = true;
    setVerifyingPayment(true);
    setVerificationFeedback(null);
    try {
      const token = sessionStorage.getItem('auth_token');
      const res = await fetch(`${API_BASE}/api/payments/verify/${encodeURIComponent(reference)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = await res.json().catch(() => ({}));
      const recognisedStatus = ['success', 'failed', 'pending', 'refunded'].includes(data.status);
      if (!res.ok && !recognisedStatus) {
        throw new Error(data.error || data.message || data.detail || `Payment verification could not be completed (HTTP ${res.status}). Please try again shortly.`);
      }
      if (data.status === 'success') {
        try {
          sessionStorage.removeItem('pending_payment_ref');
          sessionStorage.removeItem('pending_payment_course');
          sessionStorage.removeItem('pending_payment_access_code');
          sessionStorage.removeItem('pending_payment_checkout_url');
          sessionStorage.removeItem(`learnafrica:checkout:${courseId}`);
        } catch (_) {}
        setPendingPaymentRef('');
        setPendingAccessCode('');
        setFallbackCheckoutUrl('');
        setShowPendingRecovery(false);

        setReceipt(data);
        setStep('success');
        setError('');
        setVerificationFeedback(null);
        await Promise.allSettled([refreshCourses?.(), refreshProfile?.()]);
      } else if (data.status === 'refunded') {
        try {
          sessionStorage.removeItem('pending_payment_ref');
          sessionStorage.removeItem('pending_payment_course');
          sessionStorage.removeItem('pending_payment_access_code');
          sessionStorage.removeItem('pending_payment_checkout_url');
          sessionStorage.removeItem(`learnafrica:checkout:${courseId}`);
        } catch (_) {}
        setPendingPaymentRef('');
        setPendingAccessCode('');
        setFallbackCheckoutUrl('');
        setShowPendingRecovery(false);

        setVerificationFeedback({
          type: 'warning',
          title: 'Payment reversed or refunded',
          message: 'Paystack reports that this payment was reversed or refunded. Please contact LearnAfrica support before trying again.',
        });
      } else if (data.status === 'failed') {
        try {
          sessionStorage.removeItem('pending_payment_ref');
          sessionStorage.removeItem('pending_payment_course');
          sessionStorage.removeItem('pending_payment_access_code');
          sessionStorage.removeItem('pending_payment_checkout_url');
          sessionStorage.removeItem(`learnafrica:checkout:${courseId}`);
        } catch (_) {}
        setPendingPaymentRef('');
        setPendingAccessCode('');
        setFallbackCheckoutUrl('');
        setShowPendingRecovery(false);

        setVerificationFeedback({
          type: 'failed',
          title: 'Payment unsuccessful',
          message: 'Paystack has confirmed that this payment was not completed. You can try again when you are ready.',
        });
      } else {
        setShowPendingRecovery(true);
        if (!feedbackWasDismissed()) setVerificationFeedback({
          type: 'pending',
          title: 'Payment not confirmed yet',
          message: 'We have not received confirmation of your payment. If you have already paid, please wait a little and check again. If you have not completed payment, continue your existing checkout. Do not make another payment while this transaction is being checked.',
        });
      }
    } catch (verifyError) {
      setShowPendingRecovery(true);
      if (!feedbackWasDismissed()) setVerificationFeedback({
        type: 'error',
        title: 'We could not verify your payment',
        message: verifyError?.message || 'The verification service is temporarily unavailable. Your payment reference is still saved. Please try again shortly.',
      });
    } finally {
      verificationInFlight.current = false;
      setVerifyingPayment(false);
    }
  }, [courseId, refreshCourses, refreshProfile]);

  // New and resumed purchases use Paystack hosted Secure Checkout.
  const openPaystackCheckout = (data) => {
    const reference = data.transaction_id || data.reference || data.receipt_id || '';
    const checkoutUrl = data.checkout_url || data.authorization_url || '';
    if (reference) {
      try {
        sessionStorage.setItem('pending_payment_ref', reference);
        sessionStorage.setItem('pending_payment_course', courseId);
        sessionStorage.setItem('pending_payment_access_code', '');
        sessionStorage.setItem('pending_payment_checkout_url', checkoutUrl);
      } catch (_) {}
      setPendingPaymentRef(reference);
    }
    setPendingAccessCode('');
    setFallbackCheckoutUrl(checkoutUrl);
    if (checkoutUrl) {
      // Do not render recovery controls during the initial redirect. They
      // become available only after the learner returns to LearnAfrica.
      setShowPendingRecovery(false);
      setError('');
      window.location.assign(checkoutUrl);
      return true;
    }
    setStep('form');
    setShowPendingRecovery(Boolean(reference));
    setError(reference
      ? 'Your payment reference is saved, but Paystack has not returned a Secure Checkout link. Do not start another payment. Verify the transaction or contact LearnAfrica support.'
      : 'Paystack did not return a Secure Checkout link. No payment page was opened. Please try again or contact LearnAfrica support.');
    return Boolean(reference);
  };


  // Resume a checkout whose Paystack initialization response was lost.
  // Reuse the original idempotency key and exact payload so this can only
  // recover the existing reservation, never create a second purchase.
  const resumePendingCheckout = async () => {
    if (fallbackCheckoutUrl) {
      window.location.assign(fallbackCheckoutUrl);
      return;
    }

    let savedRequest = null;
    try {
      savedRequest = JSON.parse(sessionStorage.getItem(`learnafrica:checkout:${courseId}`) || 'null');
    } catch (_) {}
    if (!savedRequest?.key || !savedRequest?.payload) {
      setError('We have kept your payment reference, but the original payment details are not available on this device. Please use Verify Payment or contact LearnAfrica support before trying another payment.');
      return;
    }

    setStep('processing');
    setError('');
    try {
      const token = sessionStorage.getItem('auth_token');
      const res = await fetch(`${API_BASE}/api/courses/${courseId}/purchase`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: token ? `Bearer ${token}` : '',
          'Idempotency-Key': savedRequest.key,
        },
        body: JSON.stringify(savedRequest.payload),
      });
      const data = await res.json();
      const returnedReference = data.transaction_id || data.reference || data.receipt_id || '';
      if (returnedReference && pendingPaymentRef && returnedReference !== pendingPaymentRef) {
        setStep('form');
        setShowPendingRecovery(true);
        setError('LearnAfrica returned a different payment reference. We have not opened it. Please verify your existing payment or contact support.');
        return;
      }
      if (data.code === 'payment_initializing' || data.code === 'payment_initialization_uncertain') {
        // A resumed idempotent request can also return a usable checkout URL.
        // Reopen that exact provider session instead of leaving the learner
        // on recovery controls while a valid hosted checkout is available.
        if (data.checkout_url || data.authorization_url) {
          openPaystackCheckout(data);
          return;
        }
        setStep('form');
        setShowPendingRecovery(true);
        setError('Your existing payment is still being prepared. Wait a moment, then select Continue Payment again or verify if you have already paid.');
        return;
      }
      if (!res.ok && data.code !== 'existing_payment_pending') {
        throw new Error(data.error || data.detail || 'We could not resume your existing payment yet.');
      }
      if (data.status === 'success' || data.enrolled === true ||
          data.status === 'failed' || data.status === 'refunded') {
        if (data.status === 'success' || data.enrolled === true) {
          try {
            sessionStorage.removeItem('pending_payment_ref');
            sessionStorage.removeItem('pending_payment_course');
            sessionStorage.removeItem('pending_payment_access_code');
            sessionStorage.removeItem('pending_payment_checkout_url');
            sessionStorage.removeItem(`learnafrica:checkout:${courseId}`);
          } catch (_) {}
          setPendingPaymentRef('');
          setShowPendingRecovery(false);
          await Promise.allSettled([refreshCourses?.(), refreshProfile?.()]);
          setReceipt(data);
          setStep('success');
        } else {
          setStep('form');
          setShowPendingRecovery(true);
          setError('This transaction has reached a final or unresolved state. Use Verify Payment to check the existing transaction; no new payment has been created.');
        }
        return;
      }
      if (data.provider === 'paystack' || data.status === 'pending' || data.code === 'existing_payment_pending') {
        setStep('form');
        if (openPaystackCheckout(data)) return;
        setShowPendingRecovery(Boolean(pendingPaymentRef));
        setError('Your payment is still saved, but Paystack has not returned a Secure Checkout link yet. Please verify again shortly.');
        return;
      }
      setStep('form');
      setShowPendingRecovery(true);
      setError('The saved checkout could not be reopened automatically. Select Verify Payment to check the existing transaction; no new payment was created.');
    } catch (resumeError) {
      setStep('form');
      setShowPendingRecovery(true);
      setError(resumeError.message || 'We could not resume your existing payment. Your payment reference is still saved.');
    }
  };

  useEffect(() => {
    let ok = true;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/courses/${courseId}`);
        const data = await res.json();
        if (!ok) return;
        if (!res.ok) setLoadErr(data.error || 'Course not found.');
        else if (data.course?.is_free) navigate(`/courses/${courseId}`, { replace: true });
        else setCourse(data.course);
      } catch { if (ok) setLoadErr('Unable to load course.'); }
      if (ok) setLoading(false);
    })();
    return () => { ok = false; };
  }, [courseId, navigate]);

  // ── Restore and verify an unfinished Paystack transaction ───────────────
  // Keep the same reference/access code across reloads. All verification paths
  // share verifyPendingPayment so focus events and the manual button cannot
  // race the initial return-from-checkout verification.
  useEffect(() => {
    let pendingRef = '';
    let pendingCourse = '';
    let savedAccessCode = '';
    let savedCheckoutUrl = '';
    const returnParams = new URLSearchParams(window.location.search);
    const returnReference = returnParams.get('reference') || returnParams.get('trxref') || '';
    const wasCancelled = returnParams.get('cancelled') === '1';
    try {
      pendingRef = sessionStorage.getItem('pending_payment_ref') || '';
      pendingCourse = sessionStorage.getItem('pending_payment_course') || '';
      savedAccessCode = sessionStorage.getItem('pending_payment_access_code') || '';
      savedCheckoutUrl = sessionStorage.getItem('pending_payment_checkout_url') || '';
      // Paystack's explicit cancel return includes the same transaction
      // reference, allowing recovery even if browser storage was unavailable.
      if (!pendingRef && wasCancelled && returnReference) {
        pendingRef = returnReference;
        pendingCourse = courseId;
        sessionStorage.setItem('pending_payment_ref', pendingRef);
        sessionStorage.setItem('pending_payment_course', courseId);
      }
    } catch (_) {}
    if (!pendingRef || pendingCourse !== courseId) return;
    setPendingPaymentRef(pendingRef);
    setPendingAccessCode(savedAccessCode);
    setFallbackCheckoutUrl(savedCheckoutUrl);
    setShowPendingRecovery(true);
    if (wasCancelled) {
      setStep('form');
      setError('You cancelled checkout. Your existing transaction is saved below; continue the same Secure Checkout or verify its status. Do not start another payment.');
    }
    // Restoring a pending checkout must never trigger a provider verification.
    // The learner chooses Verify Payment explicitly after returning.
  }, [courseId]);

  // Restore recovery controls when the learner returns from hosted Secure Checkout.
  useEffect(() => {
    const handlePageShow = (event) => {
      // event.persisted = true when page was restored from bfcache (they hit
      // back/close from Paystack). This is the reliable signal.
      if (event.persisted) {
        setStep('form');
        if (pendingPaymentRef) {
          setShowPendingRecovery(true);
        }
        setError(pendingPaymentRef ? 'You returned from Secure Checkout. Your existing payment is saved; you can verify it or continue the same checkout below.' : 'You returned from the payment page. Check your payment status before trying again.');
      }
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, [pendingPaymentRef]);

  const validate = () => {
    const e = {};
    if (!details.name.trim()) e.name = 'Please enter your full name';
    if (!details.phone.trim()) {
      e.phone = 'Please enter your phone number';
    } else if (!isValidIntlPhone(details.phone)) {
      e.phone = 'Enter a valid phone number, e.g. 0244123456';
    }
    setErrs(e);
    return Object.keys(e).length === 0;
  };

  const handlePay = async (evt) => {
    evt.preventDefault();
    if (pendingPaymentRef) {
      setError('A payment is already pending. Resume it or verify its status below before starting another payment.');
      return;
    }
    if (!validate()) return;
    setStep('processing');
    setError('');
    setVerificationFeedback(null);

    const payment_details = {
      name:  details.name.trim(),
      phone: normalizeGhPhone(details.phone),
      city:  details.city.trim(),
    };

    try {
      const token = sessionStorage.getItem('auth_token');
      const checkoutPayload = {
        // Keep Paystack's hosted checkout unrestricted. This separate field
        // records the learner's LearnAfrica receipt preference only.
        payment_method: 'any',
        learner_payment_method: learnerPaymentMethod,
        payment_details,
        ...(appliedCoupon ? { coupon_code: appliedCoupon.code } : {}),
      };
      // Reuse the same idempotency key when a response is lost or the learner
      // retries after a network error. A changed payment payload gets a new
      // key, but the backend still blocks a second pending checkout for course.
      const checkoutFingerprint = JSON.stringify({
        courseId,
        payment_method: checkoutPayload.payment_method,
        learner_payment_method: checkoutPayload.learner_payment_method,
        payment_details: checkoutPayload.payment_details,
        coupon_code: checkoutPayload.coupon_code || '',
      });
      const checkoutStorageKey = `learnafrica:checkout:${courseId}`;
      let checkoutRequestKey = '';
      try {
        const saved = JSON.parse(sessionStorage.getItem(checkoutStorageKey) || 'null');
        if (saved?.fingerprint === checkoutFingerprint && saved?.key) {
          checkoutRequestKey = saved.key;
          sessionStorage.setItem(checkoutStorageKey, JSON.stringify({
            ...saved,
            payload: checkoutPayload,
          }));
        } else {
          checkoutRequestKey = window.crypto?.randomUUID?.() ||
            `checkout-${Date.now()}-${Math.random().toString(36).slice(2)}`;
          sessionStorage.setItem(checkoutStorageKey, JSON.stringify({
            fingerprint: checkoutFingerprint,
            key: checkoutRequestKey,
            payload: checkoutPayload,
          }));
        }
      } catch (_) {
        checkoutRequestKey = window.crypto?.randomUUID?.() ||
          `checkout-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      }

      const res = await fetch(`${API_BASE}/api/courses/${courseId}/purchase`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'Idempotency-Key': checkoutRequestKey,
        },
        body: JSON.stringify(checkoutPayload),
      });
      const data = await res.json();
      // A reserved transaction may exist even when Paystack's initialization
      // response was interrupted. Preserve its reference and show recovery
      // controls instead of leaving the learner with a dead-end error.
      if (['payment_initializing', 'payment_initialization_uncertain'].includes(data.code)) {
        const reference = data.transaction_id || data.reference || data.receipt_id || '';
        if (reference) {
          try {
            sessionStorage.setItem('pending_payment_ref', reference);
            sessionStorage.setItem('pending_payment_course', courseId);
            sessionStorage.setItem('pending_payment_access_code', data.access_code || '');
            sessionStorage.setItem('pending_payment_checkout_url', data.checkout_url || '');
          } catch (_) {}
          setPendingPaymentRef(reference);
          setPendingAccessCode(data.access_code || '');
          setFallbackCheckoutUrl(data.checkout_url || '');
          if (data.checkout_url || data.authorization_url) {
            openPaystackCheckout(data);
            return;
          }
          setShowPendingRecovery(true);
          setStep('form');
          setError('We have saved your payment request, but Paystack has not confirmed that the payment page is ready. Continue the same checkout or select Verify Payment if you have already paid. Do not pay again.');
          return;
        }
      }

      if (!res.ok) {
        // If another checkout is already pending, resume that exact provider
        // session rather than creating a second transaction.
        if (data.code === 'existing_payment_pending') {
          if (openPaystackCheckout(data, { showRecovery: true })) return;
        }
        throw new Error(data.detail || data.error || 'Payment could not be started. Please try again.');
      }

      if (data.status === 'failed' || data.status === 'refunded') {
        const terminalReference = data.transaction_id || data.reference || data.receipt_id || '';
        if (terminalReference) {
          try {
            sessionStorage.setItem('pending_payment_ref', terminalReference);
            sessionStorage.setItem('pending_payment_course', courseId);
            sessionStorage.setItem('pending_payment_access_code', '');
            sessionStorage.setItem('pending_payment_checkout_url', '');
          } catch (_) {}
          setPendingPaymentRef(terminalReference);
          setPendingAccessCode('');
          setFallbackCheckoutUrl('');
          setShowPendingRecovery(true);
          setError(data.status === 'refunded'
            ? 'This transaction is marked as refunded. Select Verify Payment for the latest confirmed status or contact support.'
            : 'This transaction is marked unsuccessful. Select Verify Payment to confirm its final status before starting another payment.');
          return;
        }
        throw new Error('This payment has reached a terminal status. Please verify the receipt before starting another payment.');
      }

      if (data.status === 'success' || data.enrolled === true) {
        try {
          sessionStorage.removeItem('pending_payment_ref');
          sessionStorage.removeItem('pending_payment_course');
          sessionStorage.removeItem('pending_payment_access_code');
          sessionStorage.removeItem('pending_payment_checkout_url');
          sessionStorage.removeItem(`learnafrica:checkout:${courseId}`);
        } catch (_) {}
        await Promise.allSettled([refreshCourses?.(), refreshProfile?.()]);
        setReceipt(data);
        setStep('success');
        return;
      }

      // New course purchases always use Paystack hosted Secure Checkout.
      if (data.provider === 'paystack' || data.status === 'pending') {
        if (openPaystackCheckout(data)) return;
        throw new Error(
          'Could not open Paystack Secure Checkout. Please contact support with this reference: ' +
          (data.receipt_id || data.transaction_id || 'unknown')
        );
      }

      // Mock path — instant success
      try { sessionStorage.removeItem(`learnafrica:checkout:${courseId}`); } catch (_) {}
      await Promise.allSettled([refreshCourses?.(), refreshProfile?.()]);
      setReceipt(data);
      setStep('success');
    } catch (e) {
      setError(e.message || 'Payment could not be completed. Try again.');
      setStep('form');
    }
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }
  if (loadErr || !course) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="p-6 max-w-md w-full text-center">
          <AlertCircle className="h-10 w-10 mx-auto text-destructive mb-3" />
          <h2 className="text-lg font-bold">Could not load course</h2>
          <p className="text-sm text-muted-foreground mt-1">{loadErr || 'Please try again.'}</p>
          <Button onClick={handleBack} className="mt-5">Go back</Button>
        </Card>
      </div>
    );
  }

  if (step === 'success') {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background via-background to-primary/5">
        <Card className="p-8 max-w-md w-full text-center">
          <div className="w-16 h-16 rounded-full bg-success/20 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="h-8 w-8 text-success" />
          </div>
          <h2 className="text-2xl font-bold">Payment Successful</h2>
          <p className="text-sm text-muted-foreground mt-1.5">You are now enrolled in <strong>{course.title}</strong>.</p>
          <div className="mt-6 p-4 rounded-lg bg-muted/40 text-left text-sm space-y-1.5">
            <div className="flex justify-between"><span className="text-muted-foreground">Amount</span><span className="font-bold">{formatPrice(receipt?.amount)}</span></div>
            <div className="flex justify-between gap-3"><span className="text-muted-foreground">LearnAfrica selection</span><span>{formatPaymentMethod(receipt?.learner_payment_method || learnerPaymentMethod)}</span></div>
            {receipt?.provider_payment_method && <div className="flex justify-between gap-3"><span className="text-muted-foreground">Paid through</span><span>{formatPaymentMethod(receipt.provider_payment_method)}</span></div>}
            <div className="flex justify-between"><span className="text-muted-foreground">Receipt ID</span><span className="font-mono text-xs">{receipt?.receipt_id}</span></div>
          </div>
          <div className="mt-6 flex flex-col sm:flex-row gap-2">
            <Button onClick={() => navigate(`/courses/${courseId}`)} className="flex-1"><BookOpen className="mr-2 h-4 w-4" aria-hidden="true" />Start learning</Button>
            <Button variant="outline" onClick={() => navigate('/receipts')} className="flex-1"><FileText className="mr-2 h-4 w-4" aria-hidden="true" />View receipt</Button>
          </div>
        </Card>
      </div>
    );
  }


  const totalAmount = appliedCoupon ? appliedCoupon.final_amount : course.price;
  const paymentPending = Boolean(pendingPaymentRef);
  const showRecovery = paymentPending && showPendingRecovery;

  return (
    <div className="min-h-screen bg-muted/30 text-foreground">
      <main className="mx-auto flex min-h-screen max-w-4xl flex-col items-center justify-start gap-3 px-3 py-5 sm:gap-4 sm:px-6 sm:py-10">
        <div className="flex w-full items-center justify-between">
          <button
            type="button"
            onClick={handleBack}
            aria-label="Go back to the course"
            className="group inline-flex min-h-10 items-center gap-2 py-1 text-sm font-semibold text-foreground transition hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            <span className="flex items-center justify-center text-foreground transition group-hover:text-primary">
              <ArrowLeft className="h-6 w-6" strokeWidth={2.5} />
            </span>
            <span>Back</span>
          </button>
          <ThemeToggle compact iconOnly />
        </div>
        <div className="w-full overflow-hidden rounded-xl border border-border bg-card shadow-[0_14px_40px_rgba(0,0,0,0.08)]">
          <header className="flex items-center gap-3 border-b border-border px-4 py-4 sm:px-6">
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">LearnAfrica</p>
              <h1 className="truncate text-sm font-semibold text-foreground sm:text-[15px]">{course.title}</h1>
              <p className="truncate text-xs text-muted-foreground">{details.name || user?.name || ''}</p>
            </div>
            <div className="shrink-0 text-right">
              <p className="max-w-[165px] truncate text-xs text-muted-foreground sm:max-w-[220px]">{user?.email}</p>
              <p className="mt-0.5 text-sm font-semibold tabular-nums text-foreground">Pay <span className="font-bold text-primary">{formatPrice(totalAmount)}</span></p>
            </div>
          </header>

          <div className="grid grid-cols-1 md:grid-cols-12">
            <aside className="order-2 border-t border-border bg-muted/20 p-4 sm:p-6 md:order-1 md:col-span-5 md:border-r md:border-t-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Order summary</p>
              <div className="mt-3 flex items-start gap-3">
                <img src={courseThumbnail(course)} alt={course.title} className="h-14 w-20 shrink-0 rounded-md border border-border object-cover" onError={(event) => { event.currentTarget.style.display = 'none'; }} />
                <div className="min-w-0">
                  <p className="text-xs font-semibold leading-snug text-foreground">{course.title}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">Instructor: {course.instructor_name}</p>
                </div>
              </div>
              <dl className="mt-4 space-y-2 border-t border-border pt-3.5 text-xs">
                <div className="flex items-center justify-between"><dt className="text-muted-foreground">Course price</dt><dd className="font-medium tabular-nums text-foreground">{formatPrice(course.price)}</dd></div>
                <div className="flex items-center justify-between"><dt className="text-muted-foreground">Platform fee</dt><dd className="font-medium text-foreground">Included</dd></div>
                {appliedCoupon && <div className="flex items-center justify-between text-primary"><dt>Coupon discount ({appliedCoupon.code})</dt><dd className="font-semibold tabular-nums">−{formatPrice(appliedCoupon.discount_amount)}</dd></div>}
                <div className="flex items-center justify-between border-t border-border pt-2.5 text-sm font-bold"><dt className="text-foreground">Total</dt><dd className="tabular-nums text-foreground">{formatPrice(totalAmount)}</dd></div>
              </dl>
              <ul className="mt-5 space-y-2 border-t border-border pt-3.5 text-[11px] text-muted-foreground">
                <li className="flex items-center gap-2"><Calendar className="h-4 w-4 shrink-0 text-primary" />Lifetime course access</li>
                <li className="flex items-center gap-2"><Award className="h-4 w-4 shrink-0 text-primary" />Certificate of completion</li>
                <li className="flex items-center gap-2"><Clock className="h-4 w-4 shrink-0 text-primary" />Learn at your own pace</li>
              </ul>
            </aside>

            <section className="order-1 p-4 sm:p-6 md:order-2 md:col-span-7">
              <form onSubmit={handlePay} noValidate className="space-y-4">
                <p className="text-sm leading-relaxed text-muted-foreground">Enter your details for your receipt. On the next page, choose your preferred payment method: card, mobile money or bank transfer. Payments are processed securely by Paystack.</p>
                <div className="space-y-3">
                  <div>
                    <div className={cn('rounded-md border bg-background px-3 py-2 transition focus-within:border-primary focus-within:ring-1 focus-within:ring-primary', errs.name ? 'border-destructive' : 'border-input')}>
                      <label htmlFor="payment-full-name" className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Full name <span className="text-destructive">*</span></label>
                      <input id="payment-full-name" type="text" autoComplete="name" placeholder="Enter your full name" value={details.name} required aria-invalid={!!errs.name}
                        onChange={(event) => {
                          const value = event.target.value;
                          setDetails((prev) => ({ ...prev, name: value }));
                          if (value.trim()) setErrs((prev) => { const next = { ...prev }; delete next.name; return next; });
                        }}
                        className="mt-0.5 h-6 w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                      />
                    </div>
                    {errs.name && <p className="mt-1 text-[11px] font-medium text-destructive">{errs.name}</p>}
                  </div>

                  <div>
                    <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Phone number <span className="text-destructive">*</span></label>
                    <PhoneField id="pay-phone" name="phone" value={details.phone} required
                      onChange={(value) => {
                        setDetails((prev) => ({ ...prev, phone: value.target.value }));
                        if (value.target.value.trim() && isValidIntlPhone(value.target.value)) setErrs((prev) => { const next = { ...prev }; delete next.phone; return next; });
                      }}
                      error={errs.phone} className="mt-0" controlHeightClass="h-10" joined showPhoneIcon={false}
                      selectClassName="border-input bg-background text-xs"
                      inputClassName="border-input bg-background text-sm"
                    />
                  </div>

                  <div className="rounded-md border border-input bg-background px-3 py-2 transition focus-within:border-primary focus-within:ring-1 focus-within:ring-primary">
                    <label htmlFor="payment-city" className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">City / town <span className="font-normal normal-case text-muted-foreground">(optional)</span></label>
                    <input id="payment-city" type="text" autoComplete="address-level2" placeholder="e.g. Accra, Kumasi, Mampong" value={details.city}
                      onChange={(event) => setDetails((prev) => ({ ...prev, city: event.target.value }))}
                      className="mt-0.5 h-6 w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                    />
                  </div>
                </div>

                <fieldset className="space-y-2">
                  <legend className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Payment method preference</legend>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {[
                      {
                        value: 'any', label: 'Any method', detail: 'Choose securely at checkout',
                        branding: <span className="rounded-md bg-muted px-2 py-1 text-[9px] font-bold tracking-wider text-muted-foreground">ALL METHODS</span>,
                      },
                      {
                        value: 'mobile_money', label: 'Mobile Money', detail: 'Pay with your mobile wallet',
                        branding: <span className="flex flex-wrap items-center gap-1.5" aria-label="MTN, Telecel and AT">
                          <span className="rounded-full bg-[#FFCC00] px-2 py-1 text-[10px] font-extrabold text-[#242424]">MTN</span>
                          <span className="rounded-full bg-[#E31B36] px-2 py-1 text-[10px] font-extrabold text-white">telecel</span>
                          <span className="rounded-full bg-[#07529A] px-2 py-1 text-[10px] font-extrabold text-white">AT</span>
                        </span>,
                      },
                      {
                        value: 'card', label: 'Card', detail: 'Debit or credit card',
                        branding: <span className="flex items-center gap-3" aria-label="Visa and Mastercard">
                          <span className="text-base font-black italic tracking-tight text-[#183A72] dark:text-[#9BB8FF]">VISA</span>
                          <span className="inline-flex items-center -space-x-2">
                            <span className="h-4 w-4 rounded-full bg-[#EB001B]" />
                            <span className="h-4 w-4 rounded-full bg-[#F79E1B]/95" />
                          </span>
                        </span>,
                      },
                      {
                        value: 'bank_transfer', label: 'Bank transfer', detail: 'Instant where supported by Paystack',
                        branding: <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground"><ArrowRightCircle className="h-4 w-4" />Instant transfer</span>,
                      },
                    ].map(({ value, label, detail, branding }) => {
                      const selected = learnerPaymentMethod === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => {
                            setLearnerPaymentMethod(value);
                            try { sessionStorage.setItem(`learnafrica:payment-method:${courseId}`, value); } catch (_) {}
                          }}
                          className={cn(
                            'flex min-h-[88px] items-center justify-between gap-3 rounded-lg border px-3.5 py-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
                            selected
                              ? 'border-primary bg-primary/5 ring-1 ring-primary'
                              : 'border-border bg-background hover:border-primary/50 hover:bg-muted/30'
                          )}
                        >
                          <span className="min-w-0 space-y-1.5">
                            <span className="block text-sm font-semibold text-foreground">{label}</span>
                            <span className="block text-[11px] leading-tight text-muted-foreground">{detail}</span>
                            <span className="flex min-h-6 items-center">{branding}</span>
                          </span>
                          <span className={cn('grid h-5 w-5 shrink-0 place-items-center rounded-full border-2',
                            selected ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/40')}>
                            {selected && <span className="h-2 w-2 rounded-full bg-current" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] leading-relaxed text-muted-foreground">This is your preferred method for checkout. Paystack securely confirms the actual payment method used.</p>
                </fieldset>

                <div className="rounded-md border border-border bg-muted/30 px-3.5 py-2.5">
                  {!appliedCoupon && !showCouponInput && (
                    <button type="button" onClick={() => setShowCouponInput(true)} aria-expanded={showCouponInput} className="flex w-full items-center justify-between text-left text-xs font-medium text-foreground transition hover:text-primary">
                      <span className="flex min-w-0 items-start gap-2"><Ticket className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span><span className="block">Have a coupon code?</span><span className="mt-0.5 block text-[10px] font-normal leading-relaxed text-muted-foreground">Add your code to receive a discount if you have one.</span></span></span><span className="shrink-0 font-semibold text-primary">+ Add</span>
                    </button>
                  )}
                  {!appliedCoupon && showCouponInput && (
                    <div className="mt-0.5 flex flex-wrap gap-2">
                      <input type="text" value={couponInput} onChange={(event) => setCouponInput(event.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))} placeholder="Enter coupon code" aria-label="Coupon code" maxLength={40}
                        onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); applyCoupon(); } }}
                        className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-xs uppercase text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                      />
                      <Button type="button" onClick={applyCoupon} disabled={couponLoading || !couponInput.trim()} className="h-9 min-w-[72px] rounded-md px-3.5 text-xs">{couponLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <><TicketCheck className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />Apply</>}</Button>
                      <Button type="button" variant="outline" onClick={() => { setShowCouponInput(false); setCouponError(''); }} disabled={couponLoading} className="h-9 rounded-md px-3 text-xs"><X className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />Cancel</Button>
                    </div>
                  )}
                  {appliedCoupon && (
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 font-semibold text-primary"><CheckCircle2 className="h-3.5 w-3.5" />{appliedCoupon.code} applied · −{formatPrice(appliedCoupon.discount_amount)}</span>
                      <button type="button" onClick={removeCoupon} className="font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground">Remove</button>
                    </div>
                  )}
                  {couponError && <p role="alert" className="mt-1.5 text-[11px] font-medium text-destructive">{couponError}</p>}
                </div>

                {error && <div role="status" className="rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-foreground">{error}</div>}
                {verificationFeedback && !showRecovery && <PaymentVerificationFeedback feedback={verificationFeedback} onDismiss={() => setVerificationFeedback(null)} />}

                <Button type="submit" disabled={step === 'processing' || paymentPending} aria-disabled={step === 'processing' || paymentPending}
                  className={cn('inline-flex h-auto min-h-[52px] w-full items-center justify-center gap-2 rounded-md px-5 py-4 text-base font-semibold text-white shadow-sm transition focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-65', 'bg-primary hover:bg-primary/90')}>
                  {step === 'processing' ? <><Loader2 className="h-4 w-4 animate-spin" />Opening secure payment…</> : paymentPending ? (showRecovery ? 'Pending payment active' : 'Payment in progress') : <><LockKeyhole className="h-4 w-4" aria-hidden="true" />Pay {formatPrice(totalAmount)}</>}
                </Button>

                {showRecovery && (
                  <div role="region" aria-label="Payment recovery options" className="rounded-lg border border-red-300/70 bg-card px-3 py-3 text-foreground shadow-sm dark:border-red-800/80">
                    <div className="flex flex-col items-center text-center">
                      <div className="flex items-center justify-center gap-2">
                        <Wallet className="h-4 w-4 text-primary" aria-hidden="true" />
                        <p className="text-sm font-semibold">Continue Payment</p>
                      </div>
                      <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">Your existing payment is saved. Continue the same checkout, or verify its status if you have already paid. Do not start another payment.</p>
                    </div>

                    <div className="mt-3 flex flex-col items-center gap-2.5">
                      <button type="button" onClick={resumePendingCheckout} disabled={step === 'processing'} className="inline-flex min-h-10 w-full max-w-[210px] items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50">
                        {step === 'processing' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ArrowRightCircle className="h-4 w-4" aria-hidden="true" />}
                        {step === 'processing' ? 'Reopening Payment…' : 'Continue Payment'}
                      </button>

                    </div>

                    <div className="my-3 border-t border-border" />

                    <div className="flex flex-col items-center text-center">
                      <div className="flex items-center justify-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-red-600 dark:text-red-400" aria-hidden="true" />
                        <p className="text-sm font-semibold">Already made payment?</p>
                      </div>
                      <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">If you have already completed payment, verify it here. This checks your existing transaction; it does not start another payment.</p>
                      <button
                        type="button"
                        onClick={() => verifyPendingPayment(pendingPaymentRef, { manual: true })}
                        disabled={verifyingPayment || !pendingPaymentRef}
                        className="mt-2 inline-flex min-h-10 w-full max-w-[210px] items-center justify-center gap-2 rounded-md border border-red-400/80 bg-transparent px-4 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:text-red-300 dark:hover:bg-red-950/30"
                      >
                        {verifyingPayment ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ShieldCheck className="h-4 w-4" aria-hidden="true" />}
                        {verifyingPayment ? 'Checking payment...' : 'Verify Payment'}
                      </button>
                      {verificationFeedback && <PaymentVerificationFeedback feedback={verificationFeedback} onDismiss={() => { try { localStorage.setItem(`learnafrica:payment-verification-dismissed:${pendingPaymentRef}`, '1'); } catch (_) {} setVerificationFeedback(null); }} />}
                    </div>
                  </div>
                )}


              </form>
            </section>
          </div>
        </div>
      </main>
    </div>
  );

}
