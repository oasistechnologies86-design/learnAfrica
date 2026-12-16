import { useEffect, useMemo, useState } from 'react';
import { drawOfficialStatementPdf, downloadPdf } from '@/lib/pdf';
import { formatMoney } from '@/lib/money';
import { CheckCircle2, Clock3, FileText, Loader2, RefreshCw, Search, XCircle } from 'lucide-react';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { API_BASE } from '@/lib/api';
import { useToast } from '@/components/common/Toast';

const api = async (path, options={}) => {
  const token=sessionStorage.getItem('auth_token');
  const r=await fetch(`${API_BASE}${path}`,{...options,headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{}),...(options.headers||{})}});
  const d=await r.json().catch(()=>({}));
  if(!r.ok) throw new Error(d.error||'Request failed.');
  return d;
};
export default function AdminStatementRequestsTab(){
  const {showToast}=useToast();
  const [rows,setRows]=useState([]);
  const [loading,setLoading]=useState(true);
  const [search,setSearch]=useState('');
  const [filter,setFilter]=useState('pending');
  const [notes,setNotes]=useState({});
  const [previews,setPreviews]=useState({});
  const [previewBusy,setPreviewBusy]=useState('');
  const [busy,setBusy]=useState('');
  const [error,setError]=useState('');
  const [feeEnabled,setFeeEnabled]=useState(false);
  const [feeAmount,setFeeAmount]=useState('0');
  const [feeLoading,setFeeLoading]=useState(true);
  const [feeSaving,setFeeSaving]=useState(false);
  const [exporting,setExporting]=useState('');
  const load=async()=>{setLoading(true);setError('');try{const d=await api('/api/admin/statement-requests');setRows(d.requests||[]);}catch(e){setError(e.message);}finally{setLoading(false);}};
  useEffect(()=>{load();loadFee();},[]);
  const visible=useMemo(()=>rows.filter(r=>(filter==='all'||r.status===filter)&&[r.student_name,r.student_email,r.id,r.statement_no].some(v=>String(v||'').toLowerCase().includes(search.toLowerCase()))),[rows,filter,search]);
  const loadFee=async()=>{setFeeLoading(true);try{const d=await api('/api/admin/statement-request-fee');setFeeEnabled(!!d.enabled);setFeeAmount(String(d.configured_amount ?? d.amount ?? 0));}catch(e){setError(e.message);}finally{setFeeLoading(false);}};
  const saveFee=async()=>{const amount=Number(feeAmount);if(!Number.isFinite(amount)||amount<0){showToast({type:'error',message:'Enter a valid fee amount.'});return;}if(feeEnabled&&amount<=0){showToast({type:'error',message:'Enter an amount greater than zero or turn the fee off.'});return;}setFeeSaving(true);try{await api('/api/admin/statement-request-fee',{method:'PUT',body:JSON.stringify({enabled:feeEnabled,amount})});showToast({type:'success',message:feeEnabled?'Statement service fee saved.':'Statement requests are now free.'});await loadFee();}catch(e){showToast({type:'error',message:e.message});}finally{setFeeSaving(false);}};
  const inspect=async(row)=>{setPreviewBusy(row.id);try{const d=await api(`/api/admin/statement-requests/${encodeURIComponent(row.id)}/preview`);setPreviews(v=>({...v,[row.id]:d}));}catch(e){showToast({type:'error',message:e.message});}finally{setPreviewBusy('');}};
  const review=async(row,status)=>{const note=(notes[row.id]||'').trim();setBusy(row.id);try{await api(`/api/admin/statement-requests/${encodeURIComponent(row.id)}/review`,{method:'POST',body:JSON.stringify({status,admin_note:note})});showToast({type:'success',message:`Statement request ${status}.`});await load();}catch(e){showToast({type:'error',message:e.message});}finally{setBusy('');}};
  return <div className="space-y-4">
    <div><h2 className="text-lg font-bold flex items-center gap-2"><FileText className="h-5 w-5 text-primary"/> Statement Requests</h2><p className="text-sm text-muted-foreground mt-1">Review requests for official student payment statements. Approval uses recorded transactions and does not change payment or enrollment records.</p></div>
    <Card className="p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold text-sm">Statement service fee</h3><p className="text-xs text-muted-foreground mt-1">Set a fixed GHS fee or make official statements free.</p></div><span className="text-xs font-semibold rounded-full px-2.5 py-1 bg-muted">{feeLoading?'Loading':feeEnabled?'Fee enabled':'No fee'}</span></div>
      <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary" checked={feeEnabled} onChange={e=>setFeeEnabled(e.target.checked)} disabled={feeLoading||feeSaving}/><span><strong>Charge students for official statements</strong><span className="block text-xs text-muted-foreground mt-0.5">When switched off, new requests go straight to the admin review queue without payment.</span></span></label>
      <div className="max-w-xs space-y-1"><label className="text-xs font-medium text-muted-foreground" htmlFor="statement-fee-amount">Fee amount (GHS)</label><Input id="statement-fee-amount" type="number" min="0" max="10000" step="0.01" value={feeAmount} onChange={e=>setFeeAmount(e.target.value)} disabled={feeLoading||feeSaving||!feeEnabled} placeholder="0.00"/></div>
      <p className="text-xs text-muted-foreground">Paid service fees are recorded as LearnAfrica platform revenue and collected through the connected Paystack merchant account. They are not assigned to instructors or included in course revenue splits. Paystack processing charges may apply.</p>
      <div><Button size="sm" onClick={saveFee} disabled={feeLoading||feeSaving}>{feeSaving?<Loader2 className="h-4 w-4 animate-spin mr-1"/>:<CheckCircle2 className="h-4 w-4 mr-1"/>}Save fee settings</Button></div>
    </Card>
    <div className="flex flex-col sm:flex-row gap-2">
      <div className="relative flex-1"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"/><Input className="pl-9" placeholder="Search student, email or request ID" value={search} onChange={e=>setSearch(e.target.value)}/></div>
      <select aria-label="Filter statement requests" className="h-10 rounded-md border border-border bg-background px-3 text-sm" value={filter} onChange={e=>setFilter(e.target.value)}><option value="pending">Pending review</option><option value="awaiting_payment">Awaiting payment</option><option value="payment_failed">Payment failed</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="all">All requests</option></select>
      <Button variant="outline" onClick={load} disabled={loading}><RefreshCw className={`h-4 w-4 mr-1 ${loading?'animate-spin':''}`}/>Refresh</Button>
    </div>
    {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
    {loading?<div className="py-10 text-center text-sm text-muted-foreground"><Loader2 className="inline h-4 w-4 animate-spin mr-2"/>Loading requests…</div>:visible.length===0?<Card className="p-8 text-center text-sm text-muted-foreground">No matching statement requests.</Card>:
      <div className="space-y-3">{visible.map(row=><Card key={row.id} className="p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap justify-between gap-2"><div className="min-w-0"><p className="font-semibold break-words">{row.student_name||'Student account'}</p><p className="text-xs text-muted-foreground break-all">{row.student_email||row.user_id}</p></div><span className="text-xs rounded-full px-2.5 py-1 bg-muted font-semibold">{row.status}</span></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs"><p><span className="text-muted-foreground">Period:</span> {row.start_date&&row.end_date?`${row.start_date} to ${row.end_date}`:'Invalid legacy all-time request'}</p><p><span className="text-muted-foreground">Service fee:</span> {Number(row.fee_amount||0)>0?Number(row.fee_amount).toFixed(2)+' '+(row.fee_currency||'GHS'):'Free'}</p><p><span className="text-muted-foreground">Fee payment:</span> {row.fee_paid_at?'Verified':'Not paid / not required'}</p><p><span className="text-muted-foreground">Requested:</span> {row.requested_at?new Date(row.requested_at).toLocaleString():'—'}</p><p className="sm:col-span-2 break-all"><span className="text-muted-foreground">Request ID:</span> <span className="font-mono">{row.id}</span></p>{row.statement_no&&<p className="sm:col-span-2"><span className="text-muted-foreground">Statement number:</span> {row.statement_no}</p>}{row.reviewed_at&&<p><span className="text-muted-foreground">Reviewed:</span> {new Date(row.reviewed_at).toLocaleString()}</p>}{row.reviewed_by&&<p><span className="text-muted-foreground">Reviewed by:</span> <span className="font-mono">{row.reviewed_by}</span></p>}</div>
        <div><Button size="sm" variant="outline" disabled={previewBusy===row.id} onClick={()=>inspect(row)}>{previewBusy===row.id?<Loader2 className="h-4 w-4 animate-spin mr-1"/>:<FileText className="h-4 w-4 mr-1"/>}{previews[row.id]?'Refresh payment records':'Inspect payment records'}</Button></div>
        {previews[row.id]&&<div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-muted-foreground">Preview totals are calculated from recorded transactions.</span><Button size="sm" variant="outline" disabled={!!exporting} onClick={async()=>{setExporting(row.id);try{const preview=previews[row.id];const request=preview.request||{};const transactions=preview.transactions||[];const totals={};const byStatus={};transactions.forEach(tx=>{const currency=tx.currency||'GHS';const amount=Number(tx.amount||0);const status=String(tx.status||'unknown').toLowerCase();byStatus[status]??={};byStatus[status][currency]=(byStatus[status][currency]||0)+amount;if(status==='success')totals[currency]=(totals[currency]||0)+amount;});const pdf=await drawOfficialStatementPdf({statement_no:request.statement_no||'ADMIN-PREVIEW',generated_at:new Date().toISOString(),start_date:request.start_date,end_date:request.end_date,student:{name:request.student_name,email:request.student_email},transactions,totals_successful:totals,totals_by_status:byStatus});downloadPdf(pdf,`learnafrica-statement-preview-${row.id}.pdf`);}catch(e){showToast({type:'error',message:'Could not create the statement preview PDF.'});}finally{setExporting('');}}}>{exporting===row.id?<Loader2 className="h-4 w-4 animate-spin mr-1"/>:<FileText className="h-4 w-4 mr-1"/>}Download PDF preview</Button></div>}{previews[row.id]&&<div className="rounded-lg bg-muted/40 p-3 space-y-2"><p className="text-xs font-semibold">{previews[row.id].transactions.length} transaction(s) · {previews[row.id].request.student_email} · Fee: {Number(previews[row.id].request.fee_amount||0)>0?Number(previews[row.id].request.fee_amount).toFixed(2)+' '+(previews[row.id].request.fee_currency||'GHS'):'Free'}</p><div className="divide-y divide-border">{previews[row.id].transactions.map(tx=><div key={tx.id} className="py-2 flex flex-wrap justify-between gap-2 text-xs"><span className="min-w-0"><strong className="block break-words">{tx.course_title||tx.type}</strong><span className="text-muted-foreground">{tx.created_at?new Date(tx.created_at).toLocaleDateString():'—'} · {tx.status} · {tx.receipt_id||tx.provider_ref||'No reference'}</span></span><strong className="shrink-0">{Number(tx.amount||0).toFixed(2)} {tx.currency||'GHS'}</strong></div>)}</div></div>}
                {row.admin_note&&<p className="text-sm border-l-2 border-border pl-3 text-muted-foreground">{row.admin_note}</p>}
        {row.status==='pending'&&<><label className="block text-xs text-muted-foreground">Admin note / rejection reason<textarea className="mt-1 w-full min-h-20 rounded-md border border-border bg-background p-3 text-sm" value={notes[row.id]||''} onChange={e=>setNotes(v=>({...v,[row.id]:e.target.value}))} placeholder="Optional note for the student."/></label><div className="flex flex-wrap gap-2"><Button size="sm" disabled={!!busy || !previews[row.id]} onClick={()=>review(row,'approved')}>{busy===row.id?<Loader2 className="h-4 w-4 animate-spin mr-1"/>:<CheckCircle2 className="h-4 w-4 mr-1"/>}Approve</Button><Button size="sm" variant="outline" className="text-destructive" disabled={!!busy || !previews[row.id]} onClick={()=>review(row,'rejected')}><XCircle className="h-4 w-4 mr-1"/>Reject</Button></div></>}
      </Card>)}</div>}
  </div>;
}
