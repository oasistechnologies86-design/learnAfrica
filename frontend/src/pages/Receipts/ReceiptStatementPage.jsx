import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Download, Printer, Loader2, CheckCircle2, XCircle,
  Clock, AlertCircle, RotateCcw, Trash2, Copy, Check,
} from 'lucide-react';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import Logo from '@/components/common/Logo';
import { useToast } from '@/components/common/Toast';
import { API_BASE } from '@/lib/api';
import { formatMoney } from '@/lib/money';
import { drawReceiptElementPdf, downloadPdf, printPdf } from '@/lib/pdf';
import { cn } from '@/lib/utils';
import { formatPaymentMethod } from '@/lib/paymentMethod';

const STATUS_STYLE = {
  success:  { icon: CheckCircle2, label: 'PAYMENT SUCCESSFUL', tone: 'text-emerald-800 bg-emerald-50 border-emerald-200', accent: '#087443' },
  pending:  { icon: Clock, label: 'PAYMENT PENDING', tone: 'text-amber-800 bg-amber-50 border-amber-200', accent: '#A16207' },
  failed:   { icon: XCircle, label: 'PAYMENT FAILED', tone: 'text-red-800 bg-red-50 border-red-200', accent: '#B42318' },
  refunded: { icon: RotateCcw, label: 'PAYMENT REFUNDED', tone: 'text-slate-700 bg-slate-100 border-slate-300', accent: '#475569' },
};
const fmtDate = (s) => {
  if (!s) return '—';
  try { return new Date(s).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }); }
  catch { return String(s); }
};
const valueOrDash = (v) => v === null || v === undefined || v === '' ? '—' : String(v);

