import { useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { BrandedSelect } from '@/components/common/BrandedSelect';
import { BrandedDatePicker } from '@/components/common/BrandedDatePicker';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  Receipt as ReceiptIcon, Filter, Search, CheckCircle2, XCircle, Clock,
  AlertCircle, RotateCcw, ChevronRight, Wallet, Trash2, Loader2, FileText,
} from 'lucide-react';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Input, Label } from '@/components/common/Input';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/Toast';
import { API_BASE } from '@/lib/api';
import { formatMoney } from '@/lib/money';
import { cn } from '@/lib/utils';
import StatementRequestsPanel from './StatementRequestsPanel';

// ── helpers ────────────────────────────────────────────────────────────────
const authedFetch = (url, opts = {}) => {
  const token = sessionStorage.getItem('auth_token');
  return fetch(`${API_BASE}${url}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(opts.headers || {}),
    },
  });
};

const formatDate = (s) => {
  if (!s) return '—';
  try {
    return new Date(s).toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch { return String(s); }
};

// One place that maps a status to its icon, colour and wording — the same
// vocabulary the statement page and PDF use, so nothing disagrees.
const STATUS = {
  success:  { icon: CheckCircle2, label: 'Successful', ring: 'bg-success/10 text-success',           dot: 'bg-success' },
  pending:  { icon: Clock,        label: 'Pending',    ring: 'bg-warning/10 text-warning',           dot: 'bg-warning' },
  failed:   { icon: XCircle,      label: 'Failed',     ring: 'bg-destructive/10 text-destructive',   dot: 'bg-destructive' },
  refunded: { icon: RotateCcw,    label: 'Refunded',   ring: 'bg-muted text-muted-foreground',       dot: 'bg-muted-foreground' },
};
const statusMeta = (s) => STATUS[String(s || '').toLowerCase()] || STATUS.pending;

function StatusAvatar({ status }) {
  const m = statusMeta(status);
  const Icon = m.icon;
  return (
    <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full', m.ring)}>
      <Icon className="h-5 w-5" />
    </span>
  );
}

function StatusChip({ status }) {
  const m = statusMeta(status);
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-3xs font-bold uppercase tracking-wide', m.ring)}>
      <span className={cn('h-1.5 w-1.5 rounded-full', m.dot)} /> {m.label}
    </span>
  );
}

// ── Page ───────────────────────────────────────────────────────────────────
export default function ReceiptsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';
  const isStudent = user?.role === 'student';
  const [activeTab, setActiveTab] = useState('receipts');

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null); // { id, label }
  const [deletingId, setDeletingId] = useState(null);
  const [showHidden, setShowHidden] = useState(false);
  const [restoringId, setRestoringId] = useState(null);
  const [filters, setFilters] = useState({
    date_from: '', date_to: '', status: '', type: '', search: '',
  });

  const loadRows = () => {
    setLoading(true); setError('');
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v && k !== 'search') params.set(k, v);
    });
    if (isStudent && showHidden) params.set('include_hidden', '1');
    authedFetch(`/api/transactions?${params.toString()}`)
      .then(r => r.json())
      .then(d => {
        setRows(d.transactions || []);
        if (d.error) setError(d.error);
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadRows(); /* eslint-disable-next-line */ }, [filters.date_from, filters.date_to, filters.status, filters.type, showHidden]);

  // Keep the latest filter-aware loader available to the socket callback.
  const loadRowsRef = useRef(loadRows);
  useEffect(() => { loadRowsRef.current = loadRows; }, [loadRows]);

  // A receipt can be hidden from another signed-in session. The server
  // broadcasts a data-free event; every open receipt list reloads through its
  // normal authenticated endpoint, so each account still sees only its own
  // permitted records.
  useEffect(() => {
    const token = sessionStorage.getItem('auth_token');
    if (!token) return undefined;
    const socket = io(API_BASE || window.location.origin, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });
    const refresh = () => loadRowsRef.current();
    socket.on('statement_deleted', refresh);
    socket.on('statement_restored', refresh);
    return () => {
      socket.off('statement_deleted', refresh);
      socket.off('statement_restored', refresh);
      socket.disconnect();
    };
  }, []);

  // Soft-delete from the list. Guarded against rapid/repeated taps and the
  // list is refreshed from the server on success.
  const handleDelete = async () => {
    if (!confirmDelete || deletingId) return;
    const { id } = confirmDelete;
    setDeletingId(id);
    try {
      const res = await authedFetch(`/api/transactions/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Could not hide this receipt.');
      }
      showToast({ type: 'success', message: 'Receipt hidden.' });
      // Remove the deleted item immediately; a failed refresh must not leave
      // the stale row visible until the next full page reload.
      setRows(prev => prev.filter(row => String(row.id) !== String(id)));
      setConfirmDelete(null);
      loadRows();
    } catch (e) {
      showToast({ type: 'error', message: e.message || 'Could not hide this receipt.' });
      setConfirmDelete(null);
    } finally {
      setDeletingId(null);
    }
  };

  const handleRestore = async (id) => {
    if (restoringId) return;
    setRestoringId(id);
    try {
      const res = await authedFetch(`/api/transactions/${encodeURIComponent(id)}/restore`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not restore this receipt.');
      showToast({ type: 'success', message: 'Receipt restored.' });
      loadRows();
    } catch (e) {
      showToast({ type: 'error', message: e.message || 'Could not restore this receipt.' });
    } finally {
      setRestoringId(null);
    }
  };
  // Client-side search across the visible fields.
  const filtered = useMemo(() => {
    const s = filters.search.trim().toLowerCase();
    if (!s) return rows;
    return rows.filter(r =>
      String(r.receipt_id || '').toLowerCase().includes(s) ||
      String(r.provider_ref || '').toLowerCase().includes(s) ||
      (r.user_name  || '').toLowerCase().includes(s) ||
      (r.user_email || '').toLowerCase().includes(s) ||
      (r.course_title || '').toLowerCase().includes(s)
    );
  }, [rows, filters.search]);

  // A small, honest summary derived from the rows on screen. Only confirmed
  // purchases count toward "paid"; nothing is invented.
  const summary = useMemo(() => {
    const purchases = rows.filter(r => r.type !== 'payout');
    const paid = purchases
      .filter(r => String(r.status).toLowerCase() === 'success')
      .reduce((sum, r) => sum + Number(r.amount || 0), 0);
    const currency = purchases.find(r => r.currency)?.currency || 'GHS';
    return { count: purchases.length, paid, currency };
  }, [rows]);

  const activeFilters = filters.status || filters.type || filters.date_from || filters.date_to;

  return (
    <div className="container mx-auto w-full max-w-5xl px-3 py-5 sm:px-4 sm:py-8">
      {/* Header */}
      <div className="mb-4 sm:mb-5">
        <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
          <ReceiptIcon className="h-6 w-6 text-primary" /> {isAdmin ? 'Transactions' : 'Receipts'}
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          {isAdmin
            ? 'Every payment and payout on the platform.'
            : 'View an individual payment receipt, download or print it.'}
        </p>
      </div>

      {isStudent && (
        <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl border border-border bg-muted/40 p-1.5" role="tablist" aria-label="Payment documents">
          <button type="button" role="tab" aria-selected={activeTab === 'receipts'}
            onClick={() => setActiveTab('receipts')}
            className={cn('flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors', activeTab === 'receipts' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
            <ReceiptIcon className="h-4 w-4" /> Receipts
          </button>
          <button type="button" role="tab" aria-selected={activeTab === 'statement'}
            onClick={() => setActiveTab('statement')}
            className={cn('flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors', activeTab === 'statement' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
            <FileText className="h-4 w-4" /> Request Statement
          </button>
        </div>
      )}

      {(!isStudent || activeTab === 'receipts') && (
        <>
      {/* Summary strip — mirrors the balance/usage header of a mobile-money app */}
      <Card className="mb-4 overflow-hidden">
        <div className="bg-gradient-to-br from-primary to-primary/80 px-4 py-3 sm:px-5 sm:py-4 text-primary-foreground">
          <div className="flex items-center gap-2 text-3xs font-bold uppercase tracking-wider text-primary-foreground/80">
            <Wallet className="h-3.5 w-3.5" /> Total paid
          </div>
          <div className="mt-1 text-xl sm:text-2xl font-bold tabular-nums">
            {formatMoney(summary.paid, summary.currency)}
          </div>
          <div className="mt-0.5 text-2xs text-primary-foreground/80">
            {summary.count} {summary.count === 1 ? 'transaction' : 'transactions'}
          </div>
        </div>
      </Card>

      {isStudent && (
        <div className="mb-3 flex justify-end">
          <Button type="button" variant="outline" size="sm" onClick={() => setShowHidden(value => !value)} className="gap-1.5 text-xs">
            <RotateCcw className="h-3.5 w-3.5" /> {showHidden ? 'Back to visible receipts' : 'View hidden receipts'}
          </Button>
        </div>
      )}
      {/* Filters */}
      <Card className="p-2.5 sm:p-3 mb-4 space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search by receipt, reference, course or name…"
            value={filters.search}
            onChange={e => setFilters(f => ({ ...f, search: e.target.value }))}
            className="pl-9 h-10 text-sm" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="space-y-1">
            <Label className="text-3xs uppercase font-bold">From</Label>
            <BrandedDatePicker value={filters.date_from}
              onChange={e => setFilters(f => ({ ...f, date_from: e.target.value }))}
              className="h-9 text-xs" />
          </div>
          <div className="space-y-1">
            <Label className="text-3xs uppercase font-bold">To</Label>
            <BrandedDatePicker value={filters.date_to}
              onChange={e => setFilters(f => ({ ...f, date_to: e.target.value }))}
              className="h-9 text-xs" />
          </div>
          <div className="space-y-1">
            <Label className="text-3xs uppercase font-bold">Status</Label>
            <BrandedSelect value={filters.status}
              onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}
              className="w-full h-9 rounded-lg border border-input bg-background px-2 text-xs outline-none">
              <option value="">All</option>
              <option value="success">Successful</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
              <option value="refunded">Refunded</option>
            </BrandedSelect>
          </div>
          <div className="space-y-1">
            <Label className="text-3xs uppercase font-bold">Type</Label>
            <BrandedSelect value={filters.type}
              onChange={e => setFilters(f => ({ ...f, type: e.target.value }))}
              className="w-full h-9 rounded-lg border border-input bg-background px-2 text-xs outline-none">
              <option value="">All</option>
              <option value="purchase">Course purchase</option>
              <option value="quiz_extra_attempt">Extra quiz attempt</option>
              <option value="payout">Payout</option>
            </BrandedSelect>
          </div>
        </div>
        {activeFilters && (
          <div className="flex justify-end">
            <Button variant="ghost" size="sm" className="gap-1.5 text-xs"
              onClick={() => setFilters(f => ({ ...f, date_from: '', date_to: '', status: '', type: '' }))}>
              <Filter className="h-3.5 w-3.5" /> Clear filters
            </Button>
          </div>
        )}
      </Card>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-sm text-destructive flex items-center gap-2">
          <AlertCircle className="h-4 w-4" /> {error}
        </div>
      )}

      {/* Receipts list — a tappable ledger, not a dense table */}
      <div className="space-y-2">
        {loading ? (
          <Card className="py-10 text-center text-sm text-muted-foreground">Loading…</Card>
        ) : filtered.length === 0 ? (
          <Card className="py-12 text-center text-sm text-muted-foreground">
            <ReceiptIcon className="h-10 w-10 mx-auto mb-2 opacity-30" />
            {showHidden ? 'No hidden receipts.' : 'No receipts yet.'}
          </Card>
        ) : filtered.map(t => {
          const isPayout = t.type === 'payout';
          const payerName = isAdmin ? (t.user_name || t.user_email || '') : (t.user_name || '');
          return (
            <article
              key={t.id}
              className="relative overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-primary/30 hover:bg-muted/20 focus-within:ring-2 focus-within:ring-primary/30"
            >
              <Link
                to={`/receipts/${t.id}`}
                className="block p-3 pr-12 text-left focus:outline-none sm:p-4 sm:pr-14"
              >
                <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <StatusAvatar status={t.status} />
                    <div className="min-w-0 flex-1">
                      {!isPayout && payerName && (
                        <p className="mb-1 break-words text-sm font-bold text-foreground">
                          {isAdmin ? 'Paid by' : 'Student'}: {payerName}
                        </p>
                      )}
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <span className="min-w-0 break-words text-sm font-semibold leading-snug text-foreground sm:text-base">
                          {t.course_title || (isPayout ? 'Payout' : 'Course purchase')}
                        </span>
                        {isPayout && (
                          <span className="shrink-0 rounded bg-blue-500/10 px-1.5 py-0.5 text-3xs font-bold uppercase text-blue-500">Payout</span>
                        )}
                      </div>
                      <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                        <span>Payment date: {formatDate(t.created_at)}</span>
                        {t.receipt_id && (
                          <span className="min-w-0 break-all font-mono text-[10px] sm:text-xs">{t.receipt_id}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t border-border/70 pt-2 sm:min-w-[190px] sm:justify-end sm:border-0 sm:pt-0">
                    <StatusChip status={t.status} />
                    <span className={cn(
                      'shrink-0 text-base font-bold tabular-nums sm:min-w-[112px] sm:text-right sm:text-lg',
                      isPayout ? 'text-blue-500' : 'text-foreground'
                    )}>
                      {isPayout ? '+' : ''}{formatMoney(t.amount, t.currency)}
                    </span>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-end border-t border-border/70 pt-2 text-xs font-semibold text-primary">
                  <span>View Receipt</span>
                  <ChevronRight className="ml-1 h-4 w-4" />
                </div>
              </Link>
              {(isStudent && showHidden) || (isAdmin && t.is_hidden) ? (
                <button
                  type="button"
                  aria-label="Restore receipt"
                  title="Restore receipt"
                  disabled={restoringId === t.id}
                  onClick={() => handleRestore(t.id)}
                  className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-lg text-primary transition-colors hover:bg-primary/10 disabled:opacity-50 sm:right-3 sm:top-1/2 sm:-translate-y-1/2"
                >
                  {restoringId === t.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
                </button>
              ) : isStudent ? (
                <button
                  type="button"
                  aria-label="Hide receipt"
                  title="Hide receipt"
                  disabled={deletingId === t.id}
                  onClick={() => setConfirmDelete({ id: t.id, label: t.course_title || t.receipt_id })}
                  className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-50 sm:right-3 sm:top-1/2 sm:-translate-y-1/2"
                >
                  {deletingId === t.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                </button>
              ) : null}
            </article>
          );
        })}
      </div>

      {!loading && filtered.length > 0 && (
        <p className="text-xs text-muted-foreground mt-3 text-center">
          {filtered.length} of {rows.length} {rows.length === 1 ? 'receipt' : 'receipts'}
        </p>
      )}

      </>
      )}

      {isStudent && activeTab === 'statement' && <StatementRequestsPanel />}

      {confirmDelete && createPortal(
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => !deletingId && setConfirmDelete(null)}
        >
          <div
            className="relative w-full max-w-sm rounded-2xl bg-background border border-border shadow-2xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col items-center text-center">
              <div className="h-14 w-14 rounded-full bg-destructive/10 flex items-center justify-center mb-4">
                <Trash2 className="h-7 w-7 text-destructive" />
              </div>
              <h2 className="text-xl font-bold mb-2">Hide this receipt?</h2>
              <p className="text-sm text-muted-foreground mb-6">
                {confirmDelete.label ? <><span className="font-medium text-foreground">{confirmDelete.label}</span> will be removed from your receipts. </> : null}
                The payment record is kept for the platform&apos;s financial history.
              </p>
              <div className="flex flex-col w-full gap-3">
                <button
                  type="button"
                  disabled={!!deletingId}
                  onClick={handleDelete}
                  className="w-full h-11 inline-flex items-center justify-center rounded-lg bg-destructive text-destructive-foreground font-semibold hover:bg-destructive/90 disabled:opacity-60 transition-colors"
                >
                  {deletingId ? 'Hiding…' : 'Yes, hide receipt'}
                </button>
                <button
                  type="button"
                  disabled={!!deletingId}
                  onClick={() => setConfirmDelete(null)}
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
