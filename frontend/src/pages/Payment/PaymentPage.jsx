import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Lock, CheckCircle2, Loader2, AlertCircle, Ticket,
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
import { CertificateSeal } from '@/components/certificate/CertificateSeal';
import { formatPaymentMethod } from '@/lib/paymentMethod';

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
          sessionStorage.removeItem(`learnafrica:checkout:${courseId}`);
        } catch (_) {}
        setPendingPaymentRef('');
        setPendingAccessCode('');
        setFallbackCheckoutUrl('');
        setError('Paystack has confirmed that this payment was not completed. You can safely try again.');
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
            sessionStorage.removeItem(`learnafrica:checkout:${courseId}`);
          } catch (_) {}
          setPendingPaymentRef('');
          setPendingAccessCode('');
          setFallbackCheckoutUrl('');
          setError('Paystack confirmed that the previous payment was not completed. You can try again.');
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
        setError(pendingPaymentRef ? 'You returned from Paystack. Your payment is still being checked; resume it or verify its status below. Do not start another payment while it is pending.' : 'You returned from the payment page. Check your payment status before trying again.');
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

    const payment_details = {
      name:  details.name.trim(),
      phone: normalizeGhPhone(details.phone),
      city:  details.city.trim(),
    };

    try {
      const token = sessionStorage.getItem('auth_token');
      const checkoutPayload = {
        payment_method: 'any',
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


  const totalAmount = appliedCoupon ? appliedCoupon.final_amount : course.price;
  const paymentPending = Boolean(pendingPaymentRef);

  return (
    <div className="min-h-screen bg-muted/30 text-foreground">
      <main className="mx-auto flex min-h-screen max-w-4xl items-center justify-center px-3 py-5 sm:px-6 sm:py-10">
        <div className="w-full overflow-hidden rounded-xl border border-border bg-card shadow-[0_14px_40px_rgba(0,0,0,0.08)]">
          <header className="flex items-start justify-between gap-4 border-b border-border px-4 py-4 sm:px-6">
            <div className="min-w-0">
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
              <ul className="mt-5 space-y-1.5 border-t border-border pt-3.5 text-[11px] text-muted-foreground">
                <li className="flex items-center gap-2"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />Lifetime course access</li>
                <li className="flex items-center gap-2"><CertificateSeal size={17} className="shrink-0" />Certificate on completion</li>
                <li className="flex items-center gap-2"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />Learn at your own pace</li>
              </ul>
            </aside>

            <section className="order-1 p-4 sm:p-6 md:order-2 md:col-span-7">
              <form onSubmit={handlePay} noValidate className="space-y-4">
                <p className="text-xs leading-relaxed text-muted-foreground">Tell us who you are for your receipt, then complete your payment securely in Paystack checkout. Choose card, mobile money or bank transfer in the secure checkout window.</p>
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
                      error={errs.phone} className="mt-0" controlHeightClass="h-10"
                      selectClassName="rounded-md border-input bg-background text-sm"
                      inputClassName="rounded-md border-input bg-background text-sm"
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

                <div className="rounded-md border border-border bg-muted/30 px-3.5 py-2.5">
                  {!appliedCoupon && !showCouponInput && (
                    <button type="button" onClick={() => setShowCouponInput(true)} aria-expanded="false" className="flex w-full items-center justify-between text-left text-xs font-medium text-foreground transition hover:text-primary">
                      <span className="flex items-center gap-2"><Ticket className="h-4 w-4 text-primary" />Have a coupon code?</span><span className="font-semibold text-primary">+ Add</span>
                    </button>
                  )}
                  {!appliedCoupon && showCouponInput && (
                    <div className="mt-0.5 flex flex-wrap gap-2">
                      <input type="text" value={couponInput} onChange={(event) => setCouponInput(event.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))} placeholder="Enter coupon code" aria-label="Coupon code" maxLength={40}
                        onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); applyCoupon(); } }}
                        className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-xs uppercase text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                      />
                      <Button type="button" onClick={applyCoupon} disabled={couponLoading || !couponInput.trim()} className="h-9 min-w-[72px] rounded-md px-3.5 text-xs">{couponLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Apply'}</Button>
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

                <Button type="submit" disabled={step === 'processing' || paymentPending} aria-disabled={step === 'processing' || paymentPending}
                  className={cn('inline-flex h-auto min-h-[48px] w-full items-center justify-center gap-2 rounded-md px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-65', 'bg-primary hover:bg-primary/90')}>
                  {step === 'processing' ? <><Loader2 className="h-4 w-4 animate-spin" />Opening secure payment…</> : paymentPending ? 'Pending payment active' : <><Lock className="h-4 w-4" />Pay {formatPrice(totalAmount)}</>}
                </Button>

                {paymentPending && (
                  <div role="region" aria-label="Payment confirmation" className="rounded-md border border-red-300 bg-red-50 p-3 text-red-950 dark:border-red-900 dark:bg-red-950/40 dark:text-red-100">
                    <div className="flex items-start gap-2.5">
                      <span aria-hidden="true" className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white">!</span>
                      <div className="min-w-0 flex-1 space-y-2">
                        <div>
                          <h2 className="text-xs font-semibold text-red-800 dark:text-red-200">Already completed your payment?</h2>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-red-700 dark:text-red-300">If you have already completed your payment but your course access has not been activated, verify your payment before attempting another transaction.</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {pendingAccessCode && <button type="button" onClick={() => openPaystackCheckout({ access_code: pendingAccessCode, checkout_url: fallbackCheckoutUrl, transaction_id: pendingPaymentRef })} className="rounded-md border border-red-400 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50 dark:border-red-700 dark:bg-red-950/70 dark:text-red-100 dark:hover:bg-red-900/60">Resume Paystack checkout</button>}
                          <button type="button" onClick={() => verifyPendingPayment()} disabled={verifyingPayment} className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-red-700 disabled:opacity-60">
                            {verifyingPayment && <Loader2 className="h-3 w-3 animate-spin" />}{verifyingPayment ? 'Checking payment…' : "I've paid — Verify payment"}
                          </button>
                          {fallbackCheckoutUrl && <button type="button" onClick={() => { window.location.href = fallbackCheckoutUrl; }} className="text-[11px] font-medium text-red-700 underline underline-offset-2 transition hover:text-red-950 dark:text-red-300 dark:hover:text-white">Open secure checkout page instead</button>}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <p className="flex items-center justify-center gap-1 border-t border-border pt-3 text-center text-[11px] text-muted-foreground"><Lock className="h-3 w-3" />Payment is handled securely by Paystack. We never store your full card details.</p>
              </form>
            </section>
          </div>
        </div>
      </main>
    </div>
  );

}
