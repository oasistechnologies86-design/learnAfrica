import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { API_BASE } from '@/lib/api';
import { Search, RefreshCw, ShieldCheck, Clock3, Send, CheckCircle2, XCircle } from 'lucide-react';

const api = async (path, options = {}) => {
  const token = sessionStorage.getItem('auth_token');
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', Authorization: token ? `Bearer ${token}` : '', ...(options.headers || {}) },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Request failed');
  return data;
};

const statusStyle = (status) => ({
  recovered: 'bg-success/10 text-success',
  verified: 'bg-success/10 text-success',
  rejected: 'bg-destructive/10 text-destructive',
  unable_to_verify: 'bg-destructive/10 text-destructive',
  under_verification: 'bg-warning/10 text-warning',
  awaiting_review: 'bg-muted text-muted-foreground',
}[status] || 'bg-muted text-muted-foreground');

const pretty = (s) => String(s || 'awaiting_review').replace(/_/g, ' ');

export default function PaymentRecoveryPage({ admin = false }) {
  const location = useLocation();
  const [rows, setRows] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [courses, setCourses] = useState([]);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState({ reference: '', course_id: '', student_email: '', reason: '' });

  const load = useCallback(async () => {
    setError('');
    try {
      if (admin) {
        const [data, searchData] = await Promise.all([
          api(`/api/admin/payment-recovery?q=${encodeURIComponent(query)}`),
          query.trim().length >= 2
            ? api(`/api/admin/payment-recovery/transactions?q=${encodeURIComponent(query)}`)
            : Promise.resolve({ transactions: [] }),
        ]);
        setRows(data.requests || []);
        setTransactions(searchData.transactions || []);
      } else {
        const data = await api('/api/instructor/payment-recovery');
        setRows(data.requests || []);
      }
    } catch (e) { setError(e.message); }
  }, [admin, query]);

  useEffect(() => { load(); }, [load, location.key]);
  useEffect(() => {
    if (!admin) api('/api/instructor/payment-recovery/courses')
      .then(data => setCourses(data.courses || []))
      .catch(e => setError(e.message));
  }, [admin]);

  const submit = async (e) => {
    e.preventDefault(); setBusy('submit'); setError(''); setNotice('');
    try {
      await api('/api/instructor/payment-recovery', { method: 'POST', body: JSON.stringify(form) });
      setForm({ reference: '', course_id: '', student_email: '', reason: '' });
      setNotice('Your recovery request has been sent to the LearnAfrica admin team.');
      await load();
    } catch (e) { setError(e.message); } finally { setBusy(''); }
  };

  const createFromTransaction = async (transactionId) => {
    setBusy(transactionId); setError(''); setNotice('');
    try {
      const result = await api('/api/admin/payment-recovery/from-transaction', {
        method: 'POST', body: JSON.stringify({ transaction_id: transactionId }),
      });
      setNotice(result.message || 'Transaction added to the recovery queue.');
      await load();
    } catch (e) { setError(e.message); } finally { setBusy(''); }
  };

  const act = async (id, action) => {
    setBusy(id + action); setError(''); setNotice('');
    try {
      const result = await api(`/api/admin/payment-recovery/${id}/${action}`, {
        method: 'POST', body: JSON.stringify({}),
      });
      setNotice(result.message || (action === 'verify' ? 'Verification completed.' : 'Request updated.'));
      await load();
    } catch (e) { setError(e.message); } finally { setBusy(''); }
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">Payments support</p>
          <h1 className="mt-1 text-2xl font-bold text-foreground">{admin ? 'Payment Recovery' : 'Payment Issues'}</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            {admin ? 'Review reported missing course access, verify the original Paystack transaction, and restore access only after confirmation.' : 'Report a student who paid for your course but still cannot access it. The admin team will verify the payment.'}
          </p>
        </div>
        <button onClick={load} className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-lg border border-border px-3 text-sm font-medium hover:bg-muted">
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      </div>

      {error && <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</div>}
      {notice && <div role="status" className="rounded-lg border border-success/30 bg-success/5 p-3 text-sm text-success">{notice}</div>}

      {!admin && (
        <form onSubmit={submit} className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2 sm:p-5">
          <div className="sm:col-span-2"><h2 className="font-semibold">Submit a recovery request</h2><p className="mt-1 text-xs text-muted-foreground">Use the original Paystack reference. A reference alone is not treated as proof of payment.</p></div>
          <label className="space-y-1 text-sm"><span className="font-medium">Paystack reference</span><input required value={form.reference} onChange={e=>setForm({...form,reference:e.target.value})} className="min-h-11 w-full rounded-lg border border-input bg-background px-3" placeholder="Enter transaction reference" /></label>
          <label className="space-y-1 text-sm"><span className="font-medium">Course</span><select required value={form.course_id} onChange={e=>setForm({...form,course_id:e.target.value})} className="min-h-11 w-full rounded-lg border border-input bg-background px-3"><option value="">Select your course</option>{courses.map(course=><option key={course.id} value={course.id}>{course.title}</option>)}</select></label>
          <label className="space-y-1 text-sm sm:col-span-2"><span className="font-medium">Student email</span><input required type="email" value={form.student_email} onChange={e=>setForm({...form,student_email:e.target.value})} className="min-h-11 w-full rounded-lg border border-input bg-background px-3" placeholder="student@example.com" /></label>
          <label className="space-y-1 text-sm sm:col-span-2"><span className="font-medium">What happened? (optional)</span><textarea rows={3} value={form.reason} onChange={e=>setForm({...form,reason:e.target.value})} className="w-full rounded-lg border border-input bg-background p-3" placeholder="Briefly describe the access issue." /></label>
          <div className="sm:col-span-2"><button disabled={!!busy} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-60 sm:w-auto"><Send className="h-4 w-4" /> {busy === 'submit' ? 'Submitting…' : 'Submit request'}</button></div>
        </form>
      )}

      {admin && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search all Paystack payments by reference, student, or course" className="min-h-11 w-full rounded-lg border border-input bg-background pl-10 pr-3" />
        </div>
      )}

      {admin && query.trim().length >= 2 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3"><h2 className="font-semibold">Matching Paystack transactions</h2><span className="text-xs text-muted-foreground">{transactions.length} found</span></div>
          {transactions.length === 0 ? <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">No matching Paystack transactions found in LearnAfrica records.</p> : transactions.map(tx => (
            <article key={tx.transaction_id} className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="break-all font-semibold">{tx.course_title || tx.course_id}</p>
                <p className="mt-1 break-all text-sm text-muted-foreground">Reference: {tx.provider_ref}</p>
                <p className="mt-1 break-all text-sm text-muted-foreground">{tx.user_name || 'Student'} · {tx.user_email}</p>
                <p className="mt-1 text-sm font-medium">{tx.currency || 'GHS'} {Number(tx.amount || 0).toFixed(2)} · Transaction: {pretty(tx.status)}</p>
                {tx.already_enrolled ? <p className="mt-1 text-xs text-success">Student is already enrolled</p> : <p className="mt-1 text-xs text-warning">No course enrolment found</p>}
              </div>
              <button disabled={!!busy || !!tx.already_enrolled} onClick={()=>createFromTransaction(tx.transaction_id)} className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground disabled:opacity-40">{busy===tx.transaction_id?'Adding…':'Create recovery review'}</button>
            </article>
          ))}
        </section>
      )}

      <div className="space-y-3">
        <div className="flex items-center justify-between"><h2 className="font-semibold">{admin ? 'Recovery queue' : 'Your submitted requests'}</h2><span className="text-xs text-muted-foreground">{rows.length} record{rows.length === 1 ? '' : 's'}</span></div>
        {rows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border px-4 py-12 text-center"><Clock3 className="mx-auto h-7 w-7 text-muted-foreground" /><p className="mt-3 text-sm font-medium">No recovery requests found</p><p className="mt-1 text-xs text-muted-foreground">New requests will appear here.</p></div>
        ) : rows.map((r) => (
          <article key={r.id} className="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2"><span className="break-all font-semibold">{r.course_title || r.course_id}</span><span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusStyle(r.status)}`}>{pretty(r.status)}</span></div>
                <p className="mt-2 break-all text-sm text-muted-foreground">Reference: {r.reference}</p>
                <p className="mt-1 text-sm text-muted-foreground">{r.student_name || r.user_name || 'Student'} · {r.student_email || r.user_email || r.student_id}</p>
                {r.amount != null && <p className="mt-1 text-sm font-medium">{r.currency || 'GHS'} {Number(r.amount).toFixed(2)}</p>}
                {r.reason && <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{r.reason}</p>}
              </div>
              {admin && <div className="flex shrink-0 flex-wrap gap-2">
                <button disabled={!!busy} onClick={()=>act(r.id,'verify')} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border px-3 text-sm font-medium hover:bg-muted disabled:opacity-50"><ShieldCheck className="h-4 w-4" /> {busy===r.id+'verify'?'Checking…':'Verify Paystack'}</button>
                <button disabled={!!busy || r.status!=='verified'} onClick={()=>act(r.id,'approve')} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground disabled:opacity-40"><CheckCircle2 className="h-4 w-4" /> Restore access</button>
                <button disabled={!!busy} onClick={()=>act(r.id,'reject')} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-destructive/30 px-3 text-sm font-medium text-destructive disabled:opacity-50"><XCircle className="h-4 w-4" /> Reject</button>
              </div>}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
