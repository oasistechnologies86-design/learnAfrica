import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Download, Printer, Loader2, CheckCircle2, XCircle,
  Clock, AlertCircle, RotateCcw, FileText, Trash2,
} from 'lucide-react';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { useToast } from '@/components/common/Toast';
import { API_BASE } from '@/lib/api';
import { formatMoney } from '@/lib/money';
import { drawStatementPdf, downloadPdf, printPdf } from '@/lib/pdf';
import { cn } from '@/lib/utils';
import { formatPaymentMethod } from '@/lib/paymentMethod';

const STATUS_STYLE = {
  success:  { icon: CheckCircle2, cls: 'bg-success/10 text-success border-success/30', label: 'Paid' },
  pending:  { icon: Clock,        cls: 'bg-warning/10 text-warning border-warning/30', label: 'Pending' },
  failed:   { icon: XCircle,      cls: 'bg-destructive/10 text-destructive border-destructive/30', label: 'Failed' },
  refunded: { icon: RotateCcw,    cls: 'bg-muted text-muted-foreground border-border', label: 'Refunded' },
};

function StatusPill({ status }) {
  const m = STATUS_STYLE[String(status || '').toLowerCase()] || STATUS_STYLE.pending;
  const Icon = m.icon;
  return (
    <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-3xs font-bold uppercase border', m.cls)}>
      <Icon className="h-3 w-3" /> {m.label}
    </span>
  );
}

const fmtDate = (s) => {
  if (!s) return '—';
  try { return new Date(s).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }); }
  catch { return String(s); }
};

function Meta({ label, value, mono }) {
  return (
    <div className="min-w-0">
      <div className="text-[10px] sm:text-3xs font-bold uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={cn(
        'min-w-0 text-xs sm:text-sm font-semibold text-foreground [overflow-wrap:anywhere]',
        mono && 'font-mono text-[10px] sm:text-xs'
      )}>{value || '—'}</div>
    </div>
  );
}