function Detail({ label, value, mono = false, copyValue, copied, onCopy }) {
  return (
    <div className="min-w-0 border-b border-slate-200 pb-3">
      <div className="mb-1 text-[9px] font-bold uppercase tracking-[0.13em] text-slate-500">{label}</div>
      <div className="flex min-w-0 items-start gap-2">
        <div className={cn('min-w-0 flex-1 break-all text-[12px] font-semibold leading-relaxed text-slate-900', mono && 'font-mono text-[10px]')}>
          {valueOrDash(value)}
        </div>
        {copyValue ? (
          <button type="button" onClick={() => onCopy(copyValue, label)} aria-label={`Copy ${label}`}
            className="print:hidden inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-slate-300 bg-white px-2 text-[10px] font-semibold text-slate-600 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700">
            {copied ? <Check className="h-3 w-3 text-emerald-700" /> : <Copy className="h-3 w-3" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        ) : null}
      </div>
    </div>
  );
}

export default function ReceiptStatementPage() {
  const { tid } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const receiptRef = useRef(null);
  const [tx, setTx] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [copiedField, setCopiedField] = useState('');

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

  const copyValue = async (value, label) => {
    const textValue = String(value ?? '').trim();
    if (!textValue || textValue === '—') return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(textValue);
      } else {
        const field = document.createElement('textarea');
        field.value = textValue;
        field.setAttribute('readonly', '');
        field.style.position = 'fixed';
        field.style.opacity = '0';
        document.body.appendChild(field);
        field.select();
        const copied = document.execCommand('copy');
        field.remove();
        if (!copied) throw new Error('Copy is not available in this browser.');
      }
      setCopiedField(label);
      showToast({ type: 'success', message: label + ' copied.' });
      window.setTimeout(() => setCopiedField((current) => current === label ? '' : current), 1800);
    } catch {
      showToast({ type: 'error', message: 'Could not copy this value. Please select and copy it manually.' });
    }
  };

  // Both actions use the exact same generated one-page PDF. Print opens
  // that PDF in the device's print interface; Download saves those same bytes.
  const withPdf = async (mode) => {
    if (!tx || busy) return;
    // Reserve the tab during the real tap. Opening it after PDF rendering
    // finishes loses the browser's user-activation and often falls back to
    // a hidden iframe, which Android's print service can show as a blank page.
    const printWindow = mode === 'print' ? window.open('about:blank', '_blank') : null;
    setBusy(mode);
    try {
      const doc = await drawReceiptElementPdf(receiptRef.current);
      if (mode === 'print') {
        printPdf(doc, printWindow);
      } else {
        downloadPdf(doc, 'learnafrica-receipt-' + (tx.receipt_id || tid) + '.pdf');
        showToast({ type: 'success', message: 'Receipt downloaded as a PDF.' });
      }
    } catch (e) {
      try { printWindow?.close(); } catch { /* ignore */ }
      showToast({ type: 'error', message: e?.message || (mode === 'print' ? 'Could not open the receipt print preview.' : 'Could not create the receipt PDF.') });
    } finally {
      setBusy('');
    }
  };

  const handleDelete = async () => {
    if (deleting) return;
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

  if (loading) return (
    <div className="container mx-auto max-w-3xl px-4 py-16 text-center text-muted-foreground">
      <Loader2 className="mx-auto mb-3 h-8 w-8 animate-spin" /> Loading receipt…
    </div>
  );
  if (error || !tx) return (
    <div className="container mx-auto max-w-3xl px-4 py-16">
      <Card className="p-8 text-center">
        <AlertCircle className="mx-auto mb-3 h-10 w-10 text-destructive" />
        <h1 className="mb-1 text-lg font-bold">Receipt unavailable</h1>
        <p className="mb-6 text-sm text-muted-foreground">{error || 'This transaction could not be found.'}</p>
        <Button variant="outline" onClick={() => navigate('/receipts')}><ArrowLeft className="mr-2 h-4 w-4" /> Back to receipts</Button>
      </Card>
    </div>
  );

  const cur = tx.currency || 'GHS';
  const money = (n) => formatMoney(n, cur);
  const isExtraAttempt = tx.type === 'quiz_extra_attempt';
  const items = Array.isArray(tx.line_items) && tx.line_items.length
    ? tx.line_items
    : [{ title: tx.course_title || (isExtraAttempt ? 'Additional quiz attempt' : 'Course purchase'), amount: tx.original_amount ?? tx.amount ?? 0 }];
  const discount = Number(tx.discount_applied || 0);
  const status = String(tx.status || '').toLowerCase();
  const statusMeta = STATUS_STYLE[status] || STATUS_STYLE.pending;
  const StatusIcon = statusMeta.icon;
  const buyerPhone = tx.buyer?.phone || tx.buyer?.contact?.phone || tx.buyer?.contact?.phone_number || tx.buyer?.contact?.mobile;
  const totalLabel = status === 'success' ? 'TOTAL PAID' : status === 'refunded' ? 'REFUNDED AMOUNT' : 'TRANSACTION AMOUNT';
  const confirmation = status === 'success'
    ? (isExtraAttempt ? 'Payment confirmed. One additional attempt has been credited to the quiz on your account.' : 'Payment confirmed. This transaction is complete and the course(s) listed below are on your account.')
    : status === 'pending'
      ? (isExtraAttempt ? 'This payment is pending. The additional quiz attempt will be credited only after payment is verified.' : 'This payment is still pending and has not been confirmed. Course access is granted only after successful payment.')
      : status === 'failed'
        ? 'This payment did not complete. No successful purchase was recorded.'
        : status === 'refunded' ? 'This payment was refunded.' : 'This payment has an unrecognised status. Please contact support.';

  return (
    <>
      <style>{`
        @page { size: A4 portrait; margin: 10mm; }
        @media print {
          html, body { background: #fff !important; margin: 0 !important; padding: 0 !important; }
          body * { visibility: hidden !important; }
          .receipt-print-root, .receipt-print-root * { visibility: visible !important; }
          .receipt-print-root { position: static !important; display: block !important; inset: auto !important; box-sizing: border-box !important; width: 100% !important; max-width: none !important; margin: 0 !important; padding: 0 !important; overflow: visible !important; }
          .receipt-print-root article { display: block !important; box-sizing: border-box !important; width: 100% !important; min-width: 0 !important; max-width: none !important; margin: 0 !important; padding: 0 !important; overflow: visible !important; box-shadow: none !important; ring: 0 !important; }
          .receipt-print-root article > div { box-sizing: border-box !important; width: 100% !important; max-width: 100% !important; overflow: visible !important; }
          .receipt-print-root article header { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
          .receipt-print-root article section { break-inside: avoid; page-break-inside: avoid; }
          .receipt-print-root article footer { break-inside: avoid; page-break-inside: avoid; }
          .receipt-print-root button { display: none !important; }
        }
      `}</style>
      <div className="receipt-print-root mx-auto box-border min-w-0 w-full max-w-[100vw] overflow-x-clip px-3 py-4 sm:max-w-5xl sm:px-5 sm:py-7" style={{ width: "100%", maxWidth: "100vw", overflowX: "clip" }}>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Link to="/receipts" className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to receipts
        </Link>
        <div className="grid min-w-0 w-full grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2 sm:flex sm:w-auto">
          <Button variant="outline" onClick={() => withPdf('print')} disabled={!!busy} className="min-w-0 w-full whitespace-normal sm:w-auto">
            {busy === 'print' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Printer className="mr-2 h-4 w-4" />} Print
          </Button>
          <Button onClick={() => withPdf('download')} disabled={!!busy} className="min-w-0 w-full whitespace-normal sm:w-auto">
            {busy === 'download' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />} Download PDF
          </Button>
          <Button variant="outline" onClick={() => setConfirmDelete(true)} disabled={deleting}
            className="col-span-2 min-w-0 w-full whitespace-normal border-destructive/30 text-destructive hover:bg-destructive/10 sm:col-span-1 sm:w-auto">
            <Trash2 className="mr-2 h-4 w-4" /> Delete
          </Button>
        </div>
      </div>

      {/* Responsive on screen; the same DOM node is captured for both print and PDF. */}
      <article ref={receiptRef} className="mx-auto box-border min-w-0 w-full max-w-full overflow-hidden bg-white sm:max-w-[780px] text-slate-900 shadow-xl ring-1 ring-slate-200"
        style={{ fontFamily: "Arial, Helvetica, sans-serif", width: "100%", maxWidth: "100%", overflowX: "clip" }}>
        <header className="relative overflow-hidden bg-[#073F32] px-4 py-5 text-white sm:px-8 sm:py-7">
          <div className="absolute -right-12 -top-16 h-52 w-52 rounded-full border-[22px] border-white/5" />
          <div className="absolute -right-2 -bottom-24 h-48 w-48 rounded-full border-[18px] border-amber-300/10" />
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <Logo size={48} className="overflow-hidden bg-white ring-2 ring-white/30" />
              <div className="min-w-0">
                <div className="text-xl font-extrabold tracking-tight sm:text-2xl">LearnAfrica</div>
                <div className="mt-1 text-[9px] font-bold uppercase tracking-[0.22em] text-emerald-100">Learning • Progress • Opportunity</div>
              </div>
            </div>
            <div className="sm:text-right">
              <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-amber-200">Official transaction document</div>
              <div className="mt-1 text-2xl font-black tracking-wide sm:text-3xl">RECEIPT</div>
            </div>
          </div>
          <div className="relative mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/20 pt-4">
            <div className="min-w-0">
              <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-emerald-100">Receipt number</div>
              <div className="mt-1 flex min-w-0 flex-wrap items-center gap-2">
                <span className="break-all font-mono text-xs font-bold sm:text-sm">{valueOrDash(tx.receipt_id)}</span>
                {tx.receipt_id && <button type="button" onClick={() => copyValue(tx.receipt_id, 'Receipt number')} aria-label="Copy receipt number"
                  className="print:hidden inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-white/30 bg-white/10 px-2 text-[10px] font-semibold text-white hover:bg-white/20">
                  {copiedField === 'Receipt number' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedField === 'Receipt number' ? 'Copied' : 'Copy'}
                </button>}
              </div>
            </div>
            <div className={cn('inline-flex max-w-full items-center gap-2 rounded-md border px-3 py-2 text-[9px] font-extrabold tracking-wide', statusMeta.tone)}>
              <StatusIcon className="h-4 w-4 shrink-0" /> {statusMeta.label}
            </div>
          </div>
        </header>

        <div className="box-border w-full min-w-0 max-w-full space-y-5 overflow-x-clip px-4 py-5 sm:space-y-6 sm:px-8 sm:py-7">
          <section className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-[1fr_auto] sm:items-center sm:p-5">
            <div className="min-w-0">
              <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-slate-500">Amount {status === 'success' ? 'received' : 'on transaction'}</div>
              <div className="mt-1 break-words text-3xl font-black tracking-tight text-[#073F32] sm:text-4xl">{money(tx.amount)}</div>
              <div className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Currency: {cur}</div>
            </div>
            <div className="sm:text-right">
              <div className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-500">Payment date</div>
              <div className="mt-1 text-xs font-bold text-slate-900">{fmtDate(tx.created_at)}</div>
            </div>
          </section>

          <section>
            <div className="mb-3 flex items-center gap-2 border-b-2 border-[#0B6B50] pb-2">
              <span className="h-5 w-1 rounded-sm bg-[#D4AF37]" />
              <h2 className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#073F32]">Payer information</h2>
            </div>
            <div className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
              <Detail label="Full name" value={tx.buyer?.name || 'Name not available'} />
              <Detail label="Student account / email" value={tx.buyer?.email} />
              {buyerPhone && <Detail label="Contact number" value={buyerPhone} />}
              <Detail label="Payment provider" value={tx.provider} />
            </div>
          </section>

          <section>
            <div className="mb-3 flex items-center gap-2 border-b-2 border-[#0B6B50] pb-2">
              <span className="h-5 w-1 rounded-sm bg-[#D4AF37]" />
              <h2 className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#073F32]">Payment particulars</h2>
            </div>
            <div className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
              <Detail label="Payment method" value={formatPaymentMethod(tx.payment_method)} />
              <Detail label="Transaction reference" value={tx.reference || tx.provider_ref} mono
                copyValue={tx.reference || tx.provider_ref} copied={copiedField === 'Transaction reference'} onCopy={copyValue} />
            </div>
          </section>

          <section>
            <div className="mb-3 flex items-center gap-2 border-b-2 border-[#0B6B50] pb-2">
              <span className="h-5 w-1 rounded-sm bg-[#D4AF37]" />
              <h2 className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#073F32]">{isExtraAttempt ? 'Service details' : 'Course details'}</h2>
            </div>
            <div className="overflow-hidden border border-slate-200">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 bg-[#F0F4F2] px-3 py-3 text-[9px] font-extrabold uppercase tracking-[0.12em] text-slate-600 sm:px-4">
                <span>Description</span><span className="text-right">Amount ({cur})</span>
              </div>
              {items.map((it, i) => (
                <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 border-t border-slate-200 px-3 py-3 text-xs sm:px-4">
                  <div className="min-w-0">
                    <div className="break-words font-bold leading-relaxed text-slate-900">{it.title || (isExtraAttempt ? 'Additional quiz attempt' : 'Course purchase')}</div>
                    {it.instructor_name && <div className="mt-1 break-words text-[10px] text-slate-500">Instructor: {it.instructor_name}</div>}
                  </div>
                  <div className="max-w-[116px] break-words text-right font-bold tabular-nums text-slate-900">{money(it.amount)}</div>
                </div>
              ))}
            </div>
          </section>

          <section className="ml-auto w-full max-w-sm space-y-2">
            <div className="flex justify-between gap-4 text-xs"><span className="text-slate-600">Subtotal</span><span className="font-bold tabular-nums">{money(tx.original_amount ?? tx.amount)}</span></div>
            {discount > 0 && <div className="flex justify-between gap-4 text-xs text-emerald-700"><span>Discount{tx.coupon_code ? ` (${tx.coupon_code})` : ''}</span><span className="font-bold tabular-nums">− {money(discount)}</span></div>}
            <div className="flex items-center justify-between gap-4 border-t-2 border-[#0B6B50] pt-3">
              <span className="text-[11px] font-black uppercase tracking-wide text-[#073F32]">{totalLabel}</span>
              <span className="break-words text-xl font-black tabular-nums text-[#073F32]">{money(tx.amount)}</span>
            </div>
          </section>

          <section className="border-l-4 px-4 py-3" style={{ borderColor: statusMeta.accent, backgroundColor: '#F6F8F7' }}>
            <div className="mb-1 text-[9px] font-extrabold uppercase tracking-[0.14em] text-slate-600">Transaction note</div>
            <p className="break-words text-[11px] leading-relaxed text-slate-700">{confirmation}</p>
          </section>

          <footer className="border-t border-slate-200 pt-4 text-center">
            <div className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#073F32]">LearnAfrica</div>
            <p className="mt-1 text-[9px] leading-relaxed text-slate-500">This is a computer-generated payment receipt. Keep it for your records.</p>
            <p className="mt-1 break-all font-mono text-[8px] text-slate-400">{valueOrDash(tx.receipt_id)}</p>
          </footer>
        </div>
      </article>

      {confirmDelete && createPortal(
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={() => !deleting && setConfirmDelete(false)}>
          <div className="relative w-full max-w-sm rounded-2xl border border-border bg-background p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex flex-col items-center text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-destructive/10"><Trash2 className="h-7 w-7 text-destructive" /></div>
              <h2 className="mb-2 text-xl font-bold">Delete this receipt?</h2>
              <p className="mb-6 text-sm text-muted-foreground">It will be removed from your receipts. The payment record is kept for the platform’s financial history and cannot be recovered here.</p>
              <div className="flex w-full flex-col gap-3">
                <button type="button" disabled={deleting} onClick={handleDelete} className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-destructive font-semibold text-destructive-foreground transition-colors hover:bg-destructive/90 disabled:opacity-60">{deleting ? 'Deleting…' : 'Yes, delete'}</button>
                <button type="button" disabled={deleting} onClick={() => setConfirmDelete(false)} className="inline-flex h-11 w-full items-center justify-center rounded-lg border border-border bg-background font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-60">Cancel</button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
      </div>
    </>
  );
}
