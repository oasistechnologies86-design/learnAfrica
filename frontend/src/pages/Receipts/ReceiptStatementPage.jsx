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
  success:  { icon: CheckCircle2, label: 'PAYMENT SUCCESSFUL', tone: 'border-primary/30 bg-primary/10 text-primary' },
  pending:  { icon: Clock, label: 'PAYMENT PENDING', tone: 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300' },
  failed:   { icon: XCircle, label: 'PAYMENT FAILED', tone: 'border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300' },
  refunded: { icon: RotateCcw, label: 'PAYMENT REFUNDED', tone: 'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-300' },
};
const fmtDate = (s) => {
  if (!s) return '—';
  try { return new Date(s).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }); }
  catch { return String(s); }
};
const valueOrDash = (v) => v === null || v === undefined || v === '' ? '—' : String(v);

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
    setBusy(mode);
    try {
      const doc = await drawReceiptElementPdf(receiptRef.current);
      if (mode === 'print') {
        // Match the certificate's proven flow: finish generating the PDF,
        // then let printPdf open its viewer (or use its mobile fallback).
        printPdf(doc);
      } else {
        downloadPdf(doc, 'learnafrica-receipt-' + (tx.receipt_id || tid) + '.pdf');
        showToast({ type: 'success', message: 'Receipt downloaded as a PDF.' });
      }
    } catch (e) {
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

  const receiptRow = (label, value, options = {}) => (
    <div className="grid grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)] items-start gap-3 border-b border-border px-0 py-2.5 text-[13px] sm:gap-5">
      <div className="min-w-0 text-muted-foreground">{label}</div>
      <div className={cn("min-w-0 break-words font-medium leading-relaxed text-foreground", options.mono && "font-mono text-[11px] sm:text-xs")}>
        {options.status ? <span className={cn("inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold tracking-wide", statusMeta.tone)}><StatusIcon className="h-3.5 w-3.5 shrink-0" />{value}</span> : valueOrDash(value)}
        {options.copyValue ? (
          <button type="button" onClick={() => copyValue(options.copyValue, label)} aria-label={`Copy ${label}`}
            className="print:hidden ml-2 inline-flex min-h-7 items-center gap-1 rounded-md px-2 text-[10px] font-semibold text-primary hover:bg-primary/10">
            {copiedField === label ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            {copiedField === label ? 'Copied' : 'Copy'}
          </button>
        ) : null}
      </div>
    </div>
  );

  return (
    <>
      <style>{`
        @page { size: A4 portrait; margin: 8mm; }
        @media print {
          html, body { background: #fff !important; margin: 0 !important; padding: 0 !important; }
          body * { visibility: hidden !important; }
          .receipt-print-root, .receipt-print-root * { visibility: visible !important; }
          .receipt-print-root { position: static !important; display: block !important; inset: auto !important; box-sizing: border-box !important; width: 100% !important; max-width: none !important; margin: 0 !important; padding: 0 !important; overflow: visible !important; }
          .receipt-print-root article { display: block !important; box-sizing: border-box !important; width: 100% !important; min-width: 0 !important; max-width: none !important; margin: 0 !important; padding: 0 !important; overflow: visible !important; box-shadow: none !important; ring: 0 !important; }
          .receipt-print-root article > div { box-sizing: border-box !important; width: 100% !important; max-width: 100% !important; overflow: visible !important; }
          .receipt-print-root article header { print-color-adjust: exact; -webkit-print-color-adjust: exact; background: var(--primary) !important; }
          .receipt-print-root article { break-inside: avoid; page-break-inside: avoid; font-size: 10px !important; }
          .receipt-print-root article header { border-radius: 0 !important; padding-top: 10px !important; padding-bottom: 10px !important; }
          .receipt-print-root article section { break-inside: avoid; page-break-inside: avoid; }
          .receipt-print-root article footer { break-inside: avoid; page-break-inside: avoid; }
          .receipt-print-root button { display: none !important; }
          .receipt-print-root article > div { padding: 10px 14px !important; }
          .receipt-print-root article footer { margin-top: 10px !important; padding-top: 8px !important; }
          .receipt-print-root article .py-3 { padding-top: 5px !important; padding-bottom: 5px !important; }
          .receipt-print-root article .mt-5 { margin-top: 8px !important; }
          .receipt-print-root article .mt-7 { margin-top: 10px !important; }
        }
      `}</style>
      <div className="receipt-print-root mx-auto box-border min-w-0 w-full max-w-[100vw] overflow-x-clip px-3 py-4 sm:max-w-5xl sm:px-5 sm:py-7" style={{ width: "100%", maxWidth: "100vw", overflowX: "clip" }}>
      <div className="mb-5 flex flex-col gap-3 print:hidden sm:flex-row sm:items-center sm:justify-between">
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
      <article ref={receiptRef} className="la-receipt mx-auto box-border w-full max-w-[640px] overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-lg"
        style={{ fontFamily: "Arial, Helvetica, sans-serif" }}>
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 bg-primary px-4 py-5 text-primary-foreground sm:grid-cols-[1fr_auto_1fr] sm:px-8 sm:py-7">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Logo size={38} className="shrink-0 overflow-hidden rounded-full bg-white p-1 sm:h-[42px] sm:w-[42px]" />
            <div className="min-w-0">
              <div className="truncate text-[13px] font-bold sm:text-[15px]">LearnAfrica</div>
              <div className="hidden text-[9px] text-white/75 sm:block">Learning • Progress • Opportunity</div>
            </div>
          </div>
          <div className="text-right sm:col-start-2 sm:text-center">
            <div className="text-[23px] font-normal tracking-tight sm:text-[29px]">Receipt</div>
            <div className="mt-1 text-[9px] text-white/75 sm:text-[10px]">Official transaction document</div>
          </div>
          <div aria-hidden="true" className="hidden sm:block" />
        </header>

        <div className="px-5 pb-7 pt-7 sm:px-9 sm:pb-9">
          <div className="mb-5 text-center">
            <h1 className="text-[19px] font-bold leading-snug text-foreground">
              {isExtraAttempt ? 'Additional Quiz Attempt' : (items[0]?.title || tx.course_title || 'Course Payment')}
            </h1>
            <p className="mt-2 text-[14px] text-muted-foreground">{fmtDate(tx.created_at)}</p>
          </div>

          <div className="border-t border-border">
            {receiptRow('Receipt number', tx.receipt_id, { copyValue: tx.receipt_id })}
            {receiptRow('Status', statusMeta.label, { status: true })}
            {receiptRow('Amount on transaction', money(tx.amount))}
            {receiptRow('Currency', cur)}
            {receiptRow('Payment date', fmtDate(tx.created_at))}
          </div>

          <div className="mt-2 border-t border-slate-200 border-border">
            <div className="py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">Payer information</div>
            {receiptRow('Full name', tx.buyer?.name || 'Name not available')}
            {receiptRow('Student account / email', tx.buyer?.email)}
            {buyerPhone && receiptRow('Contact number', buyerPhone)}
            {receiptRow('Payment provider', tx.provider)}
          </div>

          <div className="mt-2 border-t border-slate-200 dark:border-slate-700">
            <div className="py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">Payment particulars</div>
            {receiptRow('LearnAfrica selection', formatPaymentMethod(tx.learner_payment_method || tx.payment_method))}
            {tx.provider_payment_method && receiptRow('Paid through', formatPaymentMethod(tx.provider_payment_method))}
            {receiptRow('Transaction reference', tx.reference || tx.provider_ref, { mono: true, copyValue: tx.reference || tx.provider_ref })}
          </div>

          <div className="mt-2 border-t border-slate-200 dark:border-slate-700">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-3 text-[11px] font-bold uppercase tracking-[0.1em] text-slate-500 dark:text-slate-400">
              <span>Description</span><span className="text-right">Amount ({cur})</span>
            </div>
            {items.map((it, i) => (
              <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 border-t border-slate-200 py-3 text-[13px] dark:border-slate-700">
                <div className="min-w-0 break-words font-medium">{it.title || (isExtraAttempt ? 'Additional quiz attempt' : 'Course purchase')}
                  {it.instructor_name && <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Instructor: {it.instructor_name}</div>}
                </div>
                <div className="max-w-[125px] break-words text-right font-medium tabular-nums">{money(it.amount)}</div>
              </div>
            ))}
          </div>

          <div className="mt-1 border-t border-slate-200 dark:border-slate-700">
            {receiptRow('Subtotal', money(tx.original_amount ?? tx.amount))}
            {discount > 0 && receiptRow(tx.coupon_code ? `Discount (${tx.coupon_code})` : 'Discount', money(discount))}
            <div className="grid grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)] items-center gap-3 border-b-2 border-slate-300 py-4 text-[14px] font-bold dark:border-slate-600">
              <span className="text-muted-foreground">{totalLabel}</span>
              <span className="break-words text-foreground">{money(tx.amount)}</span>
            </div>
          </div>

          <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-700">
            <div className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">Transaction note</div>
            <p className="break-words text-[12px] leading-relaxed text-muted-foreground">{confirmation}</p>
          </div>

          <footer className="mt-7 border-t border-slate-200 pt-4 text-center dark:border-slate-700">
            <div className="text-[13px] font-bold text-slate-800 dark:text-slate-100">LearnAfrica</div>
            <p className="mt-1 text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">This is a computer-generated payment receipt. Keep it for your records.</p>
            <p className="mt-1 break-all font-mono text-[9px] text-slate-400">{valueOrDash(tx.receipt_id)}</p>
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
