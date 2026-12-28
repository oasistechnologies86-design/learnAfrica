import { useEffect, useMemo, useState } from 'react';
import { CircleHelp, GraduationCap, Loader2, Save } from 'lucide-react';
import { BrandedSelect } from '@/components/common/BrandedSelect';
import AcademicHelpModal from './AcademicHelpModal';
import { useAuth } from '@/context/AuthContext';
import { API_BASE } from '@/lib/api';

export default function UniversityAcademicSwitcher() {
  const { user, updateUser, refreshCourses } = useAuth();
  const [levels, setLevels] = useState([]);
  const [levelId, setLevelId] = useState(user?.current_level_id || '');
  const [indexNumber, setIndexNumber] = useState(user?.index_number || '');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [helpOpen, setHelpOpen] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (user?.education_type !== 'tertiary' || user?.role !== 'student') { setLoading(false); return undefined; }
    let active = true;
    const token = sessionStorage.getItem('auth_token');
    fetch(API_BASE + '/api/education/options', { headers: token ? { Authorization: 'Bearer ' + token } : {} })
      .then(async response => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || 'Could not load academic levels.');
        if (active) setLevels(Array.isArray(data.levels) ? data.levels : []);
      })
      .catch(err => { if (active) setError(err.message || 'Could not load academic levels.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user?.education_type, user?.role]);

  useEffect(() => {
    setLevelId(user?.current_level_id || '');
    setIndexNumber(user?.index_number || '');
  }, [user?.id, user?.current_level_id, user?.index_number]);

  const availableLevels = useMemo(() => levels.filter(item =>
    !item.institution_id || String(item.institution_id) === String(user?.institution_id)
  ), [levels, user?.institution_id]);

  if (user?.education_type !== 'tertiary' || user?.role !== 'student') return null;

  const save = async () => {
    setError(''); setMessage('');
    const normalizedIndex = indexNumber.trim().toUpperCase();
    if (!levelId) { setError('Select your current academic level.'); return; }
    if (user?.index_number && !normalizedIndex) { setError('Your saved index number cannot be cleared. Enter your official index number.'); return; }
    setSaving(true);
    try {
      await updateUser({ current_level_id: levelId, ...(normalizedIndex ? { index_number: normalizedIndex } : {}) });
      await refreshCourses();
      setMessage('Your academic details have been updated.');
      setEditing(false);
    } catch (err) { setError(err.message || 'Could not update your academic details.'); }
    finally { setSaving(false); }
  };

  const unchanged = String(levelId) === String(user?.current_level_id || '') &&
    indexNumber.trim().toUpperCase() === String(user?.index_number || '').trim().toUpperCase();
  const university = user?.institution_name || 'Your registered university';
  const programme = user?.current_programme_name || 'Your registered programme';

  return (
    <section className="rounded-lg border border-primary/20 bg-card p-2.5 shadow-sm sm:p-3" aria-label="University academic information">
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><GraduationCap className="h-4 w-4" /></span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2"><p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Academic information</p><button type="button" onClick={() => setEditing(value => !value)} className="shrink-0 rounded-md px-2 py-1 text-[11px] font-semibold text-primary hover:bg-primary/10">{editing ? 'Close' : 'Update details'}</button></div>
          <div className="mt-1 grid min-w-0 grid-cols-1 gap-1 sm:grid-cols-2">
            <div className="min-w-0"><p className="text-[10px] font-semibold text-muted-foreground">University</p><p className="break-words text-xs font-semibold text-foreground">{university}</p></div>
            <div className="min-w-0"><p className="text-[10px] font-semibold text-muted-foreground">Programme</p><p className="break-words text-xs font-semibold text-foreground">{programme}</p></div>
          </div>
        </div>
      </div>
      {editing && <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <label className="min-w-0 space-y-1 text-[11px] font-semibold text-foreground">Academic level
          <BrandedSelect value={levelId} onChange={event => { setLevelId(event.target.value); setMessage(''); }} disabled={loading || saving || availableLevels.length === 0} className="h-9 rounded-md border border-border bg-background px-2.5 text-xs font-normal outline-none focus-visible:ring-2 focus-visible:ring-primary/20">
            <option value="">Select level</option>
            {user?.current_level_id && !availableLevels.some(item => String(item.id) === String(user.current_level_id)) && <option value={user.current_level_id}>{user.current_level_name || 'Current saved level'}</option>}
            {availableLevels.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </BrandedSelect>
        </label>
        <label className="min-w-0 space-y-1 text-[11px] font-semibold text-foreground">Index number
          <input value={indexNumber} onChange={event => { setIndexNumber(event.target.value.toUpperCase()); setMessage(''); }} disabled={saving} placeholder="Enter index number" autoCapitalize="characters" spellCheck={false} className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs font-normal uppercase outline-none focus:border-primary disabled:opacity-50" />
        </label>
        <button type="button" onClick={save} disabled={loading || saving || unchanged || !levelId} className="inline-flex h-9 items-center justify-center gap-2 self-end rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50">
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save
        </button>
      </div>}
      {loading && <p className="mt-1.5 text-[10px] text-muted-foreground">Loading academic levels…</p>}
      {error && <p role="alert" className="mt-1.5 text-[11px] text-destructive">{error}</p>}
      {message && <p role="status" className="mt-1.5 text-[11px] text-success">{message}</p>}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[10px] font-medium leading-relaxed text-red-600 dark:text-red-400">Keep your academic level and index number accurate so LearnAfrica can identify your student group and apply the correct course access and any discounts or other benefits for which they are eligible.</p>
        <button type="button" onClick={() => setHelpOpen(true)} className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-primary transition hover:bg-primary/10"><CircleHelp className="h-3.5 w-3.5" /> Help</button>
      </div>
      <AcademicHelpModal type="university" open={helpOpen} onClose={() => setHelpOpen(false)} />
    </section>
  );
}
