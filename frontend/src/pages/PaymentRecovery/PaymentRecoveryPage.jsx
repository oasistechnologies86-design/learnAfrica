import { BrandedSelect } from '@/components/common/BrandedSelect';
import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { API_BASE } from '@/lib/api';
import {
  Search, RefreshCw, ShieldCheck, Clock3, Send, CheckCircle2,
  XCircle, UserRound, BookOpen, History, ExternalLink, Loader2, ArrowLeft
} from 'lucide-react';

const api = async (path, options = {}) => {
  const token = sessionStorage.getItem('auth_token');
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: token ? `Bearer ${token}` : '',
      ...(options.headers || {}),
    },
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
const inputClass = 'min-h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15';
const labelClass = 'space-y-1.5 text-sm';

function StudentPicker({ value, onChange, disabled }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    if (value || query.trim().length < 2) {
      setResults([]);
      setError('');
      setLoading(false);
      return undefined;
    }
    setLoading(true);
    const handle = window.setTimeout(() => {
      api(`/api/payment-recovery/students?q=${encodeURIComponent(query.trim())}`)
        .then(data => { if (active) setResults(data.students || []); })
        .catch(e => { if (active) setError(e.message); })
        .finally(() => { if (active) setLoading(false); });
    }, 250);
    return () => { active = false; window.clearTimeout(handle); };
  }, [query, value]);

  return (
    <div className="space-y-2">
      {value ? (
        <div className="flex min-h-12 items-center justify-between gap-3 rounded-lg border border-primary/40 bg-primary/5 px-3 py-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">{value.name}</p>
            <p className="truncate text-xs text-muted-foreground">{value.email}</p>
          </div>
          <button type="button" disabled={disabled} onClick={() => { onChange(null); setQuery(''); }} className="shrink-0 text-xs font-semibold text-primary hover:underline">Change</button>
        </div>
      ) : (
        <>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input className={`${inputClass} pl-9`} value={query} disabled={disabled} onChange={e => setQuery(e.target.value)} placeholder="Search student's name or email" autoComplete="off" />
            {loading && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
          </div>
          {error && <p className="text-xs text-destructive">{error}</p>}
          {query.trim().length >= 2 && !loading && (
            <div className="max-h-52 overflow-y-auto rounded-lg border border-border bg-card">
              {results.length ? results.map(student => (
                <button key={student.id} type="button" disabled={disabled} onClick={() => onChange(student)} className="flex w-full items-center gap-3 border-b border-border px-3 py-2.5 text-left last:border-0 hover:bg-muted/60">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><UserRound className="h-4 w-4" /></span>
                  <span className="min-w-0"><span className="block truncate text-sm font-medium">{student.name}</span><span className="block truncate text-xs text-muted-foreground">{student.email}</span></span>
                </button>
              )) : <p className="px-3 py-4 text-sm text-muted-foreground">No student accounts found.</p>}
            </div>
          )}
          <p className="text-xs text-muted-foreground">Enter at least two characters to find a registered student.</p>
        </>
      )}
    </div>
  );
}

