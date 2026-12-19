import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { CheckCircle2, XCircle, Loader2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { API_BASE } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatPrice } from '@/lib/money';

/**
 * Landing page after Paystack redirects the user back from checkout.
 * URL: /payment/return?reference=<txn_id>&trxref=<txn_id>
 *
 * Calls the backend verify endpoint. Transport/API errors are inconclusive,
 * not proof that Paystack declined the charge.
 */
export default function PaymentReturnPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { refreshCourses, refreshProfile } = useAuth();

  const reference = params.get('reference') || params.get('trxref') || '';
  const [pendingCourseId] = useState(() => {
    try { return sessionStorage.getItem('pending_payment_course') || ''; } catch (_) { return ''; }
  });
  const [state, setState]   = useState('checking'); // checking | success | failed | pending
  const [result, setResult] = useState(null);
  const [error,  setError]  = useState('');

  useEffect(() => {
    if (!reference) {
      setState('failed');
      setError('No transaction reference found in the URL.');
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const token = sessionStorage.getItem('auth_token');
        const res = await fetch(`${API_BASE}/api/payments/verify/${encodeURIComponent(reference)}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          // An HTTP error (especially 5xx/401/network) does not establish that
          // Paystack declined the charge. Keep the reference and ask the learner
          // to verify again rather than encouraging a duplicate payment.
          setError(data.detail || data.error || 'We could not reach payment verification. Your payment may still be processing.');
          setState('pending');
          return;
        }
        setResult(data);
        if (data.status === 'success') {
          // Clear the matching checkout key only after the provider confirms success.
          try {
            const pendingCourse = sessionStorage.getItem('pending_payment_course');
            if (pendingCourse) sessionStorage.removeItem(`learnafrica:checkout:${pendingCourse}`);
            sessionStorage.removeItem('pending_payment_ref');
            sessionStorage.removeItem('pending_payment_course');
            sessionStorage.removeItem('pending_payment_access_code');
            sessionStorage.removeItem('pending_payment_checkout_url');
          } catch (_) {}
          // Refresh user info so the newly-enrolled course shows up
          await Promise.allSettled([refreshCourses?.(), refreshProfile?.()]);
          setState('success');
        } else if (data.status === 'failed') {
          try {
            const pendingCourse = sessionStorage.getItem('pending_payment_course');
            if (pendingCourse) sessionStorage.removeItem(`learnafrica:checkout:${pendingCourse}`);
            sessionStorage.removeItem('pending_payment_ref');
            sessionStorage.removeItem('pending_payment_course');
            sessionStorage.removeItem('pending_payment_access_code');
            sessionStorage.removeItem('pending_payment_checkout_url');
          } catch (_) {}
          setState('failed');
          setError('The payment was not completed.');
        } else {
          setState('pending');
        }
      } catch (e) {
        if (!cancelled) {
          setError('We could not contact LearnAfrica to confirm this payment. This does not mean the payment failed. Keep your reference and check again.');
          setState('pending');
        }
      }
    })();
    return () => { cancelled = true; };
  }, [reference, refreshCourses, refreshProfile]);

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background via-background to-primary/5">
      <Card className="p-8 max-w-md w-full text-center">
        {state === 'checking' && (
          <>
            <Loader2 className="h-12 w-12 mx-auto animate-spin text-primary mb-4" />
            <h2 className="text-xl font-bold">Verifying your payment</h2>
            <p className="text-sm text-muted-foreground mt-2">Please wait a moment...</p>
          </>
        )}

        {state === 'success' && (
          <>
            <div className="w-16 h-16 rounded-full bg-success/20 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="h-8 w-8 text-success" />
            </div>
            <h2 className="text-2xl font-bold">Payment Successful</h2>
            <p className="text-sm text-muted-foreground mt-2">
              {result?.transaction_type === 'quiz_extra_attempt'
                ? 'Your additional quiz attempt has been unlocked. You can return to your quiz now.'
                : result?.transaction_type === 'statement_request_fee'
                  ? 'Your LearnAfrica statement service fee has been received. Your statement request is now awaiting admin review.'
                  : 'Your payment is confirmed and your course enrollment is ready. Enjoy your course!'}
            </p>
            {result && (
              <div className="mt-6 p-4 rounded-lg bg-muted/40 text-left text-sm space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Amount</span>
                  <span className="font-bold">{formatPrice(result.amount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Receipt ID</span>
                  <span className="font-mono text-xs">{result.receipt_id}</span>
                </div>
              </div>
            )}
            <div className="mt-6 flex flex-col sm:flex-row gap-2">
              {result?.transaction_type === 'quiz_extra_attempt' && result?.course_id && result?.lesson_id ? (
                <Button onClick={() => navigate(`/learn/course/${result.course_id}/quiz/${result.lesson_id}`)} className="flex-1">
                  Return to quiz
                </Button>
              ) : result?.transaction_type === 'statement_request_fee' ? (
                <Button onClick={() => navigate('/receipts')} className="flex-1">Track statement request</Button>
              ) : (
                <Button onClick={() => navigate('/dashboard')} className="flex-1">Go to dashboard</Button>
              )}
              <Button variant="outline" onClick={() => navigate('/receipts')} className="flex-1">View receipt</Button>
            </div>
          </>
        )}

        {state === 'failed' && (
          <>
            <div className="w-16 h-16 rounded-full bg-destructive/20 flex items-center justify-center mx-auto mb-4">
              <XCircle className="h-8 w-8 text-destructive" />
            </div>
            <h2 className="text-2xl font-bold">Payment Not Completed</h2>
            <p className="text-sm text-muted-foreground mt-2">
              {error || 'Paystack confirmed that this payment was not completed. You can check your receipts before starting another payment.'}
            </p>
            <div className="mt-6 flex flex-col sm:flex-row gap-2">
              <Button onClick={() => window.location.reload()} className="flex-1">Verify again</Button>
              <Button variant="outline" onClick={() => navigate('/receipts')} className="flex-1">Check receipts</Button>
              <Button variant="outline" onClick={() => navigate(result?.transaction_type === 'statement_request_fee' ? '/receipts' : '/courses')} className="flex-1">{result?.transaction_type === 'statement_request_fee' ? 'Back to statements' : 'Back to courses'}</Button>
            </div>
          </>
        )}

        {state === 'pending' && (
          <>
            <div className="w-16 h-16 rounded-full bg-warning/20 flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="h-8 w-8 text-warning" />
            </div>
            <h2 className="text-2xl font-bold">Payment Pending</h2>
            <p className="text-sm text-muted-foreground mt-2">
              Your payment is still being processed. If you completed the payment,
              please check back in a few minutes, or view your receipts.
            </p>
            <p className="mt-3 text-xs text-muted-foreground">Reference: <span className="font-mono break-all">{reference}</span></p>
            {error && <p role="status" className="mt-2 text-xs text-muted-foreground">{error}</p>}
            <div className="mt-6 flex flex-col sm:flex-row gap-2">
              <Button onClick={() => window.location.reload()} className="flex-1">Check again</Button>
              {pendingCourseId && (
                <Button variant="outline" onClick={() => navigate(`/payment/${pendingCourseId}`)} className="flex-1">Return to payment</Button>
              )}
              <Button variant="outline" onClick={() => navigate('/receipts')} className="flex-1">View receipts</Button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
