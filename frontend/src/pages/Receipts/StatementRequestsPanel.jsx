import { useEffect, useState } from 'react';
import { CalendarDays, FileText, Loader2, RefreshCw, Send, CheckCircle2, Clock3, XCircle, Download, Printer, Wallet } from 'lucide-react';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { API_BASE } from '@/lib/api';
import { formatMoney } from '@/lib/money';
import { useToast } from '@/components/common/Toast';
import { drawOfficialStatementPdf, downloadPdf, printPdf } from '@/lib/pdf';

const requestFetch = (path, options = {}) => {
  const token = sessionStorage.getItem('auth_token');
  return fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) },
  });
};
const stateStyle = {
  pending: { label: 'Pending review', Icon: Clock3, cls: 'text-amber-600 bg-amber-500/10' },
  awaiting_payment: { label: 'Payment required', Icon: Clock3, cls: 'text-amber-600 bg-amber-500/10' },
  payment_failed: { label: 'Payment not completed', Icon: XCircle, cls: 'text-destructive bg-destructive/10' },
  approved: { label: 'Approved', Icon: CheckCircle2, cls: 'text-emerald-600 bg-emerald-500/10' },
  rejected: { label: 'Declined', Icon: XCircle, cls: 'text-destructive bg-destructive/10' },
};