export default function PaymentRecoveryPage({ admin = false }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [courses, setCourses] = useState([]);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [student, setStudent] = useState(null);
  const [courseId, setCourseId] = useState('');
  const [reason, setReason] = useState('');
  const [referenceDrafts, setReferenceDrafts] = useState({});
  const [auditOpen, setAuditOpen] = useState('');
  const [auditRows, setAuditRows] = useState([]);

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
    api('/api/instructor/payment-recovery/courses')
      .then(data => setCourses(data.courses || []))
      .catch(e => setError(e.message));
  }, []);

  const resetForm = () => {
    setStudent(null);
    setCourseId('');
    setReason('');
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!student || !courseId) {
      setError('Select a student and course before submitting.');
      return;
    }
    setBusy('submit');
    setError('');
    setNotice('');
    try {
      const endpoint = admin ? '/api/admin/payment-recovery' : '/api/instructor/payment-recovery';
      const result = await api(endpoint, {
        method: 'POST',
        body: JSON.stringify({ student_id: student.id, course_id: courseId, reason }),
      });
      resetForm();
      setNotice(result.message || (admin ? 'Payment recovery case created.' : 'Payment issue submitted to the admin team.'));
      await load();
    } catch (e) { setError(e.message); } finally { setBusy(''); }
  };

  const createFromTransaction = async (transactionId) => {
    setBusy(transactionId);
    setError('');
    setNotice('');
    try {
      const result = await api('/api/admin/payment-recovery/from-transaction', {
        method: 'POST',
        body: JSON.stringify({ transaction_id: transactionId }),
      });
      setNotice(result.message || 'Transaction added to the recovery queue.');
      await load();
    } catch (e) { setError(e.message); } finally { setBusy(''); }
  };

  const act = async (id, action, payload = {}) => {
    setBusy(id + action);
    setError('');
    setNotice('');
    try {
      const result = await api(`/api/admin/payment-recovery/${id}/${action}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setNotice(result.message || (action === 'verify' ? 'Verification completed.' : 'Request updated.'));
      await load();
    } catch (e) { setError(e.message); } finally { setBusy(''); }
  };

  const showAudit = async (id) => {
    if (auditOpen === id) {
      setAuditOpen('');
      return;
    }
    setAuditOpen(id);
    setAuditRows([]);
    try {
      const data = await api(`/api/admin/payment-recovery/${id}/audit`);
      setAuditRows(data.audit || []);
    } catch (e) { setError(e.message); }
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5">
      {admin && (
        <button type="button" onClick={() => navigate('/admin')} className="inline-flex min-h-9 items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-primary">
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">Payments support</p>
          <h1 className="mt-1 text-2xl font-bold text-foreground">{admin ? 'Payment Recovery' : 'Payment Issues'}</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            {admin
              ? 'Create cases yourself or review reports from instructors. Paystack references and verification are available to admins only.'
              : 'Report a student who says they paid for your course but cannot access it. You only need the student and course details.'}
          </p>
        </div>
        <button onClick={load} className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-lg border border-border px-3 text-sm font-medium hover:bg-muted">
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      </div>

      {error && <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</div>}
      {notice && <div role="status" className="rounded-lg border border-success/30 bg-success/5 p-3 text-sm text-success">{notice}</div>}

      <form onSubmit={submit} className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5">
        <div>
          <h2 className="font-semibold">{admin ? 'Create a payment recovery case' : 'Report a payment issue'}</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {admin
              ? 'You can open a case directly without waiting for an instructor. Add the Paystack reference later when you investigate.'
              : 'Do not enter or request a Paystack reference. The admin team handles payment verification.'}
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            <span className="font-medium">Find student</span>
            <StudentPicker value={student} onChange={setStudent} disabled={!!busy} />
          </label>
          <label className={labelClass}>
            <span className="font-medium">Course</span>
            <BrandedSelect required value={courseId} onChange={e => setCourseId(e.target.value)} disabled={!!busy} className={inputClass}>
              <option value="">Select course</option>
              {courses.map(course => <option key={course.id} value={course.id}>{course.title}</option>)}
            </BrandedSelect>
            {!admin && <span className="text-xs text-muted-foreground">Only courses assigned to you are listed.</span>}
          </label>
        </div>
        <label className={labelClass}>
          <span className="font-medium">Describe the issue <span className="font-normal text-muted-foreground">(optional)</span></span>
          <textarea rows={3} value={reason} onChange={e => setReason(e.target.value)} disabled={!!busy} className="w-full rounded-lg border border-input bg-background p-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" placeholder="For example: the student says payment was successful, but the course is still locked." />
        </label>
        <button disabled={!!busy || !student || !courseId} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-50 sm:w-auto">
          <Send className="h-4 w-4" /> {busy === 'submit' ? 'Submitting…' : admin ? 'Create recovery case' : 'Submit payment issue'}
        </button>
      </form>

      {admin && (
        <section className="space-y-3 rounded-xl border border-border bg-card p-4 sm:p-5">
          <div>
            <h2 className="font-semibold">Find an existing Paystack transaction</h2>
            <p className="mt-1 text-xs text-muted-foreground">Search LearnAfrica's recorded transactions. For payments missing from these records, open a case above and verify the student's reference manually.</p>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by student, course, or recorded reference" className={`${inputClass} pl-10`} />
          </div>
          {query.trim().length >= 2 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3"><h3 className="text-sm font-semibold">Matching recorded transactions</h3><span className="text-xs text-muted-foreground">{transactions.length} found</span></div>
              {transactions.length === 0 ? <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">No matching transactions in LearnAfrica records. You can still create a case and verify a reference manually.</p> : transactions.map(tx => (
                <article key={tx.transaction_id} className="flex min-w-0 flex-col gap-3 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="break-all font-semibold">{tx.course_title || tx.course_id}</p>
                    <p className="mt-1 break-all text-sm text-muted-foreground">{tx.user_name || 'Student'} · {tx.user_email}</p>
                    <p className="mt-1 break-all text-xs text-muted-foreground">Paystack ref: {tx.provider_ref}</p>
                    <p className="mt-1 text-sm font-medium">{tx.currency || 'GHS'} {Number(tx.amount || 0).toFixed(2)} · {pretty(tx.status)}</p>
                    {tx.already_enrolled ? <p className="mt-1 text-xs text-success">Student is already enrolled</p> : <p className="mt-1 text-xs text-warning">No course enrolment found</p>}
                  </div>
                  <button disabled={!!busy || !!tx.already_enrolled} onClick={() => createFromTransaction(tx.transaction_id)} className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground disabled:opacity-40">{busy === tx.transaction_id ? 'Adding…' : 'Add to recovery queue'}</button>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold">{admin ? 'All payment recovery cases' : 'Your submitted reports'}</h2>
          <span className="text-xs text-muted-foreground">{rows.length} record{rows.length === 1 ? '' : 's'}</span>
        </div>
        {rows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border px-4 py-12 text-center">
            <Clock3 className="mx-auto h-7 w-7 text-muted-foreground" />
            <p className="mt-3 text-sm font-medium">No payment issues found</p>
            <p className="mt-1 text-xs text-muted-foreground">New reports will appear here.</p>
          </div>
        ) : rows.map(r => (
          <article key={r.id} className="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-5">
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="break-all font-semibold">{r.course_title || r.course_id}</span>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusStyle(r.status)}`}>{pretty(r.status)}</span>
                  </div>
                  <p className="text-sm text-foreground">{r.student_name || 'Student'}</p>
                  <p className="break-all text-sm text-muted-foreground">{r.student_email || r.user_email || 'Student email unavailable'}</p>
                  <p className="text-xs text-muted-foreground">Submitted {r.created_at ? new Date(r.created_at).toLocaleString() : 'recently'}</p>
                  {r.reason && <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{r.reason}</p>}
                  {admin && r.submitted_by && <p className="text-xs text-muted-foreground">Reported by: {r.submitted_by_name || "Admin"}</p>}
                  {admin && (
                    <Link to={`/admin?tab=Students&studentId=${encodeURIComponent(r.student_id)}`} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
                      Open student records <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                </div>
                {admin && <div className="flex shrink-0 flex-wrap gap-2">
                  <button onClick={() => showAudit(r.id)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium hover:bg-muted"><History className="h-3.5 w-3.5" /> {auditOpen === r.id ? 'Hide history' : 'History'}</button>
                  <button disabled={!!busy || r.status !== 'verified' || !!r.already_enrolled} onClick={() => act(r.id, 'approve')} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-40"><CheckCircle2 className="h-3.5 w-3.5" /> {r.already_enrolled ? 'Enrollment complete' : 'Approve Enrollment'}</button>
                  <button disabled={!!busy || r.status === 'recovered'} onClick={() => act(r.id, 'reject', { note: 'Rejected by admin.' })} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-destructive/30 px-3 text-xs font-medium text-destructive disabled:opacity-50"><XCircle className="h-3.5 w-3.5" /> Reject</button>
                </div>}
              </div>

              {admin && (
                <div className="grid grid-cols-1 gap-3 rounded-lg bg-muted/30 p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                  <label className={labelClass}>
                    <span className="font-medium">Paystack reference <span className="font-normal text-muted-foreground">(admin only)</span></span>
                    <input value={referenceDrafts[r.id] ?? r.reference ?? ''} onChange={e => setReferenceDrafts(prev => ({ ...prev, [r.id]: e.target.value }))} className={inputClass} placeholder="Enter reference from student's payment evidence" />
                  </label>
                  <button disabled={!!busy || !(referenceDrafts[r.id] ?? r.reference ?? '').trim() || r.status === 'recovered'} onClick={() => act(r.id, 'verify', { reference: (referenceDrafts[r.id] ?? r.reference ?? '').trim() })} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-primary/40 px-4 text-sm font-semibold text-primary hover:bg-primary/5 disabled:opacity-40">
                    <ShieldCheck className="h-4 w-4" /> {busy === r.id + 'verify' ? 'Verifying…' : 'Verify with Paystack'}
                  </button>
                  {r.verification_json && (() => {
                    let v = {};
                    try { v = JSON.parse(r.verification_json) || {}; } catch { v = {}; }
                    const paymentOk = r.status === 'verified' && v.verified === true;
                    return (
                      <div className="sm:col-span-2 space-y-3 rounded-lg border border-border bg-background p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-semibold text-sm">Payment verification result</h3>
                          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${paymentOk ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive'}`}>{paymentOk ? 'Paystack payment successful' : pretty(r.status)}</span>
                        </div>
                        <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                          <div><p className="text-xs text-muted-foreground">Student</p><p className="font-medium break-all">{r.student_name || 'Student'}</p><p className="text-xs text-muted-foreground break-all">{r.student_email || ''}</p></div>
                          <div><p className="text-xs text-muted-foreground">Course</p><p className="font-medium break-words">{r.course_title || r.course_id}</p></div>
                          <div><p className="text-xs text-muted-foreground">Amount paid</p><p className="font-semibold">{v.currency || r.currency || 'GHS'} {Number(v.amount ?? r.amount ?? 0).toFixed(2)}</p></div>
                          <div><p className="text-xs text-muted-foreground">Paystack reference</p><p className="font-medium break-all">{r.reference || '—'}</p></div>
                          <div><p className="text-xs text-muted-foreground">Paystack status</p><p className="font-medium capitalize">{pretty(v.status || r.status)}</p></div>
                          <div><p className="text-xs text-muted-foreground">Paystack customer email</p><p className="font-medium break-all">{v.customer_email || 'Not returned by Paystack'}</p></div>
                          <div><p className="text-xs text-muted-foreground">Customer email match</p><p className={`font-semibold ${v.customer_email_match === true ? 'text-success' : v.customer_email_match === false ? 'text-destructive' : 'text-muted-foreground'}`}>{v.customer_email_match === true ? 'Matched to student account' : v.customer_email_match === false ? 'Does not match student account' : 'Not confirmed'}</p></div>
                          <div><p className="text-xs text-muted-foreground">LearnAfrica transaction record</p><p className="font-medium">{r.matched_transaction_id ? 'Recorded' : 'Missing'}</p></div>
                          <div><p className="text-xs text-muted-foreground">Course enrollment</p><p className={`font-semibold ${r.already_enrolled ? 'text-success' : 'text-destructive'}`}>{r.already_enrolled ? 'Active' : 'Not activated'}</p></div>
                        </div>
                        {paymentOk && !r.already_enrolled && (
                          <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3">
                            <div className="flex items-start gap-2">
                              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                              <div><p className="text-sm font-semibold text-destructive">Payment received, but enrollment is missing</p><p className="mt-1 text-xs text-muted-foreground">Paystack confirms this payment, but LearnAfrica has not activated this student's access to the selected course. Review the details, then use Approve Enrollment to restore access.</p></div>
                            </div>
                          </div>
                        )}
                        {paymentOk && r.already_enrolled && <p className="rounded-lg bg-success/5 p-3 text-sm font-medium text-success">Payment is verified and course enrollment is already active.</p>}
                        {!paymentOk && <p className="text-xs text-muted-foreground">{v.message || 'Paystack has not confirmed a successful matching payment. Enrollment approval is unavailable.'}</p>}
                      </div>
                    );
                  })()}
                </div>
              )}

              {admin && auditOpen === r.id && (
                <div className="space-y-2 rounded-lg border border-border p-3">
                  <h3 className="text-sm font-semibold">Case history</h3>
                  {auditRows.length ? auditRows.map(item => (
                    <div key={item.id} className="border-l-2 border-primary/40 pl-3 py-1">
                      <p className="text-sm font-medium">{pretty(item.action)}</p>
                      <p className="text-xs text-muted-foreground">{item.actor_name || item.actor_email || 'Admin'} · {item.created_at ? new Date(item.created_at).toLocaleString() : ''}</p>
                    </div>
                  )) : <p className="text-xs text-muted-foreground">No history entries available yet.</p>}
                </div>
              )}
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
