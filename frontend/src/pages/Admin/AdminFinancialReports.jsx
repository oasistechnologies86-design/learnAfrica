import { useCallback, useEffect, useMemo, useState } from 'react';
import { API_BASE } from '@/lib/api';
import { Button } from '@/components/common/Button';
import { formatPrice } from '@/lib/money';
import { FileSpreadsheet, Printer, RefreshCw } from 'lucide-react';

const api = async (path) => {
  const token = sessionStorage.getItem('auth_token');
  const response = await fetch(`${API_BASE}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) {
    let message = 'Could not load the financial report.';
    try { message = (await response.json()).error || message; } catch {}
    throw new Error(message);
  }
  return response.json();
};

const localISO = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const rangeFor = (period) => {
  const end = new Date();
  const start = new Date(end);
  if (period === 'daily') start.setHours(0, 0, 0, 0);
  if (period === 'weekly') start.setDate(start.getDate() - 6);
  if (period === 'monthly') start.setDate(1);
  if (period === 'quarterly') start.setMonth(Math.floor(start.getMonth() / 3) * 3, 1);
  if (period === 'yearly') start.setMonth(0, 1);
  return { from: localISO(start), to: localISO(end) };
};

const money = (value) => formatPrice(Number(value || 0));
const htmlEscape = (value) => String(value ?? '').replace(/[&<>\"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', "'": '&#39;' }[char]));

export default function AdminFinancialReports() {
  const [instructors, setInstructors] = useState([]);
  const [courses, setCourses] = useState([]);
  const [period, setPeriod] = useState('monthly');
  const [dateFrom, setDateFrom] = useState(() => rangeFor('monthly').from);
  const [dateTo, setDateTo] = useState(() => rangeFor('monthly').to);
  const [selectedInstructors, setSelectedInstructors] = useState([]);
  const [selectedCourses, setSelectedCourses] = useState([]);
  const [status, setStatus] = useState('all');
  const [payoutStatus, setPayoutStatus] = useState('all');
  const [paymentMethod, setPaymentMethod] = useState('all');
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (dateFrom) params.set('date_from', dateFrom);
    if (dateTo) params.set('date_to', dateTo);
    selectedInstructors.forEach(id => params.append('instructor_id', id));
    selectedCourses.forEach(id => params.append('course_id', id));
    params.set('status', status);
    params.set('payout_status', payoutStatus);
    params.set('payment_method', paymentMethod);
    return params.toString();
  }, [dateFrom, dateTo, selectedInstructors, selectedCourses, status, payoutStatus, paymentMethod]);

  const loadReport = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      const data = await api(`/api/admin/financial-reports?${query}`);
      setReport(data);
    } catch (e) {
      setError(e.message || 'Could not load report.');
    } finally {
      setBusy(false);
    }
  }, [query]);

  useEffect(() => {
    let active = true;
    Promise.all([
      api('/api/admin/instructors'),
      api('/api/admin/courses'),
    ]).then(([instructorData, courseData]) => {
      if (!active) return;
      setInstructors(instructorData.instructors || []);
      setCourses(courseData.courses || []);
    }).catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, []);

  useEffect(() => { loadReport(); }, [loadReport]);

  const updatePeriod = (value) => {
    setPeriod(value);
    if (value !== 'custom') {
      const range = rangeFor(value);
      setDateFrom(range.from);
      setDateTo(range.to);
    }
  };

  const exportExcel = async () => {
    setBusy(true);
    setError('');
    try {
      const token = sessionStorage.getItem('auth_token');
      const response = await fetch(`${API_BASE}/api/admin/financial-reports.xlsx?${query}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!response.ok) {
        let message = 'Excel export failed.';
        try { message = (await response.json()).error || message; } catch {}
        throw new Error(message);
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'LearnAfrica-Financial-Report.xlsx';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e.message || 'Excel export failed.');
    } finally {
      setBusy(false);
    }
  };

  const printReport = () => {
    if (!report) return;
    const rows = report.transactions || [];
    const summaryRows = Object.entries(report.summary || {}).map(([key, value]) =>
      `<tr><th>${htmlEscape(key.replaceAll('_', ' '))}</th><td>${htmlEscape(typeof value === 'number' ? value.toLocaleString() : value)}</td></tr>`
    ).join('');
    const transactionRows = rows.map(row => `<tr>
      <td>${htmlEscape(row.created_at || '')}</td><td>${htmlEscape(row.type || '')}</td><td>${htmlEscape(row.status || '')}</td>
      <td>${htmlEscape(row.user_name || '')}</td><td>${htmlEscape(row.course_name || '')}</td><td>${htmlEscape(row.instructor_name || '')}</td>
      <td>${htmlEscape(row.payment_method || '')}</td><td>${htmlEscape(row.currency || 'GHS')} ${Number(row.amount || 0).toFixed(2)}</td>
      <td>${htmlEscape(row.payout_status || '')}</td></tr>`).join('');
    const payoutRows = (report.payouts || []).map(row => `<tr><td>${htmlEscape(row.instructor_name || '')}</td>
      <td>${htmlEscape(row.status || '')}</td><td>${Number(row.amount || 0).toFixed(2)} ${htmlEscape(row.currency || 'GHS')}</td>
      <td>${htmlEscape(row.method || '')}</td><td>${htmlEscape(row.requested_at || '')}</td>
      <td>${htmlEscape(row.processed_at || '')}</td></tr>`).join('');
    const recordRows = (report.financial_records || []).map(row => `<tr><td>${htmlEscape(row.record_type || '')}</td>
      <td>${htmlEscape(row.category || '')}</td><td>${Number(row.amount || 0).toFixed(2)} GHS</td>
      <td>${htmlEscape(row.description || '')}</td><td>${htmlEscape(row.created_at || '')}</td></tr>`).join('');
    const win = window.open('', '_blank');
    if (!win) { setError('Allow pop-ups to print or save this report as PDF.'); return; }
    win.opener = null;
    win.document.write(`<!doctype html><html><head><title>LearnAfrica Financial Report</title>
      <style>body{font:12px Arial,sans-serif;color:#17211b;padding:24px}h1{font-size:22px}
      table{width:100%;border-collapse:collapse;margin:12px 0 24px}th,td{border:1px solid #cbd5ce;padding:6px;text-align:left}
      th{background:#edf4ee}small{color:#56645b}@media print{body{padding:0}tr{break-inside:avoid}}</style>
      </head><body><h1>LearnAfrica Financial Report</h1>
      <small>Generated ${report.generated_at} · Period ${dateFrom || 'All'} to ${dateTo || 'All'}</small>
      <h2>Executive Summary</h2><table>${summaryRows}</table>
      <h2>Transactions</h2><table><thead><tr><th>Date</th><th>Type</th><th>Status</th><th>Student</th><th>Course</th><th>Instructor</th><th>Method</th><th>Amount</th><th>Payout</th></tr></thead><tbody>${transactionRows}</tbody></table>
      <h2>Instructor Payout Requests</h2><table><thead><tr><th>Instructor</th><th>Status</th><th>Amount</th><th>Method</th><th>Requested</th><th>Processed</th></tr></thead><tbody>${payoutRows}</tbody></table>
      <h2>Recorded Expenses and Withdrawals</h2><table><thead><tr><th>Type</th><th>Category</th><th>Amount</th><th>Description</th><th>Date</th></tr></thead><tbody>${recordRows}</tbody></table>
      <script>window.onload=()=>window.print();</script></body></html>`);
    win.document.close();
  };

  const summary = report?.summary || {};
  const selectClass = 'w-full min-w-0 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground';
  const multiClass = `${selectClass} min-h-24`;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Financial Reports</h2>
          <p className="mt-1 text-sm text-muted-foreground">Build a filtered financial report for the whole platform, selected instructors or selected courses.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={loadReport} disabled={busy}><RefreshCw className="mr-2 h-4 w-4" />Refresh</Button>
          <Button variant="outline" size="sm" onClick={printReport} disabled={!report}><Printer className="mr-2 h-4 w-4" />Print / PDF</Button>
          <Button size="sm" onClick={exportExcel} disabled={busy || !report}><FileSpreadsheet className="mr-2 h-4 w-4" />Export Excel</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-border p-3 sm:grid-cols-2 xl:grid-cols-4">
        <label className="space-y-1 text-xs font-medium text-muted-foreground">Reporting period
          <select className={selectClass} value={period} onChange={e => updatePeriod(e.target.value)}>
            <option value="daily">Today</option><option value="weekly">Last 7 days</option>
            <option value="monthly">This month</option><option value="quarterly">This quarter</option>
            <option value="yearly">This year</option><option value="custom">Custom dates</option>
          </select>
        </label>
        <label className="space-y-1 text-xs font-medium text-muted-foreground">From
          <input type="date" className={selectClass} value={dateFrom} onChange={e => { setPeriod('custom'); setDateFrom(e.target.value); }} />
        </label>
        <label className="space-y-1 text-xs font-medium text-muted-foreground">To
          <input type="date" className={selectClass} value={dateTo} onChange={e => { setPeriod('custom'); setDateTo(e.target.value); }} />
        </label>
        <label className="space-y-1 text-xs font-medium text-muted-foreground">Payment status
          <select className={selectClass} value={status} onChange={e => setStatus(e.target.value)}>
            <option value="all">All statuses</option><option value="success">Successful</option>
            <option value="pending">Pending</option><option value="failed">Failed</option><option value="refunded">Refunded</option>
          </select>
        </label>
        <label className="space-y-1 text-xs font-medium text-muted-foreground">Instructor payout
          <select className={selectClass} value={payoutStatus} onChange={e => setPayoutStatus(e.target.value)}>
            <option value="all">All payout states</option><option value="paid">Paid</option><option value="outstanding">Outstanding</option>
          </select>
        </label>
        <label className="space-y-1 text-xs font-medium text-muted-foreground">Payment method
          <select className={selectClass} value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}>
            <option value="all">All methods</option><option value="card">Card</option>
            <option value="mobile_money">Mobile Money</option><option value="mtn_momo">MTN MoMo</option>
            <option value="vodafone_cash">Telecel Cash</option><option value="airteltigo_money">AirtelTigo Money</option>
            <option value="bank_transfer">Bank transfer</option>
          </select>
        </label>
        <label className="space-y-1 text-xs font-medium text-muted-foreground">Instructors · select multiple
          <select multiple className={multiClass} value={selectedInstructors} onChange={e => setSelectedInstructors(Array.from(e.target.selectedOptions, o => o.value))}>
            {instructors.map(item => <option key={item.id} value={item.id}>{item.name || item.email}</option>)}
          </select>
        </label>
        <label className="space-y-1 text-xs font-medium text-muted-foreground">Courses · select multiple
          <select multiple className={multiClass} value={selectedCourses} onChange={e => setSelectedCourses(Array.from(e.target.selectedOptions, o => o.value))}>
            {courses.map(item => <option key={item.id} value={item.id}>{item.title || item.name}</option>)}
          </select>
        </label>
        <div className="flex items-end sm:col-span-2 xl:col-span-4">
          <p className="text-xs text-muted-foreground">Tip: use Ctrl (Windows) or Command (Mac) to select more than one instructor or course. Leave both lists empty for the entire platform.</p>
        </div>
      </div>

      {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
      {busy && <p className="text-xs text-muted-foreground">Updating financial report…</p>}

      {report && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            <Metric label="Successful collections" value={money(summary.successful_gross)} />
            <Metric label="Instructor share recorded" value={money(summary.instructor_share_recorded)} />
            <Metric label="Platform share recorded" value={money(summary.platform_share_recorded)} />
            <Metric label="Provider-confirmed fees" value={money(summary.provider_actual_fees)} />
            <Metric label="Configured fee calculation" value={money(summary.configured_fee_calculation)} />
            <Metric label="Original value of refunds" value={money(summary.refunded_original_value)} />
            <Metric label="Recorded expenses" value={money(summary.recorded_expenses)} />
            <Metric label="Owner withdrawals" value={money(summary.owner_withdrawals)} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">Transaction detail</h3>
            <span className="text-xs text-muted-foreground">{(report.transactions || []).length.toLocaleString()} records · Generated {new Date(report.generated_at).toLocaleString()}</span>
          </div>
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[1050px] text-sm">
              <thead className="bg-muted/30 text-left text-xs text-muted-foreground">
                <tr>{['Date','Type','Status','Student','Course','Instructor','Method','Amount','Actual fee','Configured fee','Payout'].map(label => <th key={label} className="whitespace-nowrap p-3 font-medium">{label}</th>)}</tr>
              </thead>
              <tbody>
                {(report.transactions || []).slice(0, 250).map(row => (
                  <tr key={row.id} className="border-t border-border/60">
                    <td className="whitespace-nowrap p-3">{row.created_at ? new Date(row.created_at).toLocaleDateString() : '—'}</td>
                    <td className="p-3">{row.type}</td><td className="p-3 capitalize">{row.status}</td>
                    <td className="p-3">{row.user_name || '—'}</td><td className="p-3">{row.course_name || '—'}</td>
                    <td className="p-3">{row.instructor_name || '—'}</td><td className="p-3">{row.payment_method || '—'}</td>
                    <td className="whitespace-nowrap p-3 font-medium">{money(row.amount)}</td>
                    <td className="whitespace-nowrap p-3">{row.paystack_fee_actual == null ? 'Unverified' : money(row.paystack_fee_actual)}</td>
                    <td className="whitespace-nowrap p-3">{money(row.paystack_fee_calculated)}</td><td className="p-3 capitalize">{row.payout_status || 'pending'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {(report.transactions || []).length > 250 && <p className="text-xs text-muted-foreground">Preview shows the first 250 rows. Excel export contains the complete filtered result (up to 20,000 transactions).</p>}
        </>
      )}
    </section>
  );
}

function Metric({ label, value }) {
  return <div className="min-w-0 rounded-xl border border-border p-3">
    <p className="text-xs text-muted-foreground">{label}</p>
    <p className="mt-1 break-words text-base font-bold sm:text-lg">{value}</p>
  </div>;
}