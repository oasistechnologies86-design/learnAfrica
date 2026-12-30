import { useEffect, useMemo, useState } from 'react';
import { BrandedSelect } from '@/components/common/BrandedSelect';
import { API_BASE } from '@/lib/api';
import {
  AlertTriangle, ArrowRight, CalendarDays, CheckCircle2, ChevronLeft,
  ChevronRight, Edit2, Loader2, RefreshCw, Save, Users, X,
} from 'lucide-react';

const inputClass = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15';

async function request(path, method = 'GET', body) {
  const token = sessionStorage.getItem('auth_token');
  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'The request could not be completed.');
  return data;
}

export default function AcademicProgression() {
  const [options, setOptions] = useState({ institutions: [], forms: [], classes: [], programmes: [], levels: [] });
  const [institutionId, setInstitutionId] = useState('');
  const [years, setYears] = useState([]);
  const [targetYearId, setTargetYearId] = useState('');
  const [yearName, setYearName] = useState('');
  const [makeCurrent, setMakeCurrent] = useState(false);
  const [preview, setPreview] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [excludedIds, setExcludedIds] = useState(() => new Set());
  const [history, setHistory] = useState([]);
  const [recordSearch, setRecordSearch] = useState('');
  const [recordAppliedSearch, setRecordAppliedSearch] = useState('');
  const [recordEducationType, setRecordEducationType] = useState('');
  const [recordAcademicYearId, setRecordAcademicYearId] = useState('');
  const [recordAcademicGroupId, setRecordAcademicGroupId] = useState('');
  const [recordPage, setRecordPage] = useState(1);
  const [records, setRecords] = useState([]);
  const [recordsTotal, setRecordsTotal] = useState(0);
  const [recordsPages, setRecordsPages] = useState(1);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [recordsRefresh, setRecordsRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [editStudent, setEditStudent] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [studentHistory, setStudentHistory] = useState([]);
  const [editSaving, setEditSaving] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);

  const institution = options.institutions.find(item => String(item.id) === String(institutionId));
  const currentYear = years.find(item => Number(item.is_current) === 1);
  const upcomingYears = years.filter(item => Number(item.is_current) !== 1 && (!currentYear || Number(item.sort_order || 0) > Number(currentYear.sort_order || 0))).sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
  const targetYear = upcomingYears.find(item => String(item.id) === String(targetYearId));
  const selectedCount = Math.max(0, Number(preview?.total_eligible || 0) - excludedIds.size);
  const visibleStudents = preview?.students || [];
  const forms = useMemo(() => options.forms.filter(item =>
    String(item.institution_id) === String(institutionId) && Number(item.is_active) === 1
  ), [options.forms, institutionId]);
  const levels = useMemo(() => options.levels.filter(item =>
    (!item.institution_id || String(item.institution_id) === String(institutionId)) && Number(item.is_active) === 1
  ), [options.levels, institutionId]);
  const classes = useMemo(() => options.classes.filter(item =>
    String(item.institution_id) === String(institutionId) && String(item.form_id) === String(editForm.current_form_id) && Number(item.is_active) === 1
  ), [options.classes, institutionId, editForm.current_form_id]);

  const loadYears = async (id) => {
    if (!id) { setYears([]); return; }
    const data = await request(`/api/admin/academic/years?institution_id=${encodeURIComponent(id)}`);
    const list = Array.isArray(data.years) ? data.years : [];
    setYears(list);
    const activeYear = list.find(item => Number(item.is_current) === 1);
    const upcoming = list.filter(item => Number(item.is_current) !== 1 && (!activeYear || Number(item.sort_order || 0) > Number(activeYear.sort_order || 0))).sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
    setTargetYearId(current => upcoming.some(item => String(item.id) === String(current)) ? current : (upcoming[0]?.id || ''));
  };

  useEffect(() => {
    let active = true;
    request('/api/admin/education')
      .then(data => {
        if (!active) return;
        const next = {
          institutions: Array.isArray(data.institutions) ? data.institutions : [],
          forms: Array.isArray(data.forms) ? data.forms : [],
          classes: Array.isArray(data.classes) ? data.classes : [],
          programmes: Array.isArray(data.programmes) ? data.programmes : [],
          levels: Array.isArray(data.levels) ? data.levels : [],
        };
        setOptions(next);
        const first = next.institutions.find(item => Number(item.is_active) === 1);
        if (first) setInstitutionId(String(first.id));
      })
      .catch(err => { if (active) setError(err.message || 'Could not load institutions.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!institutionId) return;
    let active = true;
    setPreview(null);
    setExcludedIds(new Set());
    setTargetYearId('');
    request(`/api/admin/academic/years?institution_id=${encodeURIComponent(institutionId)}`)
      .then(data => {
        if (!active) return;
        const list = Array.isArray(data.years) ? data.years : [];
        setYears(list);
        const activeYear = list.find(item => Number(item.is_current) === 1);
        const upcoming = list.filter(item => Number(item.is_current) !== 1 && (!activeYear || Number(item.sort_order || 0) > Number(activeYear.sort_order || 0))).sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
        setTargetYearId(upcoming[0]?.id || '');
        setMakeCurrent(!activeYear);
      })
      .catch(err => { if (active) setError(err.message || 'Could not load academic years.'); });
    request(`/api/admin/academic/progression/history?institution_id=${encodeURIComponent(institutionId)}`)
      .then(data => { if (active) setHistory(Array.isArray(data.history) ? data.history : []); })
      .catch(() => { if (active) setHistory([]); });
    return () => { active = false; };
  }, [institutionId]);

  useEffect(() => {
    if (!institutionId || !targetYearId || !currentYear) { setPreview(null); setLoading(false); return; }
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({
      institution_id: institutionId,
      to_academic_year_id: targetYearId,
      page: String(page),
      page_size: '50',
      search: appliedSearch,
    });
    request(`/api/admin/academic/progression/preview?${params.toString()}`)
      .then(data => {
        if (!active) return;
        setPreview(data);
        setError('');
      })
      .catch(err => { if (active) { setPreview(null); setError(err.message || 'Could not prepare the progression preview.'); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [institutionId, targetYearId, currentYear?.id, page, appliedSearch, refreshNonce]);

  useEffect(() => {
    if (!institutionId) { setRecords([]); setRecordsTotal(0); return; }
    let active = true;
    setRecordsLoading(true);
    const params = new URLSearchParams({
      institution_id: institutionId,
      search: recordAppliedSearch,
      page: String(recordPage),
      page_size: '25',
      ...(recordEducationType ? { education_type: recordEducationType } : {}),
      ...(recordAcademicYearId ? { academic_year_id: recordAcademicYearId } : {}),
      ...(recordAcademicGroupId ? { academic_group_id: recordAcademicGroupId } : {}),
    });
    request(`/api/admin/academic/students?${params.toString()}`)
      .then(data => {
        if (!active) return;
        setRecords(Array.isArray(data.students) ? data.students : []);
        setRecordsTotal(Number(data.total || 0));
        setRecordsPages(Number(data.total_pages || 1));
      })
      .catch(err => { if (active) setError(err.message || 'Could not load student academic records.'); })
      .finally(() => { if (active) setRecordsLoading(false); });
    return () => { active = false; };
  }, [institutionId, recordAppliedSearch, recordPage, recordsRefresh, recordEducationType, recordAcademicYearId, recordAcademicGroupId]);

  const createYear = async (event) => {
    event.preventDefault();
    if (!institutionId || !yearName.trim()) return;
    setSaving(true); setError(''); setMessage('');
    try {
      const result = await request('/api/admin/academic/years', 'POST', {
        institution_id: institutionId,
        name: yearName.trim(),
        is_current: makeCurrent,
      });
      setMessage(makeCurrent
        ? `Academic year created. ${result.assigned_existing_students || 0} existing students without a year were assigned to it.`
        : 'Upcoming academic year created. Students have not been moved.');
      setYearName('');
      await loadYears(institutionId);
    } catch (err) {
      setError(err.message || 'Could not create academic year.');
    } finally { setSaving(false); }
  };

  const toggleStudent = (studentId, checked) => {
    setExcludedIds(previous => {
      const next = new Set(previous);
      if (checked) next.delete(String(studentId));
      else next.add(String(studentId));
      return next;
    });
  };

  const selectVisible = (checked) => {
    setExcludedIds(previous => {
      const next = new Set(previous);
      visibleStudents.forEach(student => {
        if (checked) next.delete(String(student.id));
        else next.add(String(student.id));
      });
      return next;
    });
  };

  const executeProgression = async () => {
    setSaving(true); setError(''); setMessage('');
    try {
      const result = await request('/api/admin/academic/progression/execute', 'POST', {
        institution_id: institutionId,
        to_academic_year_id: targetYearId,
        excluded_student_ids: [...excludedIds],
      });
      setMessage(`Progression completed: ${result.promoted} students updated and ${result.excluded} excluded. ${result.from_academic_year} → ${result.to_academic_year}.`);
      setConfirmOpen(false);
      setExcludedIds(new Set());
      await loadYears(institutionId);
      const data = await request(`/api/admin/academic/progression/history?institution_id=${encodeURIComponent(institutionId)}`);
      setHistory(data.history || []);
      setPreview(null);
      setRefreshNonce(value => value + 1);
    } catch (err) {
      setError(err.message || 'Progression could not be completed.');
    } finally { setSaving(false); }
  };

  const openCorrection = (student) => {
    setEditStudent(student);
    setStudentHistory([]);
    setEditForm({
      current_academic_year_id: student.current_academic_year_id || preview?.from_academic_year?.id || currentYear?.id || '',
      current_level_id: student.current_level_id || '',
      current_form_id: student.current_form_id || '',
      current_class_id: student.current_class_id || '',
      index_number: student.index_number || '',
      academic_status: student.academic_status || 'active',
      reason: '',
    });
    request(`/api/admin/academic/students/${student.id}/history`)
      .then(data => setStudentHistory(Array.isArray(data.history) ? data.history : []))
      .catch(() => setStudentHistory([]));
  };

  const saveCorrection = async (event) => {
    event.preventDefault();
    if (!editStudent) return;
    if (!String(editForm.current_academic_year_id || '').trim()) {
      setError('Academic Year is required. Select an academic year before saving this student assignment.');
      return;
    }
    setEditSaving(true); setError('');
    const payload = {
      current_academic_year_id: editForm.current_academic_year_id,
      academic_status: editForm.academic_status,
      reason: editForm.reason,
    };
    if (editStudent.education_type === 'tertiary') {
      payload.current_level_id = editForm.current_level_id;
      if (String(editForm.index_number || '').trim()) payload.index_number = editForm.index_number;
    } else if (editStudent.education_type === 'shs') {
      payload.current_form_id = editForm.current_form_id;
      payload.current_class_id = editForm.current_class_id;
    }
    try {
      await request(`/api/admin/academic/students/${editStudent.id}`, 'PUT', payload);
      setMessage('Student academic record corrected.');
      setEditStudent(null);
      setExcludedIds(previous => { const next = new Set(previous); next.delete(String(editStudent.id)); return next; });
      setPage(1);
      setAppliedSearch('');
      setSearch('');
      setRefreshNonce(value => value + 1);
      setRecordsRefresh(value => value + 1);
      const data = await request(`/api/admin/academic/progression/history?institution_id=${encodeURIComponent(institutionId)}`);
      setHistory(data.history || []);
    } catch (err) {
      setError(err.message || 'Could not update the student record.');
    } finally { setEditSaving(false); }
  };

  if (loading && !options.institutions.length) {
    return <div className="flex min-h-32 items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /> Loading academic progression</div>;
  }

  return (
    <section className="space-y-4 rounded-xl border border-border bg-card p-3 sm:p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><CalendarDays className="h-5 w-5" /></span>
        <div className="min-w-0">
          <h3 className="text-base font-bold">Academic years and student progression</h3>
          <p className="mt-1 text-xs text-muted-foreground">Set each institution's academic year, review every affected student, exclude exceptions, then progress all of that institution's level or form groups together.</p>
        </div>
        <button type="button" onClick={async () => {
          setLoading(true); setError('');
          try {
            const data = await request('/api/admin/education');
            setOptions({
              institutions: Array.isArray(data.institutions) ? data.institutions : [],
              forms: Array.isArray(data.forms) ? data.forms : [],
              classes: Array.isArray(data.classes) ? data.classes : [],
              programmes: Array.isArray(data.programmes) ? data.programmes : [],
              levels: Array.isArray(data.levels) ? data.levels : [],
            });
            if (institutionId) await loadYears(institutionId);
            setRefreshNonce(value => value + 1);
            setRecordsRefresh(value => value + 1);
          } catch (err) { setError(err.message || 'Could not refresh education options.'); }
          finally { setLoading(false); }
        }} className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-border px-3 text-xs font-semibold hover:bg-muted">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh options
        </button>
      </div>

      {message && <div role="status" className="rounded-lg border border-success/20 bg-success/5 px-3 py-2 text-sm text-success">{message}</div>}
      {error && <div role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</div>}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-xs font-semibold">
          Institution
          <BrandedSelect value={institutionId} onChange={event => { setInstitutionId(event.target.value); setPage(1); setAppliedSearch(''); setSearch(''); setRecordPage(1); setRecordAppliedSearch(''); setRecordSearch(''); }} className={inputClass}>
            <option value="">Choose institution</option>
            {options.institutions.filter(item => Number(item.is_active) === 1).map(item => <option key={item.id} value={item.id}>{item.name} · {item.institution_type === 'shs' ? 'SHS' : 'University'}</option>)}
          </BrandedSelect>
        </label>
        <div className="space-y-1 text-xs font-semibold">
          Current academic year
          <div className="flex h-10 items-center rounded-lg border border-border bg-muted/40 px-3 text-sm font-medium">
            {currentYear?.name || 'Not set'}
          </div>
        </div>
      </div>

      <form onSubmit={createYear} className="grid gap-2 rounded-lg border border-border bg-muted/10 p-3 sm:grid-cols-[1fr_auto]">
        <div className="space-y-1">
          <label className="text-xs font-semibold">Add academic year</label>
          <input value={yearName} onChange={event => setYearName(event.target.value)} className={inputClass} maxLength={40} placeholder="e.g. 2027/2028 or 2027" />
          <label className="flex items-center gap-2 pt-1 text-xs font-normal text-muted-foreground">
            <input type="checkbox" checked={makeCurrent} onChange={event => setMakeCurrent(event.target.checked)} disabled={!!currentYear} className="h-4 w-4 accent-primary disabled:opacity-50" />
            Set as current year (only when setting up the first/current year)
          </label>
        </div>
        <button type="submit" disabled={!institutionId || !yearName.trim() || saving} className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarDays className="h-4 w-4" />} Add year
        </button>
      </form>

      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <label className="space-y-1 text-xs font-semibold">
          Progress students into
          <BrandedSelect value={targetYearId} onChange={event => { setTargetYearId(event.target.value); setPage(1); setExcludedIds(new Set()); }} disabled={!currentYear} className={inputClass}>
            <option value="">Choose next academic year</option>
            {upcomingYears.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </BrandedSelect>
        </label>
        <div className="flex items-end">
          <button type="button" onClick={() => { setPage(1); setAppliedSearch(search.trim()); }} disabled={!targetYearId || loading} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold hover:bg-muted disabled:opacity-50">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh preview
          </button>
        </div>
      </div>

      {currentYear && targetYear && preview && (
        <div className="space-y-3">
          <div className="rounded-lg border border-border bg-muted/10 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs text-muted-foreground">Academic year progression</p>
                <p className="font-semibold">{currentYear.name} <ArrowRight className="mx-1 inline h-3.5 w-3.5" /> {targetYear.name}</p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold tabular-nums">{preview.total_eligible}</p>
                <p className="text-[11px] text-muted-foreground">Students eligible</p>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {(preview.groups || []).map(group => (
                <div key={group.name} className="rounded-md bg-background px-3 py-2">
                  <p className="truncate text-xs font-semibold">{group.name}</p>
                  <p className="text-sm tabular-nums text-muted-foreground">{group.count} students</p>
                </div>
              ))}
            </div>
            {preview.needs_review_count > 0 && (
              <p className="mt-3 flex items-start gap-2 text-xs text-warning-foreground">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                {preview.needs_review_count} student(s) need a level, form or class mapping check before they can be included.
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1">
              <input value={search} onChange={event => setSearch(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); setPage(1); setAppliedSearch(search.trim()); } }} className={inputClass} placeholder="Search student name, email or index number" />
            </div>
            <button type="button" onClick={() => { setPage(1); setAppliedSearch(search.trim()); }} className="h-10 rounded-lg border border-border px-3 text-sm font-semibold hover:bg-muted">Search</button>
            <button type="button" onClick={() => { setSearch(''); setAppliedSearch(''); setPage(1); }} className="h-10 rounded-lg border border-border px-3 text-sm font-semibold hover:bg-muted">Clear</button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              <div>
                <p className="text-sm font-bold tabular-nums">{selectedCount} selected</p>
                <p className="text-[11px] text-muted-foreground">{excludedIds.size} excluded · {preview.matched_count} shown by current search</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => selectVisible(true)} className="rounded-md border border-border px-2.5 py-1.5 text-xs font-semibold hover:bg-muted">Select visible</button>
              <button type="button" onClick={() => selectVisible(false)} className="rounded-md border border-border px-2.5 py-1.5 text-xs font-semibold hover:bg-muted">Exclude visible</button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="w-10 p-3">Include</th>
                  <th className="p-3">Student</th>
                  <th className="p-3">Current group</th>
                  <th className="p-3">After progression</th>
                  <th className="p-3">Action</th>
                </tr>
              </thead>
              <tbody>
                {visibleStudents.map(student => (
                  <tr key={student.id} className="border-t border-border">
                    <td className="p-3">
                      <input type="checkbox" checked={!excludedIds.has(String(student.id))} onChange={event => toggleStudent(student.id, event.target.checked)} aria-label={`Include ${student.name}`} className="h-4 w-4 accent-primary" />
                    </td>
                    <td className="p-3">
                      <p className="font-semibold">{student.name || 'Student'}</p>
                      <p className="text-xs text-muted-foreground">{student.email} {student.index_number ? `· ${student.index_number}` : ''}</p>
                    </td>
                    <td className="p-3">
                      <p>{student.current_level_name || student.current_form_name || 'Not set'}</p>
                      {student.current_class_name && <p className="text-xs text-muted-foreground">{student.current_class_name}</p>}
                    </td>
                    <td className="p-3">
                      <p>{student.next_group_name}</p>
                      {student.education_type === 'shs' && student.next_class_name && <p className="text-xs text-muted-foreground">{student.next_class_name}</p>}
                      {student.needs_review && <p className="mt-1 text-[11px] font-semibold text-warning">Needs review</p>}
                    </td>
                    <td className="p-3">
                      <button type="button" onClick={() => openCorrection(student)} className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1.5 text-xs font-semibold hover:bg-muted"><Edit2 className="h-3 w-3" /> Correct</button>
                    </td>
                  </tr>
                ))}
                {visibleStudents.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-sm text-muted-foreground">No students match this search.</td></tr>}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">Page {preview.page} of {preview.total_pages}</p>
            <div className="flex gap-2">
              <button type="button" disabled={page <= 1 || loading} onClick={() => setPage(value => Math.max(1, value - 1))} className="inline-flex h-9 items-center gap-1 rounded-lg border border-border px-3 text-xs font-semibold disabled:opacity-40"><ChevronLeft className="h-4 w-4" /> Previous</button>
              <button type="button" disabled={page >= preview.total_pages || loading} onClick={() => setPage(value => value + 1)} className="inline-flex h-9 items-center gap-1 rounded-lg border border-border px-3 text-xs font-semibold disabled:opacity-40">Next <ChevronRight className="h-4 w-4" /></button>
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">Students you exclude remain in their current academic year and level/form. Existing course enrolments and payment history are not changed.</p>
            <button type="button" onClick={() => setConfirmOpen(true)} disabled={!selectedCount || saving || loading} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50">
              Review and confirm progression
            </button>
          </div>
        </div>
      )}

      {currentYear && !targetYear && (
        <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">Create the next academic year above, then select it here to preview the students who will be affected.</p>
      )}
      {!currentYear && institutionId && (
        <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">No current academic year is set for this institution. Create its current year above first.</p>
      )}

      <div className="space-y-3 border-t border-border pt-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h4 className="text-sm font-bold">Student academic records</h4>
            <p className="text-xs text-muted-foreground">Find and correct any student's academic year, level/form, class or index number, including students who are repeating, deferred or completed.</p>
          </div>
          <span className="text-xs tabular-nums text-muted-foreground">{recordsTotal} students</span>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          <BrandedSelect value={recordEducationType} onChange={event => { setRecordEducationType(event.target.value); setRecordPage(1); }} className={inputClass}>
            <option value="">All education types</option><option value="tertiary">University</option><option value="shs">SHS</option>
          </BrandedSelect>
          <BrandedSelect value={recordAcademicYearId} onChange={event => { setRecordAcademicYearId(event.target.value); setRecordPage(1); }} className={inputClass}>
            <option value="">All academic years</option>{years.map(year => <option key={year.id} value={year.id}>{year.name}</option>)}
          </BrandedSelect>
          <BrandedSelect value={recordAcademicGroupId} onChange={event => { setRecordAcademicGroupId(event.target.value); setRecordPage(1); }} className={inputClass}>
            <option value="">All levels / forms</option>
            {(institution?.institution_type === 'shs' ? forms : levels).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </BrandedSelect>
        </div>
        <div className="flex gap-2">
          <input value={recordSearch} onChange={event => setRecordSearch(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); setRecordPage(1); setRecordAppliedSearch(recordSearch.trim()); } }} className={inputClass} placeholder="Find student by name, email or index number" />
          <button type="button" onClick={() => { setRecordPage(1); setRecordAppliedSearch(recordSearch.trim()); }} className="h-10 shrink-0 rounded-lg border border-border px-3 text-sm font-semibold hover:bg-muted">Search</button>
        </div>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[680px] text-sm">
            <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
              <tr><th className="p-3">Student</th><th className="p-3">Registration year</th><th className="p-3">Academic year</th><th className="p-3">Current group</th><th className="p-3">Status</th><th className="p-3">Action</th></tr>
            </thead>
            <tbody>
              {records.map(student => (
                <tr key={student.id} className="border-t border-border">
                  <td className="p-3"><p className="font-semibold">{student.name || 'Student'}</p><p className="text-xs text-muted-foreground">{student.email} {student.index_number ? `· ${student.index_number}` : ''}</p></td>
                  <td className="p-3">{student.registration_year || 'Unknown'}</td>
                  <td className="p-3">{student.current_academic_year_name || 'Not assigned'}</td>
                  <td className="p-3">{student.current_level_name || student.current_form_name || 'Not set'}{student.current_class_name ? ` · ${student.current_class_name}` : ''}</td>
                  <td className="p-3 capitalize">{String(student.academic_status || 'active').replace(/_/g, ' ')}</td>
                  <td className="p-3"><button type="button" onClick={() => openCorrection(student)} className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1.5 text-xs font-semibold hover:bg-muted"><Edit2 className="h-3 w-3" /> Correct</button></td>
                </tr>
              ))}
              {!recordsLoading && records.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-sm text-muted-foreground">No student records found.</td></tr>}
              {recordsLoading && <tr><td colSpan={5} className="p-6 text-center text-sm text-muted-foreground"><Loader2 className="mr-2 inline h-4 w-4 animate-spin" /> Loading records</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">Page {recordPage} of {recordsPages}</p>
          <div className="flex gap-2">
            <button type="button" disabled={recordPage <= 1 || recordsLoading} onClick={() => setRecordPage(value => Math.max(1, value - 1))} className="inline-flex h-9 items-center gap-1 rounded-lg border border-border px-3 text-xs font-semibold disabled:opacity-40"><ChevronLeft className="h-4 w-4" /> Previous</button>
            <button type="button" disabled={recordPage >= recordsPages || recordsLoading} onClick={() => setRecordPage(value => value + 1)} className="inline-flex h-9 items-center gap-1 rounded-lg border border-border px-3 text-xs font-semibold disabled:opacity-40">Next <ChevronRight className="h-4 w-4" /></button>
          </div>
        </div>
      </div>

      {history.length > 0 && (
        <div className="space-y-2 border-t border-border pt-4">
          <h4 className="text-sm font-bold">Progression history</h4>
          {history.map(item => (
            <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2">
              <div>
                <p className="text-sm font-semibold">{item.from_year_name || 'Previous year'} <ArrowRight className="mx-1 inline h-3 w-3" /> {item.to_year_name || 'New year'}</p>
                <p className="text-[11px] text-muted-foreground">{item.completed_at ? String(item.completed_at).slice(0, 10) : 'Processing'} · {item.excluded_count || 0} excluded</p>
              </div>
              <span className="text-xs font-semibold text-success">{item.promoted_count || 0} updated</span>
            </div>
          ))}
        </div>
      )}

      {confirmOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-3" role="dialog" aria-modal="true" aria-labelledby="academic-progression-confirm-title">
          <div className="w-full max-w-md space-y-3 rounded-xl border border-border bg-card p-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 id="academic-progression-confirm-title" className="font-bold">Confirm academic progression</h4>
                <p className="mt-1 text-xs text-muted-foreground">This will update the selected students for {institution?.name}.</p>
              </div>
              <button type="button" onClick={() => setConfirmOpen(false)} className="rounded-md p-1 hover:bg-muted" aria-label="Close"><X className="h-4 w-4" /></button>
            </div>
            <div className="rounded-lg bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">Academic year</p>
              <p className="font-semibold">{currentYear?.name} <ArrowRight className="mx-1 inline h-3.5 w-3.5" /> {targetYear?.name}</p>
              <p className="mt-2 text-2xl font-bold tabular-nums">{selectedCount} students</p>
              <p className="text-xs text-muted-foreground">{excludedIds.size} students excluded. This operation cannot be repeated for the same year transition.</p>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmOpen(false)} className="h-9 rounded-lg border border-border px-3 text-sm font-semibold">Go back</button>
              <button type="button" onClick={executeProgression} disabled={saving} className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground disabled:opacity-50">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Confirm progression
              </button>
            </div>
          </div>
        </div>
      )}

      {editStudent && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-3" role="dialog" aria-modal="true" aria-labelledby="academic-student-edit-title">
          <form onSubmit={saveCorrection} className="max-h-[90vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-xl border border-border bg-card p-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 id="academic-student-edit-title" className="font-bold">Correct academic record</h4>
                <p className="text-xs text-muted-foreground">{editStudent.name} · {editStudent.email}</p>
              </div>
              <button type="button" onClick={() => setEditStudent(null)} className="rounded-md p-1 hover:bg-muted" aria-label="Close"><X className="h-4 w-4" /></button>
            </div>
            <label className="block space-y-1 text-xs font-semibold">Academic year <span className="text-destructive">*</span>
              <BrandedSelect required value={editForm.current_academic_year_id || ''} onChange={event => setEditForm(value => ({ ...value, current_academic_year_id: event.target.value }))} className={inputClass}>
                {years.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
              </BrandedSelect>
            </label>
            {editStudent.education_type === 'tertiary' ? (
              <>
                <label className="block space-y-1 text-xs font-semibold">Academic level
                  <BrandedSelect value={editForm.current_level_id || ''} onChange={event => setEditForm(value => ({ ...value, current_level_id: event.target.value }))} className={inputClass}>
                    <option value="">Choose level</option>
                    {levels.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </BrandedSelect>
                </label>
                <label className="block space-y-1 text-xs font-semibold">Index number
                  <input value={editForm.index_number || ''} onChange={event => setEditForm(value => ({ ...value, index_number: event.target.value.toUpperCase() }))} className={inputClass} maxLength={64} />
                </label>
              </>
            ) : editStudent.education_type === 'shs' ? (
              <>
                <label className="block space-y-1 text-xs font-semibold">Current form
                  <BrandedSelect value={editForm.current_form_id || ''} onChange={event => {
                    const formId = event.target.value;
                    const firstClass = options.classes.find(item => String(item.form_id) === String(formId) && Number(item.is_active) === 1);
                    setEditForm(value => ({ ...value, current_form_id: formId, current_class_id: firstClass?.id || '' }));
                  }} className={inputClass}>
                    <option value="">Choose form</option>
                    {forms.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </BrandedSelect>
                </label>
                <label className="block space-y-1 text-xs font-semibold">Current class
                  <BrandedSelect value={editForm.current_class_id || ''} onChange={event => setEditForm(value => ({ ...value, current_class_id: event.target.value }))} className={inputClass}>
                    <option value="">Choose class</option>
                    {classes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </BrandedSelect>
                </label>
              </>
            ) : null}
            <label className="block space-y-1 text-xs font-semibold">Academic status
              <BrandedSelect value={editForm.academic_status || 'active'} onChange={event => setEditForm(value => ({ ...value, academic_status: event.target.value }))} className={inputClass}>
                <option value="active">Active</option><option value="repeating">Repeating</option><option value="deferred">Deferred</option><option value="withdrawn">Withdrawn</option><option value="completed">Completed</option>
              </BrandedSelect>
            </label>
            <label className="block space-y-1 text-xs font-semibold">Reason for correction (optional)
              <input value={editForm.reason || ''} onChange={event => setEditForm(value => ({ ...value, reason: event.target.value }))} className={inputClass} maxLength={500} />
            </label>
            <div className="space-y-2 rounded-lg border border-border bg-muted/10 p-3">
              <p className="text-xs font-bold">Academic change history</p>
              {studentHistory.length ? studentHistory.slice(0, 5).map(item => (
                <div key={item.id} className="border-t border-border pt-2 first:border-0 first:pt-0">
                  <p className="text-xs font-semibold">{item.change_type === 'progression' ? 'Academic progression' : item.change_type === 'excluded' ? 'Excluded from progression' : item.change_type === 'student_index_number' ? 'Student index number update' : 'Admin correction'}</p>
                  <p className="text-[11px] text-muted-foreground">{item.from_year_name || 'Unassigned'} <ArrowRight className="mx-1 inline h-3 w-3" /> {item.to_year_name || 'Unassigned'} · {String(item.created_at || '').slice(0, 10)}</p>
                  {item.reason && <p className="text-[11px] text-muted-foreground">{item.reason}</p>}
                </div>
              )) : <p className="text-[11px] text-muted-foreground">No previous academic changes recorded.</p>}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditStudent(null)} className="h-9 rounded-lg border border-border px-3 text-sm font-semibold">Cancel</button>
              <button type="submit" disabled={editSaving} className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground disabled:opacity-50">
                {editSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save correction
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
