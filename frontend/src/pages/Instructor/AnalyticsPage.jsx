import { useState, useEffect } from 'react';
import { BrandedSelect } from '@/components/common/BrandedSelect';
import { DollarSign, Users, Target, Star, TrendingUp, Info } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common/Card';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar } from 'recharts';
import StatsCard from '@/components/dashboard/StatsCard';
import { API_BASE } from '@/lib/api';
import { formatPrice } from '@/lib/money';

const api = async (url) => {
  const token = sessionStorage.getItem('auth_token');
  const res = await fetch(`${API_BASE}${url}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`Error ${res.status}`);
  return res.json();
};

export function AnalyticsPage() {
  const [stats, setStats]   = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadStats = () => api('/api/instructor/stats')
      .then(d => { if (active) setStats(d); })
      .catch(console.error)
      .finally(() => { if (active) setLoading(false); });
    loadStats();
    const syncStats = () => {
      if (document.visibilityState !== 'hidden') loadStats();
    };
    window.addEventListener('focus', syncStats);
    document.addEventListener('visibilitychange', syncStats);
    const timer = window.setInterval(syncStats, 30000);
    return () => {
      active = false;
      window.removeEventListener('focus', syncStats);
      document.removeEventListener('visibilitychange', syncStats);
      window.clearInterval(timer);
    };
  }, []);

  const cr = stats?.completion_rate || 0;
  const completionData = cr > 0 ? [
    { name: 'Completed',   value: cr,                         color: 'var(--success)' },
    { name: 'In Progress', value: Math.max(0, Math.min(40, 100 - cr - 10)), color: 'var(--primary)' },
    { name: 'Not Started', value: Math.max(0, 100 - cr - Math.max(0, Math.min(40, 100 - cr - 10))), color: 'var(--muted)' },
  ] : [{ name: 'No Data', value: 100, color: 'var(--muted)' }];

  const gross         = Number(stats?.gross_revenue ?? 0);
  const myEarnings    = Number(stats?.total_earnings ?? 0);

  if (loading) return (
    <div className="flex h-64 items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    </div>
  );

  return (
    <div className="space-y-6 pb-10">
      <div>
        <h1 className="text-2xl font-bold">Analytics</h1>
        <p className="text-sm text-muted-foreground mt-1">Your course performance and earnings</p>
      </div>

      {/* Top stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatsCard title="My Earnings"    value={`${formatPrice(myEarnings, true)}`}          icon={DollarSign} />
        <StatsCard title="Total Students" value={(stats?.total_students || 0).toLocaleString()} icon={Users} />
        <StatsCard title="Completion Rate"value={`${cr}%`}                                    icon={Target} />
        <StatsCard title="Avg Rating"     value={stats?.average_rating ? Number(stats.average_rating).toFixed(1) : '—'} icon={Star} />
      </div>

      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-background">
        <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><DollarSign className="h-5 w-5 text-primary" />Earnings Summary</CardTitle><p className="text-xs text-muted-foreground">A summary of course sales and the earnings credited to you.</p></CardHeader>
        <CardContent className="space-y-3">
          <div className="rounded-xl bg-background border border-border p-4"><p className="text-xs font-bold uppercase text-muted-foreground tracking-widest">Gross course sales</p><p className="text-2xl font-bold mt-1">{formatPrice(gross)}</p></div>
          <div className="rounded-xl bg-background border border-border p-4">
            <p className="text-xs font-bold uppercase text-muted-foreground tracking-widest">Transaction fee deduction</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{formatPrice(Number(stats?.paystack_fees ?? 0))}</p>
            <p className="mt-1 text-xs text-muted-foreground">Deducted from gross course sales before the revenue share is applied.</p>
          </div>
          <div className="rounded-xl bg-background border border-border p-4">
            <p className="text-xs font-bold uppercase text-muted-foreground tracking-widest">Sales after transaction fee</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{formatPrice(Number(stats?.net_after_paystack ?? 0))}</p>
          </div>
          <div className="rounded-xl bg-background border border-border p-4">
            <p className="text-xs font-bold uppercase text-muted-foreground tracking-widest">Your revenue share</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{stats?.instructor_share_pct == null ? 'Not available' : `${Number(stats.instructor_share_pct).toFixed(2)}%`}</p>
          </div>
          <div className="rounded-xl bg-background border border-border p-4">
            <p className="text-xs font-bold uppercase text-muted-foreground tracking-widest">Your earnings</p>
            <p className="mt-1 text-2xl font-bold text-success tabular-nums">{formatPrice(myEarnings)}</p>
            <p className="mt-1 text-xs text-muted-foreground">Your share is calculated from the amount remaining after the transaction fee.</p>
          </div>
        </CardContent>
      </Card>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Monthly enrollments */}
        <Card>
          <CardHeader><CardTitle className="text-sm">Monthly Enrollments</CardTitle></CardHeader>
          <CardContent>
            {(stats?.monthly_enrollments?.length || 0) > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={stats.monthly_enrollments} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorE" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor="var(--primary)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} stroke="var(--border)" />
                  <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} stroke="var(--border)" />
                  <Tooltip contentStyle={{ background: "var(--popover)", color: "var(--popover-foreground)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} labelStyle={{ color: "var(--popover-foreground)" }} itemStyle={{ color: "var(--popover-foreground)" }} />
                  <Area type="monotone" dataKey="enrollments" stroke="var(--primary)" fill="url(#colorE)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">No enrollment data yet</div>
            )}
          </CardContent>
        </Card>

        {/* Completion */}
        <Card>
          <CardHeader><CardTitle className="text-sm">Completion Rate</CardTitle></CardHeader>
          <CardContent>
            <div className="flex items-center gap-6">
              <ResponsiveContainer width="60%" height={160}>
                <PieChart>
                  <Pie data={completionData} cx="50%" cy="50%" innerRadius={45} outerRadius={70} dataKey="value" paddingAngle={2}>
                    {completionData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-2">
                {completionData.map((entry, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs">
                    <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: entry.color }} />
                    <span className="text-muted-foreground">{entry.name}</span>
                    <span className="font-bold ml-auto">{Math.round(entry.value)}%</span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Course performance */}
      {(stats?.course_performance?.length || 0) > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-sm">Course Performance</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left">
                  {['Course','Students','Completion','Rating','Gross','Your Cut'].map(h => (
                    <th key={h} className="pb-2 text-xs font-bold text-muted-foreground uppercase tracking-wide pr-4">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {stats.course_performance.map((c, idx) => {
                  return (
                    <tr key={c.id || `course-${idx}`} className="border-b border-border/40 hover:bg-muted/20 transition-colors">
                      <td className="py-2.5 pr-4 font-medium max-w-[180px] truncate">{c.title}</td>
                      <td className="py-2.5 pr-4">{c.students}</td>
                      <td className="py-2.5 pr-4">{c.completion_rate}%</td>
                      <td className="py-2.5 pr-4">{c.rating ? Number(c.rating).toFixed(1) : '—'}</td>
                      <td className="py-2.5 pr-4 text-muted-foreground">{formatPrice(c.gross_revenue ?? 0)}</td>
                      <td className="py-2.5 font-bold text-success">{formatPrice(c.instructor_earnings ?? 0)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
      {/* Enrollments timeline (last 12 weeks) */}
      <EnrollmentsTimelineCard />

      {/* Lesson drop-off analyzer */}
      <LessonDropoffCard />

    </div>
  );
}

// ── Enrollments over time — line chart of last 12 weeks ─────────────────────
function EnrollmentsTimelineCard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api('/api/instructor/analytics/enrollments-timeline')
      .then(d => setData(d))
      .catch(() => setData({ weeks: [], total_last_30_days: 0 }))
      .finally(() => setLoading(false));
  }, []);
  if (loading) return null;
  const points = (data?.weeks || []).map(w => ({
    label: new Date(w.week).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    count: w.count,
  }));
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-primary" /> Enrollments Over Time
        </CardTitle>
        <p className="text-xs text-muted-foreground pt-1">
          {data?.total_last_30_days || 0} new students in the last 30 days
        </p>
      </CardHeader>
      <CardContent>
        {points.length > 0 ? (
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={points}>
              <defs>
                <linearGradient id="enrollGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="var(--primary)" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="label" stroke="var(--muted-foreground)" fontSize={11} />
              <YAxis stroke="var(--muted-foreground)" fontSize={11} allowDecimals={false} />
              <Tooltip contentStyle={{ background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }} />
              <Area type="monotone" dataKey="count" stroke="var(--primary)" strokeWidth={2} fill="url(#enrollGradient)" />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <p className="text-sm text-muted-foreground text-center py-8">No enrollment data yet.</p>
        )}
      </CardContent>
    </Card>
  );
}

// ── Lesson drop-off — pick a course, see where students give up ──────────
function LessonDropoffCard() {
  const [courses, setCourses] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api('/api/instructor/analytics/per-course')
      .then(d => {
        setCourses(d.courses || []);
        if (d.courses?.[0]?.course_id) setSelectedId(d.courses[0].course_id);
      })
      .catch(() => setCourses([]));
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    setLoading(true);
    api(`/api/instructor/analytics/lesson-dropoff/${selectedId}`)
      .then(d => setData(d))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [selectedId]);

  const chartData = (data?.lessons || []).map((l, i) => ({
    name: `L${i + 1}`,
    title: l.title,
    reached: l.reached_count,
  }));

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between flex-wrap gap-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <Info className="h-4 w-4 text-primary" /> Where Students Drop Off
        </CardTitle>
        {courses.length > 0 && (
          <BrandedSelect
            value={selectedId}
            onChange={e => setSelectedId(e.target.value)}
            className="h-8 rounded-md border border-input bg-background text-xs px-2 max-w-[180px] truncate"
          >
            {courses.map(c => <option key={c.course_id} value={c.course_id}>{c.title}</option>)}
          </BrandedSelect>
        )}
      </CardHeader>
      <CardContent>
        {loading ? (
          <p className="text-sm text-muted-foreground text-center py-6">Loading...</p>
        ) : !data || chartData.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">
            {courses.length === 0 ? 'Create a course first to see analytics.' : 'No lesson data yet.'}
          </p>
        ) : (
          <>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="name" stroke="var(--muted-foreground)" fontSize={11} />
                <YAxis stroke="var(--muted-foreground)" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.title || ''}
                  formatter={(v) => [`${v} students reached this lesson`, '']}
                />
                <Bar dataKey="reached" fill="var(--primary)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
            {data.biggest_drop && (
              <div className="mt-3 p-3 rounded-lg bg-warning/10 border border-warning/30 text-xs">
                <p className="font-bold text-warning-foreground">Biggest drop-off:</p>
                <p className="text-muted-foreground mt-0.5">
                  <span className="font-medium">{data.biggest_drop.students_lost}</span> students left
                  between <span className="font-medium">"{data.biggest_drop.from_lesson}"</span> and
                  <span className="font-medium"> "{data.biggest_drop.to_lesson}"</span>.
                  Consider reviewing that transition.
                </p>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