export default function ReceiptStatementPage() {
  const { tid } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [tx, setTx] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true); setError('');
    const token = sessionStorage.getItem('auth_token');
    fetch(`${API_BASE}/api/transactions/${encodeURIComponent(tid)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || 'Could not load this receipt.');
        return d.transaction;
      })
      .then((t) => { if (alive) setTx(t); })
      .catch((e) => { if (alive) setError(e.message); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [tid]);

  const withPdf = async (mode) => {
    setBusy(mode);
    try {
      const doc = await drawStatementPdf(tx);
      if (mode === 'download') {
        downloadPdf(doc, `learnafrica-receipt-${tx.receipt_id || tid}.pdf`);
        showToast({ type: 'success', message: 'Receipt downloaded as a PDF.' });
      } else {
        printPdf(doc);
      }
    } catch (e) {
      showToast({ type: 'error', message: 'Could not create the receipt PDF.' });
    } finally {
      setBusy('');
    }
  };

  // Soft-delete: hides the receipt from this account while the underlying
  // payment record, provider reference and audit history are preserved.
  const handleDelete = async () => {
    if (deleting) return;              // guard against rapid / repeated taps
    setDeleting(true);
    try {
      const token = sessionStorage.getItem('auth_token');
      const res = await fetch(`${API_BASE}/api/transactions/${encodeURIComponent(tid)}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Could not delete this receipt.');
      }
      showToast({ type: 'success', message: 'Receipt hidden.' });
      setConfirmDelete(false);
      navigate('/receipts', { replace: true });
    } catch (e) {
      showToast({ type: 'error', message: e.message || 'Could not delete this receipt.' });
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-16 max-w-3xl text-center text-muted-foreground">
        <Loader2 className="h-8 w-8 mx-auto animate-spin mb-3" /> Loading receipt…
      </div>
    );
  }

  if (error || !tx) {
    return (
      <div className="container mx-auto px-4 py-16 max-w-3xl">
        <Card className="p-8 text-center">
          <AlertCircle className="h-10 w-10 mx-auto text-destructive mb-3" />
          <h1 className="text-lg font-bold mb-1">Receipt unavailable</h1>
          <p className="text-sm text-muted-foreground mb-6">{error || 'This transaction could not be found.'}</p>
          <Button variant="outline" onClick={() => navigate('/receipts')}>
            <ArrowLeft className="h-4 w-4 mr-2" /> Back to receipts
          </Button>
        </Card>
      </div>
    );
  }

  const cur = tx.currency || 'GHS';
  const money = (n) => formatMoney(n, cur);
  const isExtraAttempt = tx.type === 'quiz_extra_attempt';
  const items = Array.isArray(tx.line_items) && tx.line_items.length
    ? tx.line_items
    : [{ title: tx.course_title || (isExtraAttempt ? 'Additional quiz attempt' : 'Course purchase'), amount: tx.original_amount ?? tx.amount ?? 0 }];
  const discount = Number(tx.discount_applied || 0);
  const status = String(tx.status || '').toLowerCase();

  const confirmation = status === 'success'
    ? (isExtraAttempt
        ? 'Payment confirmed. One additional attempt has been credited to the quiz on your account.'
        : 'Payment confirmed. Thank you — this transaction is complete and the course(s) above are on your account.')
    : status === 'pending'
      ? (isExtraAttempt
          ? 'This payment is pending. The additional quiz attempt will be credited only after payment is verified.'
          : 'This payment is still pending and has not been confirmed as successful. No course access is granted until it succeeds.')
      : status === 'failed'
        ? 'This payment did not complete. You were not charged for a successful purchase.'
        : status === 'refunded'
          ? 'This payment was refunded.'
          : 'This payment has an unrecognised status. Please contact support.';

  return (
    <div className="container mx-auto px-3 py-5 sm:px-4 sm:py-8 max-w-3xl">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <Link to="/receipts" className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to receipts
        </Link>
        {/* Stacked and full-width on phones, an inline row from `sm` up. The
            previous single non-wrapping row was wider than a phone screen, so
            Print / Download / Delete overlapped and clipped. */}
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <Button variant="outline" onClick={() => withPdf('print')} disabled={!!busy} className="w-full sm:w-auto">
            {busy === 'print' ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Printer className="h-4 w-4 mr-2" />} Print
          </Button>
          <Button onClick={() => withPdf('download')} disabled={!!busy} className="w-full sm:w-auto">
            {busy === 'download' ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />} Download PDF
          </Button>
          <Button variant="outline" onClick={() => setConfirmDelete(true)} disabled={deleting}
            className="w-full sm:w-auto border-destructive/30 text-destructive hover:bg-destructive/10">
            <Trash2 className="h-4 w-4 mr-2" /> Delete
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden">
        {/* Header band */}
        <div className="bg-[#0B3D2E] px-4 py-4 sm:px-6 sm:py-5 text-white flex items-start justify-between gap-4">
          <div>
            <div className="text-lg font-bold leading-tight">LearnAfrica</div>
            <div className="text-3xs font-bold uppercase tracking-[0.28em] text-amber-200 mt-1">Payment Receipt</div>
          </div>
          <StatusPill status={tx.status} />
        </div>

        <div className="p-4 sm:p-6 space-y-4 sm:space-y-6">
          <div className="rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 sm:px-5 sm:py-4">
            <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Paid by</div>
            <div className="mt-1 break-words text-lg font-bold leading-snug text-foreground sm:text-xl">{tx.buyer?.name || 'Name not available'}</div>
          </div>
          {/* Meta grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 sm:gap-y-4">
            <Meta label="Receipt Number" value={tx.receipt_id} mono />
            <Meta label="Payment Date & Time" value={fmtDate(tx.created_at)} />
            <Meta label="Reference" value={tx.reference} mono />
            <Meta label="Payment Method" value={formatPaymentMethod(tx.payment_method)} />
            {tx.buyer?.email && <Meta label="Account" value={tx.buyer.email} />}
            {(tx.buyer?.phone || tx.buyer?.contact?.phone || tx.buyer?.contact?.phone_number) && <Meta label="Contact Number" value={tx.buyer.phone || tx.buyer.contact?.phone || tx.buyer.contact?.phone_number} />}
            <Meta label="Provider" value={tx.provider} />
          </div>

          {/* Items */}
          <div>
            <div className="flex items-center gap-2 text-3xs font-bold uppercase tracking-wider text-muted-foreground mb-2">
              <FileText className="h-3.5 w-3.5" /> {isExtraAttempt ? 'Quiz attempt' : 'Courses'}
            </div>
            <div className="rounded-lg border border-border overflow-hidden">
              <table className="w-full table-fixed text-xs sm:text-sm">
                <thead className="bg-muted/40">
                  <tr>
                    <th className="w-[68%] px-2 py-2 sm:px-4 text-left text-[10px] sm:text-3xs font-bold uppercase text-muted-foreground">{isExtraAttempt ? 'Quiz attempt' : 'Course'}</th>
                    <th className="w-[32%] px-2 py-2 sm:px-4 text-right text-[10px] sm:text-3xs font-bold uppercase text-muted-foreground">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((it, i) => (
                    <tr key={i} className="border-t border-border">
                      <td className="min-w-0 px-2 py-2.5 sm:px-4 [overflow-wrap:anywhere]"><span className="block">{it.title || 'Course'}</span>{it.instructor_name && <span className="mt-0.5 block text-[10px] text-muted-foreground">Instructor: {it.instructor_name}</span>}</td>
                      <td className="px-2 py-2.5 sm:px-4 text-right font-semibold tabular-nums text-xs sm:text-sm">{money(it.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Totals */}
          <div className="flex justify-end">
            <div className="w-full sm:w-72 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="font-semibold tabular-nums">{money(tx.original_amount)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-success">
                  <span>Discount{tx.coupon_code ? ` (${tx.coupon_code})` : ''}</span>
                  <span className="font-semibold tabular-nums">- {money(discount)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-border pt-2 text-sm sm:text-base">
                <span className="font-bold text-[#0B3D2E] dark:text-emerald-300">{status === 'success' ? 'Total Paid' : status === 'refunded' ? 'Refunded Amount' : 'Transaction Amount'}</span>
                <span className="font-bold tabular-nums text-[#0B3D2E] dark:text-emerald-300">{money(tx.amount)}</span>
              </div>
            </div>
          </div>

          {/* Confirmation */}
          <div className="rounded-lg bg-muted/40 border border-border p-3 sm:p-4 text-xs sm:text-sm text-muted-foreground italic">
            {confirmation}
          </div>

          <p className="text-2xs text-muted-foreground text-center">
            This is a computer-generated payment receipt from LearnAfrica.
          </p>
        </div>
      </Card>

      {confirmDelete && createPortal(
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => !deleting && setConfirmDelete(false)}
        >
          <div
            className="relative w-full max-w-sm rounded-2xl bg-background border border-border shadow-2xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col items-center text-center">
              <div className="h-14 w-14 rounded-full bg-destructive/10 flex items-center justify-center mb-4">
                <Trash2 className="h-7 w-7 text-destructive" />
              </div>
              <h2 className="text-xl font-bold mb-2">Delete this receipt?</h2>
              <p className="text-sm text-muted-foreground mb-6">
                It will be removed from your receipts. The payment record is kept
                for the platform&apos;s financial history and cannot be recovered here.
              </p>
              <div className="flex flex-col w-full gap-3">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDelete}
                  className="w-full h-11 inline-flex items-center justify-center rounded-lg bg-destructive text-destructive-foreground font-semibold hover:bg-destructive/90 disabled:opacity-60 transition-colors"
                >
                  {deleting ? 'Deleting…' : 'Yes, delete'}
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setConfirmDelete(false)}
                  className="w-full h-11 inline-flex items-center justify-center rounded-lg border border-border bg-background text-foreground font-semibold hover:bg-muted disabled:opacity-60 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
