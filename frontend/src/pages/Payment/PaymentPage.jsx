import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Lock, CheckCircle2, ChevronLeft, Loader2, ShieldCheck,
  AlertCircle, Smartphone, Info, Ticket, CreditCard,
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

// ── Provider definitions ────────────────────────────────────────────────────
// These are a *preference*. Paystack's hosted checkout shows the matching
// channel(s), and the student can still switch method on that page.
const PROVIDERS = [
  { id: 'any', name: 'All payment methods', hint: 'Choose your preferred method securely in Paystack.' },
  { id: 'card', name: 'Card', hint: 'Visa and Mastercard.' },
  { id: 'mobile_money', name: 'Mobile Money', hint: 'MTN MoMo, Telecel Cash and AT Money.' },
  { id: 'bank_transfer', name: 'Bank Transfer', hint: 'Pay through your bank.' },
];

function ProviderLogos({ method }) {
  if (method === 'any') {
    return <img className="la-paystack-logo-any" src="/payment-logos/paystack.svg" alt="Paystack" />;
  }
  if (method === 'card') {
    return (
      <span className="la-paystack-logo-row">
        <img src="/payment-logos/visa.svg" alt="Visa" />
        <img src="/payment-logos/mastercard.svg" alt="Mastercard" />
      </span>
    );
  }
  if (method === 'mobile_money') {
    return (
      <span className="la-paystack-logo-row la-paystack-logo-row-mobile">
        <img src="/payment-logos/mtn-momo.svg" alt="MTN Mobile Money" />
        <img src="/payment-logos/telecel-cash.svg" alt="Telecel Cash" />
        <img src="/payment-logos/at-money.svg" alt="AT Money" />
      </span>
    );
  }
  return <img className="la-paystack-logo-bank" src="/payment-logos/bank-transfer.svg" alt="Bank transfer" />;
}

