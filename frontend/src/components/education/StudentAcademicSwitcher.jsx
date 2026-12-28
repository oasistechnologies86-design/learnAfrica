import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { API_BASE } from '@/lib/api'
import { GraduationCap, RefreshCw, Save, Loader2, CircleHelp } from 'lucide-react'
import { BrandedSelect } from '@/components/common/BrandedSelect'
import AcademicHelpModal from './AcademicHelpModal'

export default function StudentAcademicSwitcher() {
  const { user, updateUser, refreshCourses } = useAuth()
  const [options, setOptions] = useState({ institutions: [], forms: [], classes: [] })
  const [formId, setFormId] = useState(user?.current_form_id || '')
  const [classId, setClassId] = useState(user?.current_class_id || '')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [helpOpen, setHelpOpen] = useState(false)
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    // This panel is only relevant to SHS learners. Avoid loading the full
    // education-options catalogue for tertiary and independent students.
    if (user?.education_type !== 'shs') {
      setLoading(false)
      return undefined
    }

    let active = true
    const token = sessionStorage.getItem('auth_token')
    fetch(`${API_BASE}/api/education/options`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then(async response => {
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Could not load school settings.')
        if (active) setOptions({
          institutions: Array.isArray(data.institutions) ? data.institutions : [],
          forms: Array.isArray(data.forms) ? data.forms : [],
          classes: Array.isArray(data.classes) ? data.classes : [],
        })
      })
      .catch(err => { if (active) setError(err.message || 'Could not load school settings.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [user?.education_type])

  useEffect(() => {
    setFormId(user?.current_form_id || '')
    setClassId(user?.current_class_id || '')
  }, [user?.current_form_id, user?.current_class_id])

  const institution = options.institutions.find(item => String(item.id) === String(user?.institution_id))
  const forms = useMemo(() => options.forms.filter(item =>
    String(item.institution_id) === String(user?.institution_id) && Number(item.is_active) === 1
  ), [options.forms, user?.institution_id])
  const classes = useMemo(() => options.classes.filter(item =>
    String(item.form_id) === String(formId) && String(item.institution_id) === String(user?.institution_id) && Number(item.is_active) === 1
  ), [options.classes, formId, user?.institution_id])
  const currentForm = options.forms.find(item => String(item.id) === String(user?.current_form_id))
  const currentClass = options.classes.find(item => String(item.id) === String(user?.current_class_id))

  if (user?.education_type !== 'shs') return null

  const save = async () => {
    setError('')
    setMessage('')
    if (!formId || !classId) {
      setError('Choose both your current form and class.')
      return
    }
    setSaving(true)
    try {
      await updateUser({ current_form_id: formId, current_class_id: classId })
      await refreshCourses()
      setMessage('Your learning group has been updated. Your available courses have refreshed.')
      setEditing(false)
    } catch (err) {
      setError(err.message || 'Could not update your learning group.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="rounded-lg border border-primary/20 bg-card p-2.5 shadow-sm sm:p-3" aria-label="Current school and learning group">
      <div className="flex items-start gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><GraduationCap className="h-4 w-4" /></span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2"><p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Your school</p><button type="button" onClick={() => setEditing(value => !value)} className="shrink-0 rounded-md px-2 py-1 text-[11px] font-semibold text-primary hover:bg-primary/10">{editing ? 'Close' : 'Update details'}</button></div>
          <p className="break-words text-sm font-bold">{institution?.name || user?.institution_name || 'Your registered school'}</p>
          <div className="mt-1.5 grid grid-cols-2 gap-1.5">
            <div className="min-w-0 rounded-md bg-muted/40 px-2 py-1.5">
              <p className="text-[10px] font-semibold text-muted-foreground">Current form</p>
              <p className="truncate text-sm font-bold">{currentForm?.name || user?.current_form_name || 'Not set'}</p>
            </div>
            <div className="min-w-0 rounded-lg bg-muted/40 p-2">
              <p className="text-[10px] font-semibold text-muted-foreground">Current class</p>
              <p className="truncate text-sm font-bold">{currentClass?.name || user?.current_class_name || 'Not set'}</p>
            </div>
          </div>
        </div>
      </div>

      {editing && <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <label className="space-y-1 text-xs font-semibold text-foreground">
          Switch form
          <BrandedSelect value={formId} onChange={event => { setFormId(event.target.value); setClassId(''); setMessage('') }} disabled={loading || saving || forms.length === 0}
            className="h-9 rounded-md border border-border bg-background px-2.5 text-xs font-normal outline-none focus-visible:ring-2 focus-visible:ring-primary/20">
            <option value="">Select form</option>
            {forms.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </BrandedSelect>
        </label>
        <label className="space-y-1 text-xs font-semibold text-foreground">
          Switch class
          <BrandedSelect value={classId} onChange={event => { setClassId(event.target.value); setMessage('') }} disabled={!formId || loading || saving || classes.length === 0}
            className="h-9 rounded-md border border-border bg-background px-2.5 text-xs font-normal outline-none focus-visible:ring-2 focus-visible:ring-primary/20">
            <option value="">Select class</option>
            {classes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </BrandedSelect>
        </label>
        <button type="button" onClick={save} disabled={saving || loading || !formId || !classId || (String(formId) === String(user?.current_form_id) && String(classId) === String(user?.current_class_id))}
          className="inline-flex h-9 items-center justify-center gap-2 self-end rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Update
        </button>
      </div>}
      {loading && <p className="mt-2 inline-flex items-center gap-2 text-xs text-muted-foreground"><RefreshCw className="h-3 w-3 animate-spin" /> Loading available forms and classes</p>}
      {!loading && forms.length === 0 && <p className="mt-2 text-xs text-muted-foreground">Your school has no active forms configured yet. Please contact LearnAfrica support.</p>}
      {error && <p role="alert" className="mt-2 text-xs text-destructive">{error}</p>}
      {message && <p role="status" className="mt-2 text-xs text-success">{message}</p>}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-medium leading-relaxed text-red-600 dark:text-red-400">Keep your form and class up to date so you see courses intended for your current SHS learning group.</p>
        <button type="button" onClick={() => setHelpOpen(true)} className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-primary transition hover:bg-primary/10"><CircleHelp className="h-3.5 w-3.5" /> Help</button>
      </div>
      <AcademicHelpModal type="shs" open={helpOpen} onClose={() => setHelpOpen(false)} />
    </section>
  )
}