export default function StatementRequestsPanel() {
  const { showToast } = useToast();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [opening, setOpening] = useState('');
  const [exporting, setExporting] = useState('');
  const [documents, setDocuments] = useState({});
  const [error, setError] = useState('');
  const [fee, setFee] = useState({ enabled: false, amount: 0, currency: 'GHS' });
  const [feeLoading, setFeeLoading] = useState(true);

  const load = async () => {
    setLoading(true); setError('');
    try {
      const r = await requestFetch('/api/student/statement-requests');
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Could not load requests.');
      setRequests(d.requests || []);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };
  const loadFee = async () => {
    setFeeLoading(true);
    try {
      const r = await requestFetch('/api/student/statement-request-fee');
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Could not load statement fee.');
      setFee(d);
    } catch (e) { setError(e.message); }
    finally { setFeeLoading(false); }
  };
  useEffect(() => { load(); loadFee(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (!from || !to) { showToast({ type: 'error', message: 'Choose both a start date and an end date.' }); return; }
    if (from > to) { showToast({ type: 'error', message: 'The start date must be on or before the end date.' }); return; }
    const [year, month, day] = from.split('-').map(Number);
    const maxMonthIndex = month - 1 + 3;
    const maxYear = year + Math.floor(maxMonthIndex / 12);
    const maxMonth = maxMonthIndex % 12 + 1;
    const maxDay = Math.min(day, new Date(maxYear, maxMonth, 0).getDate());
    const maxEnd = `${maxYear}-${String(maxMonth).padStart(2, '0')}-${String(maxDay).padStart(2, '0')}`;
    if (to > maxEnd) { showToast({ type: 'error', message: 'A statement request can cover a maximum of three calendar months.' }); return; }
    setSubmitting(true);
    try {
      const r = await requestFetch('/api/student/statement-requests', {
        method: 'POST', body: JSON.stringify({ start_date: from, end_date: to }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Could not submit request.');
      setFrom(''); setTo('');
      if (d.checkout_url) {
        showToast({ type: 'success', message: 'Continue to the secure payment page to complete your statement request.' });
        window.location.assign(d.checkout_url);
        return;
      }
      showToast({ type: 'success', message: d.payment_required ? 'Payment verified. Your statement request is awaiting review.' : 'Official statement request submitted.' });
      await load();
    } catch (e) { showToast({ type: 'error', message: e.message }); }
    finally { setSubmitting(false); }
  };

  const retryPayment = async (id) => {
    setSubmitting(true);
    try {
      const r = await requestFetch('/api/student/statement-requests/' + encodeURIComponent(id) + '/pay', {
        method: 'POST', body: JSON.stringify({ payment_method: 'any' }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Could not start payment.');
      if (d.checkout_url) {
        showToast({ type: 'success', message: 'Continue to the secure payment page.' });
        window.location.assign(d.checkout_url);
        return;
      }
      showToast({ type: 'success', message: 'Payment verified. Your request is awaiting review.' });
      await load();
    } catch (e) { showToast({ type: 'error', message: e.message }); }
    finally { setSubmitting(false); }
  };

  const openDocument = async (id) => {
    setOpening(id);
    try {
      const r = await requestFetch(`/api/student/statement-requests/${encodeURIComponent(id)}/document`);
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Statement is not available.');
      setDocuments(prev => ({ ...prev, [id]: d.statement }));
    } catch (e) { showToast({ type: 'error', message: e.message }); }
    finally { setOpening(''); }
  };

  return <section className="mt-7 space-y-4">
    <div>
      <h2 className="text-lg font-bold flex items-center gap-2"><FileText className="h-5 w-5 text-primary"/> Official statements</h2>
      <p className="text-sm text-muted-foreground mt-1">Request a consolidated statement for a period of up to three calendar months. Individual payments remain available under Receipts. Individual payments remain available under Receipts.</p>
    </div>
    <Card className="p-4 sm:p-5">
      <form onSubmit={submit} className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold"><CalendarDays className="h-4 w-4 text-primary"/> Reporting period</div>
        <p className="text-xs text-muted-foreground">Choose a start and end date. The maximum reporting period is three calendar months.</p>
        <div className="rounded-lg border border-border/70 bg-muted/30 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-medium">Statement service fee</span>
          <strong className="text-sm tabular-nums">{feeLoading ? 'Checking fee…' : fee.enabled ? formatMoney(fee.amount, fee.currency || 'GHS') : 'Free'}</strong>
        </div>
        <p className="text-xs text-muted-foreground">{feeLoading ? 'Loading current fee settings.' : fee.enabled ? 'This fee is paid securely to LearnAfrica. Your request enters the review queue after payment is verified.' : 'No service fee is currently required. Your request will be sent directly for review.'}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1 text-xs text-muted-foreground">From date<Input type="date" value={from} onChange={e=>setFrom(e.target.value)} max={to || undefined} required/></label>
          <label className="space-y-1 text-xs text-muted-foreground">To date<Input type="date" value={to} onChange={e=>setTo(e.target.value)} min={from || undefined} required/></label>
        </div>
        <Button type="submit" disabled={submitting || feeLoading} className="gap-2">{submitting ? <Loader2 className="h-4 w-4 animate-spin"/> : fee.enabled ? <FileText className="h-4 w-4"/> : <Send className="h-4 w-4"/>}{fee.enabled ? `Pay ${formatMoney(fee.amount, fee.currency || 'GHS')} and request statement` : 'Request official statement'}</Button>
      </form>
    </Card>
    <div className="flex items-center justify-between gap-2">
      <h3 className="font-semibold text-sm">Your requests</h3>
      <Button size="sm" variant="ghost" onClick={load} disabled={loading}><RefreshCw className={`h-4 w-4 mr-1 ${loading?'animate-spin':''}`}/>Refresh</Button>
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {loading ? <div className="py-6 text-center text-sm text-muted-foreground"><Loader2 className="inline h-4 w-4 animate-spin mr-2"/>Loading requests…</div> :
      requests.length === 0 ? <Card className="p-6 text-center text-sm text-muted-foreground">You have not requested an official statement yet.</Card> :
      <div className="space-y-3">{requests.map(item => {
        const meta = stateStyle[item.status] || stateStyle.pending; const Icon = meta.Icon; const doc = documents[item.id];
        return <Card key={item.id} className="p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0"><p className="font-semibold text-sm">{item.statement_no || 'Statement request'}</p><p className="mt-1 break-all font-mono text-[10px] text-muted-foreground">Request ID: {item.id}</p>
              <p className="text-xs text-muted-foreground mt-1">{item.start_date && item.end_date ? `${item.start_date} to ${item.end_date}`  : 'Period unavailable'} · Submitted {item.requested_at ? new Date(item.requested_at).toLocaleDateString() : '—'}</p>
            </div>
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${meta.cls}`}><Icon className="h-3.5 w-3.5"/>{meta.label}</span>
          </div>
          {item.admin_note && <p className="text-sm text-muted-foreground border-l-2 border-border pl-3">{item.admin_note}</p>}
          {(item.status === 'awaiting_payment' || item.status === 'payment_failed') && <div className="space-y-2"><p className="text-xs text-muted-foreground">Your statement request will be sent for review once the service fee is successfully paid.</p><Button size="sm" disabled={submitting} onClick={()=>retryPayment(item.id)}><Wallet className="h-4 w-4 mr-1"/>Complete payment · {formatMoney(item.fee_amount || 0,item.fee_currency || 'GHS')}</Button></div>}
          {item.status === 'approved' && <Button size="sm" variant="outline" disabled={opening===item.id} onClick={()=>openDocument(item.id)}>{opening===item.id?<Loader2 className="h-4 w-4 animate-spin mr-1"/>:<FileText className="h-4 w-4 mr-1"/>}{doc?'Refresh statement':'View official statement'}</Button>}
          {doc && <div className="rounded-lg bg-muted/40 p-3 space-y-2">
            <div className="flex flex-wrap justify-between gap-2"><strong className="text-sm">Official payment statement</strong><span className="font-mono text-xs">{doc.statement_no}</span></div>
            <p className="text-xs text-muted-foreground">{doc.student?.name} · {doc.student?.email}</p>
            <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={!!exporting} onClick={async()=>{setExporting(item.id+'-download');try{const pdf=await drawOfficialStatementPdf(doc);downloadPdf(pdf,`learnafrica-official-statement-${doc.statement_no||item.id}.pdf`);}catch(e){showToast({type:'error',message:'Could not create the official statement PDF.'});}finally{setExporting('');}}}>{exporting===item.id+'-download'?<Loader2 className="h-4 w-4 animate-spin mr-1"/>:<Download className="h-4 w-4 mr-1"/>}Download PDF</Button><Button size="sm" variant="outline" disabled={!!exporting} onClick={async()=>{setExporting(item.id+'-print');try{const pdf=await drawOfficialStatementPdf(doc);printPdf(pdf);}catch(e){showToast({type:'error',message:'Could not prepare the statement for printing.'});}finally{setExporting('');}}}>{exporting===item.id+'-print'?<Loader2 className="h-4 w-4 animate-spin mr-1"/>:<Printer className="h-4 w-4 mr-1"/>}Print</Button></div>
            <div className="divide-y divide-border">{(doc.transactions||[]).map(tx=><div key={tx.id} className="py-2 flex justify-between gap-3 text-xs"><span className="min-w-0"><span className="block font-medium break-words">{tx.course_title || tx.type}</span><span className="text-muted-foreground">{tx.created_at ? new Date(tx.created_at).toLocaleDateString() : '—'} · {tx.status}</span>{(tx.receipt_id||tx.provider_ref)&&<span className="block break-all font-mono text-[10px] text-muted-foreground">{tx.receipt_id||tx.provider_ref}</span>}</span><strong className="shrink-0 tabular-nums">{formatMoney(tx.amount,tx.currency||'GHS')}</strong></div>)}</div>
            <div className="border-t border-border pt-2 text-sm font-bold">{Object.entries(doc.totals_successful||{}).map(([currency,amount])=><p key={currency}>Successful payments: {formatMoney(amount,currency)}</p>)}</div>
            <div className="space-y-1 text-[11px] text-muted-foreground">{Object.entries(doc.totals_by_status||{}).filter(([status])=>status!=='success').map(([status,totals])=>Object.entries(totals||{}).map(([currency,amount])=><p key={status+currency}>{status[0].toUpperCase()+status.slice(1)} total: {formatMoney(amount,currency)}</p>))}<p>Successful-payment totals include only verified successful transactions.</p></div>
          </div>}
        </Card>;
      })}</div>}
  </section>;
}