const PAYSTACK_CHECKOUT_STYLES = `
  .la-paystack-checkout { min-height:100vh; background:#f4f7fa !important; color:#011b33 !important; }
  .la-paystack-checkout .la-paystack-shell { max-width:1120px; margin:0 auto; }
  .la-paystack-topbar { display:flex; align-items:center; justify-content:space-between; gap:14px; margin:0 0 24px; padding:15px 0; border-bottom:1px solid #e2eaf0; }
  .la-paystack-topbar-brand { display:flex; align-items:center; gap:12px; min-width:0; }
  .la-paystack-topbar-brand img { display:block; width:142px; height:auto; }
  .la-paystack-topbar-brand span { padding-left:12px; border-left:1px solid #dce5ec; color:#52677b; font-size:12px; font-weight:600; }
  .la-paystack-secure { display:flex; align-items:center; gap:7px; color:#607487; font-size:11px; font-weight:600; white-space:nowrap; }
  .la-paystack-checkout .la-paystack-panel { background:#fff !important; color:#011b33 !important; border:1px solid #e3eaf0 !important; border-radius:11px !important; box-shadow:0 8px 28px rgba(1,27,51,.055) !important; }
  .la-paystack-checkout .la-paystack-panel h1 { color:#011b33 !important; font-size:20px !important; letter-spacing:-.025em; }
  .la-paystack-checkout .la-paystack-panel p { line-height:1.55; }
  .la-paystack-checkout label { color:#40576c !important; letter-spacing:.045em; }
  .la-paystack-checkout input:not([type=checkbox]) { min-height:44px; border:1px solid #d5e0e8 !important; border-radius:7px !important; background:#fff !important; color:#011b33 !important; box-shadow:none !important; }
  .la-paystack-checkout input:not([type=checkbox]):focus { border-color:#00a9e8 !important; outline:0; box-shadow:0 0 0 3px rgba(0,169,232,.12) !important; }
  .la-paystack-checkout input::placeholder { color:#9aaab7 !important; }
  .la-paystack-checkout .la-paystack-methods { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; margin-top:9px; }
  .la-paystack-checkout .la-paystack-method { display:flex; align-items:center; gap:11px; width:100%; min-height:74px; padding:11px 12px; border:1px solid #dce5ec; border-radius:8px; background:#fff; color:#17344c; text-align:left; transition:border-color .16s ease,background .16s ease,box-shadow .16s ease; }
  .la-paystack-checkout .la-paystack-method:hover { border-color:#7ccde9; background:#f8fcfe; }
  .la-paystack-checkout .la-paystack-method[aria-pressed="true"] { border:1.5px solid #00a9e8; background:#f0faff; box-shadow:0 0 0 2px rgba(0,169,232,.08); }
  .la-paystack-method-copy { display:flex; flex:1; min-width:0; flex-direction:column; gap:3px; }
  .la-paystack-method-copy strong { color:#092b45; font-size:12px; font-weight:700; }
  .la-paystack-method-copy small { color:#718395; font-size:10px; line-height:1.35; }
  .la-paystack-radio { display:grid; place-items:center; width:16px; height:16px; flex:none; border:1.5px solid #aebdca; border-radius:50%; }
  .la-paystack-method[aria-pressed="true"] .la-paystack-radio { border:5px solid #00a9e8; }
  .la-paystack-logo-any { display:block; width:78px; height:34px; object-fit:contain; flex:none; }
  .la-paystack-logo-bank { display:block; width:48px; height:34px; object-fit:contain; flex:none; }
  .la-paystack-logo-row { display:flex; align-items:center; gap:4px; flex:none; }
  .la-paystack-logo-row img { display:block; width:43px; height:29px; object-fit:contain; border:1px solid #edf1f4; border-radius:4px; }
  .la-paystack-logo-row-mobile { flex-wrap:wrap; max-width:104px; gap:3px; }
  .la-paystack-logo-row-mobile img { width:47px; height:24px; }
  .la-paystack-checkout .la-paystack-coupon { padding:13px 14px !important; border:1px solid #e1e9ef !important; border-radius:8px !important; background:#f8fafc !important; }
  .la-paystack-checkout .la-paystack-coupon input { min-width:0; height:40px; font-size:12px; letter-spacing:.04em; }
  .la-paystack-checkout .la-paystack-coupon button { white-space:nowrap; }
  .la-paystack-checkout .la-paystack-coupon > button:first-child { color:#008fc8 !important; }
  .la-paystack-checkout .la-paystack-coupon .la-paystack-coupon-apply { background:#00a9e8 !important; color:#fff !important; border:0 !important; border-radius:6px !important; font-weight:700 !important; }
  .la-paystack-checkout .la-paystack-coupon .la-paystack-coupon-apply:hover:not(:disabled) { background:#008fc8 !important; }
  .la-paystack-checkout .la-paystack-coupon .la-paystack-coupon-apply:disabled { opacity:.55; }
  .la-paystack-checkout .la-paystack-recovery { padding:11px 13px !important; border:1px solid #efc7c9 !important; border-radius:8px !important; background:#fff8f8 !important; }
  .la-paystack-recovery-title { color:#8e2e35; font-size:12px; font-weight:750; }
  .la-paystack-recovery-copy { color:#775b60; font-size:11px; line-height:1.45; }
  .la-paystack-recovery-actions { display:flex; flex-wrap:wrap; gap:7px; margin-top:9px; }
  .la-paystack-recovery-actions button { min-height:34px; font-size:11px; }
  .la-paystack-checkout .la-paystack-cta { min-height:48px !important; border:0 !important; border-radius:7px !important; background:#00a9e8 !important; color:#fff !important; box-shadow:none !important; font-weight:750 !important; }
  .la-paystack-checkout .la-paystack-cta:hover:not(:disabled) { background:#008fc8 !important; }
  .la-paystack-checkout .la-paystack-cta:disabled { opacity:.58; }
  .la-paystack-checkout .la-paystack-summary { position:sticky; top:22px; }
  .la-paystack-checkout .la-paystack-summary > p:first-child { color:#536b7f !important; }
  .la-paystack-checkout .la-paystack-summary .la-paystack-total { color:#011b33; }
  .la-paystack-checkout .la-paystack-summary .la-paystack-includes { background:#f2f9fc !important; color:#4c667a; }
  .la-paystack-checkout .la-paystack-summary .la-paystack-includes p { color:#087cae !important; }
  .la-paystack-checkout .la-paystack-back { color:#526b7f !important; }
  .la-paystack-checkout .la-paystack-back:hover { color:#008fc8 !important; }
  .la-paystack-checkout .la-paystack-payment-note { color:#748698 !important; font-size:10px !important; }
  @media (max-width:700px) {
    .la-paystack-topbar { margin-bottom:17px; padding:10px 0 13px; }
    .la-paystack-topbar-brand img { width:120px; }
    .la-paystack-secure { font-size:10px; }
    .la-paystack-checkout .la-paystack-methods { grid-template-columns:1fr; gap:8px; }
    .la-paystack-checkout .la-paystack-method { min-height:64px; }
    .la-paystack-checkout .la-paystack-summary { position:static; }
  }
  @media (max-width:380px) {
    .la-paystack-topbar-brand span { display:none; }
    .la-paystack-logo-row-mobile { max-width:96px; }
    .la-paystack-logo-row-mobile img { width:43px; }
  }
`;

// ────────────────────────────────────────────────────────────────────────────
export default function PaymentPage() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const { user, refreshCourses, refreshProfile } = useAuth();

  const [course,  setCourse]  = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState('');
  const [step,    setStep]    = useState('form'); // form | processing | success
  const [error,   setError]   = useState('');
  const [receipt, setReceipt] = useState(null);
  const [providerStatus, setProviderStatus] = useState(null); // {is_live, is_mock, provider}
  const [pendingPaymentRef, setPendingPaymentRef] = useState('');
  const [pendingAccessCode, setPendingAccessCode] = useState('');
  const [fallbackCheckoutUrl, setFallbackCheckoutUrl] = useState('');
  const [verifyingPayment, setVerifyingPayment] = useState(false);

  // Students tell us who they are here; payment details are collected securely
  // by Paystack's hosted or popup checkout. Raw card details never pass through
  // our servers (PCI scope stays with Paystack).
  const [details,  setDetails]  = useState({
    name:  user?.name  || '',
    phone: user?.phone || '',
    city:  '',
  });
  const [errs,     setErrs]     = useState({});

  // The first screen collects the student's contact details for the receipt and
  // order reference only. The payment method (card / mobile money / bank) and
  // the number are entered once, on Paystack's hosted page — so the student
  // never types the same number twice.
  const [provider, setProvider] = useState('any');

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
  };

  const verifyPendingPayment = useCallback(async (reference = pendingPaymentRef) => {
    if (!reference || verifyingPayment) return;
    setVerifyingPayment(true);
    try {
      const token = sessionStorage.getItem('auth_token');
      const res = await fetch(`${API_BASE}/api/payments/verify/${encodeURIComponent(reference)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        try {
          sessionStorage.removeItem('pending_payment_ref');
          sessionStorage.removeItem('pending_payment_course');
          sessionStorage.removeItem('pending_payment_access_code');
          sessionStorage.removeItem('pending_payment_checkout_url');
          sessionStorage.removeItem(`learnafrica:checkout:${courseId}`);
        } catch (_) {}
        setPendingPaymentRef('');
        setFallbackCheckoutUrl('');
        setReceipt(data);
        setStep('success');
        setError('');
        await Promise.allSettled([refreshCourses?.(), refreshProfile?.()]);
      } else if (res.ok && data.status === 'failed') {
        try {
          sessionStorage.removeItem('pending_payment_ref');
          sessionStorage.removeItem('pending_payment_course');
          sessionStorage.removeItem('pending_payment_access_code');
          sessionStorage.removeItem('pending_payment_checkout_url');
        } catch (_) {}
        setPendingPaymentRef('');
        setPendingAccessCode('');
        setFallbackCheckoutUrl('');
        setError('Paystack has not completed this payment. You can safely try again after checking your payment account.');
      } else {
        setError('Payment is still awaiting confirmation. Do not pay again; you can check its status again shortly.');
      }
    } catch (_) {
      setError('We could not verify the payment right now. Your payment reference is saved; please check again.');
    } finally {
      setVerifyingPayment(false);
    }
  }, [pendingPaymentRef, verifyingPayment, courseId, refreshCourses, refreshProfile]);

  const openPaystackCheckout = (data) => {
    const reference = data.transaction_id || data.receipt_id || '';
    setPendingAccessCode(data.access_code || '');
    setFallbackCheckoutUrl(data.checkout_url || '');
    if (reference) {
      try {
        sessionStorage.setItem('pending_payment_ref', reference);
        sessionStorage.setItem('pending_payment_course', courseId);
        sessionStorage.setItem('pending_payment_access_code', data.access_code || '');
        sessionStorage.setItem('pending_payment_checkout_url', data.checkout_url || '');
      } catch (_) {}
      setPendingPaymentRef(reference);
    }

    if (data.access_code && typeof window.PaystackPop === 'function') {
      try {
        new window.PaystackPop().resumeTransaction(data.access_code, {
          onSuccess: () => verifyPendingPayment(reference),
          onCancel: () => setError('You closed the Paystack checkout. Your payment remains pending; resume it or verify its status before trying again.'),
          onError: (checkoutError) => setError(checkoutError?.message || 'Paystack could not load this checkout. Your pending payment is saved; you can retry or use the secure checkout page instead.'),
        });
        setStep('form');
        setError('');
        return true;
      } catch (_) {
        // Fall back to the hosted checkout if the popup cannot be launched.
      }
    }

    if (data.checkout_url) {
      window.location.href = data.checkout_url;
      return true;
    }
    return false;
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
    // Fetch payment provider status so we can show/hide the demo banner correctly
    fetch(`${API_BASE}/api/payments/provider-status`)
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (ok && d) setProviderStatus(d); })
      .catch(() => {});
    return () => { ok = false; };
  }, [courseId, navigate]);

  // ── Check if we have a pending payment from a previous session (Paystack) ─
  // If the user was redirected to Paystack but came back without completing
  // (or the redirect back to /payment/return got lost), we'll have a saved
  // reference in sessionStorage. Auto-verify it on mount.
  useEffect(() => {
    let pendingRef, pendingCourse, savedAccessCode, savedCheckoutUrl;
    try {
      pendingRef = sessionStorage.getItem('pending_payment_ref');
      pendingCourse = sessionStorage.getItem('pending_payment_course');
      savedAccessCode = sessionStorage.getItem('pending_payment_access_code');
      savedCheckoutUrl = sessionStorage.getItem('pending_payment_checkout_url');
    } catch (_) {}
    if (!pendingRef || pendingCourse !== courseId) return;
    setPendingPaymentRef(pendingRef);
    setPendingAccessCode(savedAccessCode || '');
    setFallbackCheckoutUrl(savedCheckoutUrl || '');
    // Keep the reference until the server confirms a terminal state. A lost
    // response or a still-pending Paystack transaction must remain recoverable.
    // Ask backend to verify
    (async () => {
      try {
        const token = sessionStorage.getItem('auth_token');
        const res = await fetch(`${API_BASE}/api/payments/verify/${encodeURIComponent(pendingRef)}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const data = await res.json();
        if (res.ok && data.status === 'success') {
          try {
            sessionStorage.removeItem('pending_payment_ref');
            sessionStorage.removeItem('pending_payment_course');
            sessionStorage.removeItem('pending_payment_access_code');
            sessionStorage.removeItem('pending_payment_checkout_url');
          } catch (_) {}
          setPendingPaymentRef('');
          setPendingAccessCode('');
          setFallbackCheckoutUrl('');
          setReceipt(data);
          setStep('success');
          await Promise.allSettled([refreshCourses?.(), refreshProfile?.()]);
        } else if (res.ok && data.status === 'failed') {
          try {
            sessionStorage.removeItem('pending_payment_ref');
            sessionStorage.removeItem('pending_payment_course');
            sessionStorage.removeItem('pending_payment_access_code');
            sessionStorage.removeItem('pending_payment_checkout_url');
          } catch (_) {}
          setPendingPaymentRef('');
          setPendingAccessCode('');
          setFallbackCheckoutUrl('');
          setError('The previous payment was not completed. You can try again.');
        } else {
          setError('Your previous payment is still being verified. Please check your receipts before starting another payment.');
        }
      } catch (_) {
        setError('We could not confirm the previous payment because the connection was interrupted. Your payment reference has been kept; check your receipts before trying again.');
      }
    })();
  }, [courseId, refreshCourses, refreshProfile]);

  // Popup V2 keeps this page mounted. Verify when the learner returns from the
  // checkout window; a manual verification control is also provided below.
  useEffect(() => {
    if (!pendingPaymentRef) return undefined;
    const handleFocus = () => window.setTimeout(() => verifyPendingPayment(pendingPaymentRef), 900);
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [pendingPaymentRef, verifyPendingPayment]);

  // If the user leaves for Paystack and comes back (via close/back button),
  // the browser may restore the frozen page state including the spinning
  // button. Reset it to 'form' so the button becomes clickable again.
  useEffect(() => {
    const handlePageShow = (event) => {
      // event.persisted = true when page was restored from bfcache (they hit
      // back/close from Paystack). This is the reliable signal.
      if (event.persisted) {
        setStep('form');
        setError('You returned from the payment page. If you completed the payment, refresh to see your enrolled course. Otherwise you can try again.');
      }
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);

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
    if (!validate()) return;
    setStep('processing');
    setError('');

    const payment_details = {
      name:  details.name.trim(),
      phone: normalizeGhPhone(details.phone),
      city:  details.city.trim(),
    };

    try {
      const token = sessionStorage.getItem('auth_token');
      const checkoutPayload = {
        payment_method: provider,
        payment_details,
        ...(appliedCoupon ? { coupon_code: appliedCoupon.code } : {}),
      };
      // Reuse the same idempotency key when a response is lost or the learner
      // retries after a network error. A changed payment payload gets a new
      // key, but the backend still blocks a second pending checkout for course.
      const checkoutFingerprint = JSON.stringify({
        courseId,
        payment_method: checkoutPayload.payment_method,
        payment_details: checkoutPayload.payment_details,
        coupon_code: checkoutPayload.coupon_code || '',
      });
      const checkoutStorageKey = `learnafrica:checkout:${courseId}`;
      let checkoutRequestKey = '';
      try {
        const saved = JSON.parse(sessionStorage.getItem(checkoutStorageKey) || 'null');
        if (saved?.fingerprint === checkoutFingerprint && saved?.key) {
          checkoutRequestKey = saved.key;
        } else {
          checkoutRequestKey = window.crypto?.randomUUID?.() ||
            `checkout-${Date.now()}-${Math.random().toString(36).slice(2)}`;
          sessionStorage.setItem(checkoutStorageKey, JSON.stringify({
            fingerprint: checkoutFingerprint,
            key: checkoutRequestKey,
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
      if (!res.ok) {
        // If another checkout is already pending, resume that exact provider
        // session rather than creating a second transaction.
        if ((data.access_code || data.checkout_url) && data.code === 'existing_payment_pending') {
          if (openPaystackCheckout(data)) return;
        }
        throw new Error(data.detail || data.error || 'Payment failed');
      }

      if (data.code === 'payment_initializing') {
        throw new Error(data.error || 'Your checkout is still being initialized. Please wait briefly and retry this same checkout.');
      }

      // Course purchases use Paystack InlineJS V2 when an access code is
      // available. Older transactions retain the hosted-checkout fallback.
      if (data.provider === 'paystack' || data.status === 'pending') {
        if (openPaystackCheckout(data)) return;
        // Neither a Popup access code nor a hosted checkout URL was returned.
        throw new Error(
          'Could not open the payment gateway. Please contact support with this reference: ' +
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
          <Button onClick={() => navigate(-1)} className="mt-5">Go back</Button>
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
            <div className="flex justify-between"><span className="text-muted-foreground">Method</span><span>{formatPaymentMethod(receipt?.payment_method)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Receipt ID</span><span className="font-mono text-xs">{receipt?.receipt_id}</span></div>
          </div>
          <div className="mt-6 flex flex-col sm:flex-row gap-2">
            <Button onClick={() => navigate(`/courses/${courseId}`)} className="flex-1">Start learning</Button>
            <Button variant="outline" onClick={() => navigate('/receipts')} className="flex-1">View receipt</Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="la-paystack-checkout min-h-screen p-4">
      <style>{PAYSTACK_CHECKOUT_STYLES}</style>
      <div className="la-paystack-shell max-w-6xl mx-auto pt-3 pb-12">
        <div className="la-paystack-topbar">
          <div className="la-paystack-topbar-brand">
            <img src="/payment-logos/paystack.svg" alt="Paystack" />
            <span>LearnAfrica course payment</span>
          </div>
          <div className="la-paystack-secure"><Lock className="h-3.5 w-3.5" /> Secure checkout</div>
        </div>
        <button onClick={() => navigate(-1)} className="la-paystack-back flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-5">
          <ChevronLeft className="h-4 w-4" /> Back to course
        </button>

        {providerStatus?.is_mock && (
          <div className="mb-5 p-3 rounded-lg bg-warning/10 border-2 border-warning/30 flex items-start gap-2.5">
            <Info className="h-4 w-4 text-warning flex-shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className="font-bold text-warning">Demo mode, no real charge</p>
              <p className="text-muted-foreground mt-0.5">This site is in test mode. Payments are simulated. You'll be enrolled but no money is taken.</p>
            </div>
          </div>
        )}
        {providerStatus?.is_live && (
          <div className="mb-5 p-3 rounded-lg bg-success/10 border-2 border-success/30 flex items-start gap-2.5">
            <ShieldCheck className="h-4 w-4 text-success flex-shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className="font-bold text-success">Secure payment via Paystack</p>
              <p className="text-muted-foreground mt-0.5">Pay securely with Paystack in a checkout window without leaving LearnAfrica.</p>
            </div>
          </div>
        )}

        <div className="grid md:grid-cols-[1fr,340px] gap-6">
          <Card className="la-paystack-panel p-5 sm:p-6">
            <h1 className="text-xl font-bold flex items-center gap-2">
              <ShieldCheck className="h-5 w-5" /> Your details
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Tell us who you are for your receipt, then complete your payment securely in Paystack checkout.
              Choose card, mobile money or bank transfer in the secure checkout window.
            </p>

            <form onSubmit={handlePay} noValidate className="space-y-4 mt-5">
              {(errs.name || errs.phone) && (
                <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2.5">
                  <p className="text-sm font-semibold text-destructive">Almost there!</p>
                  <p className="text-xs text-destructive mt-0.5">Please complete all required fields to proceed to payment.</p>
                </div>
              )}
              {/* ── Personal details ───────────────────────────────── */}
              <div>
                <label htmlFor="payment-full-name" className="text-xs font-bold uppercase text-muted-foreground">
                  Full name <span className="text-destructive" aria-hidden="true">*</span>
                </label>
                <input
                  id="payment-full-name"
                  type="text"
                  placeholder="e.g. Ama Mensah"
                  value={details.name}
                  required
                  aria-invalid={!!errs.name}
                  aria-describedby={errs.name ? 'payment-full-name-error' : undefined}
                  onChange={e => {
                    const value = e.target.value;
                    setDetails(prev => ({ ...prev, name: value }));
                    if (value.trim()) setErrs(prev => {
                      const next = { ...prev };
                      delete next.name;
                      return next;
                    });
                  }}
                  className={cn(
                    'w-full mt-1.5 h-11 px-3 rounded-lg border-2 outline-none transition bg-background',
                    errs.name
                      ? 'border-destructive ring-2 ring-destructive/20 shadow-[0_0_0_3px_rgba(220,38,38,0.12)]'
                      : 'border-border focus:border-primary'
                  )}
                />
                {errs.name && <p id="payment-full-name-error" className="text-xs text-destructive mt-1">{errs.name}</p>}
              </div>

              <div>
                <label className="text-xs font-bold uppercase text-muted-foreground flex items-center gap-1.5">
                  <Smartphone className="h-3.5 w-3.5" /> Phone number
                  <span className="text-destructive" aria-hidden="true">*</span>
                </label>
                <PhoneField
                  id="pay-phone"
                  name="phone"
                  value={details.phone}
                  required
                  onChange={v => {
                    const value = v.target.value;
                    setDetails(prev => ({ ...prev, phone: value }));
                    if (value.trim() && isValidIntlPhone(value)) setErrs(prev => {
                      const next = { ...prev };
                      delete next.phone;
                      return next;
                    });
                  }}
                  error={errs.phone}
                  className="mt-1.5"
                  inputClassName="h-11 rounded-lg border-2"
                  helperText="Pick your country, then type your number."
                />
              </div>

              <div>
                <label className="text-xs font-bold uppercase text-muted-foreground">
                  City / Town <span className="font-normal normal-case opacity-60">(optional)</span>
                </label>
                <input
                  type="text" placeholder="e.g. Accra"
                  value={details.city}
                  onChange={e => setDetails({ ...details, city: e.target.value })}
                  className="w-full mt-1.5 h-11 px-3 rounded-lg border-2 outline-none transition bg-background border-border focus:border-primary"
                />
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2.5 text-xs text-muted-foreground">
                <CreditCard className="h-4 w-4 flex-shrink-0 text-primary" />
                <span>Paying as <strong className="text-foreground">{user?.email}</strong></span>
              </div>

              <div>
                <label className="text-xs font-bold uppercase text-muted-foreground">Choose payment method</label>
                <div className="la-paystack-methods" role="group" aria-label="Preferred payment method">
                  {PROVIDERS.map(method => (
                    <button
                      key={method.id}
                      type="button"
                      className="la-paystack-method"
                      aria-pressed={provider === method.id}
                      onClick={() => setProvider(method.id)}
                    >
                      <ProviderLogos method={method.id} />
                      <span className="la-paystack-method-copy">
                        <strong>{method.name}</strong>
                        <small>{method.hint}</small>
                      </span>
                      <span className="la-paystack-radio" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>



              {error && (
                <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-sm text-destructive flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* ── Coupon code section ─────────────────────────────── */}
              <div className="la-paystack-coupon rounded-lg border border-border bg-muted/20 p-3">
                {!appliedCoupon && !showCouponInput && (
                  <button
                    type="button"
                    onClick={() => setShowCouponInput(true)}
                    className="text-xs font-semibold text-primary hover:underline flex items-center gap-1.5"
                  >
                    <Ticket className="h-3.5 w-3.5" /> Have a coupon code?
                  </button>
                )}

                {!appliedCoupon && showCouponInput && (
                  <div className="space-y-2">
                    <label className="text-3xs font-bold text-muted-foreground uppercase tracking-wider">
                      Coupon code
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={couponInput}
                        onChange={e => setCouponInput(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
                        placeholder="e.g. LAUNCH25"
                        maxLength={40}
                        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); applyCoupon(); } }}
                        className="flex-1 h-9 px-3 rounded-lg border border-input bg-background text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                      <Button
                        type="button"
                        size="sm"
                        onClick={applyCoupon}
                        disabled={couponLoading || !couponInput.trim()}
                        className="la-paystack-coupon-apply h-9"
                      >
                        {couponLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Apply'}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => { setShowCouponInput(false); setCouponInput(''); setCouponError(''); }}
                        className="h-9 text-xs"
                      >
                        Cancel
                      </Button>
                    </div>
                    {couponError && (
                      <p className="text-2xs text-destructive flex items-center gap-1">
                        <AlertCircle className="h-3 w-3" /> {couponError}
                      </p>
                    )}
                  </div>
                )}

                {appliedCoupon && (
                  <div className="flex items-center justify-between gap-2 p-2 rounded-md bg-success/10 border border-success/30">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="h-8 w-8 rounded-full bg-success/20 flex items-center justify-center shrink-0">
                        <CheckCircle2 className="h-4 w-4 text-success" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-success truncate">
                          {appliedCoupon.code} applied
                        </p>
                        <p className="text-2xs text-muted-foreground">
                          You saved {formatPrice(appliedCoupon.discount_amount)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={removeCoupon}
                      className="text-xs text-muted-foreground hover:text-destructive px-2 py-1"
                      aria-label="Remove coupon"
                    >
                      ✕
                    </button>
                  </div>
                )}
              </div>

              <Button type="submit" disabled={step === 'processing' || !!pendingPaymentRef} className="la-paystack-cta w-full h-12 text-sm">
                {step === 'processing'
                  ? <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Opening secure payment…</>
                  : <><Lock className="h-4 w-4 mr-2" /> Continue to payment · {formatPrice(appliedCoupon ? appliedCoupon.final_amount : course.price)}</>}
              </Button>

              {pendingPaymentRef && (
                <div className="la-paystack-recovery space-y-2">
                  <p className="la-paystack-recovery-title">Already paid or left checkout?</p>
                  <p className="la-paystack-recovery-copy">Resume your existing Paystack checkout, or verify if you have already completed payment. Do not start a second payment.</p>
                  <div className="la-paystack-recovery-actions">
                    {pendingAccessCode && (
                      <Button type="button" variant="outline" size="sm" onClick={() => openPaystackCheckout({ access_code: pendingAccessCode, checkout_url: fallbackCheckoutUrl, transaction_id: pendingPaymentRef })}>
                        Resume Paystack checkout
                      </Button>
                    )}
                    <Button type="button" variant="outline" size="sm" onClick={() => verifyPendingPayment()} disabled={verifyingPayment}>
                      {verifyingPayment ? <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Checking payment…</> : 'I have paid — verify payment'}
                    </Button>
                    {fallbackCheckoutUrl && (
                      <Button type="button" variant="ghost" size="sm" onClick={() => { window.location.href = fallbackCheckoutUrl; }}>
                        Open secure checkout page instead
                      </Button>
                    )}
                  </div>
                </div>
              )}

              <p className="la-paystack-payment-note text-2xs text-center text-muted-foreground flex items-center justify-center gap-1">
                <Lock className="h-3 w-3" /> Payment is handled securely by Paystack. We never store your full card details.
              </p>
            </form>
          </Card>

          {/* Order summary */}
          <Card className="la-paystack-panel la-paystack-summary p-5 sm:p-6 h-fit md:sticky md:top-6">
            <p className="text-xs uppercase tracking-wider font-bold text-muted-foreground">Order summary</p>
            <div className="flex gap-3 mt-3 pb-4 border-b border-border">
              <img src={courseThumbnail(course)} alt={course.title} className="w-16 h-16 rounded-lg object-cover"
                   onError={(e) => { e.target.style.display = 'none'; }} />
              <div className="flex-1 min-w-0">
                <p className="font-bold text-sm leading-snug">{course.title}</p>
                <p className="text-2xs text-muted-foreground mt-0.5">by {course.instructor_name}</p>
              </div>
            </div>
            <div className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Course price</span><span>{formatPrice(course.price)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Platform fee</span><span>Included</span></div>
              {appliedCoupon && (
                <div className="flex justify-between text-success">
                  <span>Coupon ({appliedCoupon.code})</span>
                  <span>−{formatPrice(appliedCoupon.discount_amount)}</span>
                </div>
              )}
              <div className="la-paystack-total flex justify-between pt-3 mt-3 border-t border-border font-bold text-base">
                <span>Total</span>
                <span>{formatPrice(appliedCoupon ? appliedCoupon.final_amount : course.price)}</span>
              </div>
            </div>
            <div className="la-paystack-includes mt-5 p-3 rounded-lg bg-primary/5 text-2xs space-y-1.5">
              <p className="flex items-center gap-1.5 font-bold text-primary"><ShieldCheck className="h-3.5 w-3.5" /> What you get</p>
              <ul className="space-y-1 text-muted-foreground pl-1">
                <li>✓ Lifetime access</li>
                <li>✓ Certificate on completion</li>
                <li>✓ Learn at your own pace</li>
              </ul>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
