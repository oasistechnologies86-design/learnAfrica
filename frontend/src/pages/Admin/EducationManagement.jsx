import { BrandedSelect } from '@/components/common/BrandedSelect';
import { useCallback, useEffect, useMemo, useState } from 'react'
import { API_BASE } from '@/lib/api'
import { Building2, Plus, RefreshCw, Save, School, Trash2, Loader2 } from 'lucide-react'

const inputClass = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15'

async function request(path, method = 'GET', body) {
  const token = sessionStorage.getItem('auth_token')
  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || 'The request could not be completed.')
  return data
}

export default function EducationManagement() {
  const [data, setData] = useState({ institutions: [], forms: [], classes: [], programmes: [], levels: [] })
  const [name, setName] = useState('')
  const [type, setType] = useState('tertiary')
  const [formNames, setFormNames] = useState({})
  const [classNames, setClassNames] = useState({})
  const [programmeNames, setProgrammeNames] = useState({})
  const [levelNames, setLevelNames] = useState({})
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState('')
  const [showInactive, setShowInactive] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await request('/api/admin/education')
      setData({
        institutions: Array.isArray(result.institutions) ? result.institutions : [],
        forms: Array.isArray(result.forms) ? result.forms : [],
        classes: Array.isArray(result.classes) ? result.classes : [],
        programmes: Array.isArray(result.programmes) ? result.programmes : [],
        levels: Array.isArray(result.levels) ? result.levels : [],
      })
    } catch (err) {
      setError(err.message || 'Could not load education settings.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const activeInstitutions = useMemo(() => data.institutions.filter(item => showInactive || Number(item.is_active) === 1), [data.institutions, showInactive])

  const run = async (key, action, successText) => {
    setSaving(key)
    setError('')
    setMessage('')
    try {
      await action()
      setMessage(successText)
      await load()
    } catch (err) {
      setError(err.message || 'The change could not be saved.')
    } finally {
      setSaving('')
    }
  }

  const addInstitution = event => {
    event.preventDefault()
    const clean = name.trim()
    if (!clean) return
    run('institution-new', () => request('/api/admin/education/institutions', 'POST', { name: clean, institution_type: type }), 'Institution added.')
      .then(() => setName(''))
  }

  const saveInstitution = item => run(item.id, () =>
    request(`/api/admin/education/institutions/${item.id}`, 'PUT', { name: item.name, is_active: item.is_active }), 'Institution updated.')

  const deactivateInstitution = item => run(item.id, () =>
    request(`/api/admin/education/institutions/${item.id}`, 'DELETE'), 'Institution deactivated. Existing student and course records remain intact.')

  const addForm = (institutionId, event) => {
    event.preventDefault()
    const formName = String(formNames[institutionId] || '').trim()
    if (!formName) return
    run(`form-new-${institutionId}`, () =>
      request(`/api/admin/education/institutions/${institutionId}/forms`, 'POST', { name: formName }), 'Form added.')
      .then(() => setFormNames(prev => ({ ...prev, [institutionId]: '' })))
  }

  const saveForm = item => run(item.id, () =>
    request(`/api/admin/education/forms/${item.id}`, 'PUT', { name: item.name, sort_order: item.sort_order, is_active: item.is_active }), 'Form updated.')

  const deactivateForm = item => run(item.id, () =>
    request(`/api/admin/education/forms/${item.id}`, 'DELETE'), 'Form deactivated.')

  const addClass = (formId, event) => {
    event.preventDefault()
    const className = String(classNames[formId] || '').trim()
    if (!className) return
    run(`class-new-${formId}`, () =>
      request(`/api/admin/education/forms/${formId}/classes`, 'POST', { name: className }), 'Class added.')
      .then(() => setClassNames(prev => ({ ...prev, [formId]: '' })))
  }

  const saveClass = item => run(item.id, () =>
    request(`/api/admin/education/classes/${item.id}`, 'PUT', { name: item.name, sort_order: item.sort_order, is_active: item.is_active }), 'Class updated.')

  const deactivateClass = item => run(item.id, () =>
    request(`/api/admin/education/classes/${item.id}`, 'DELETE'), 'Class deactivated.')

  const addProgramme = (institutionId, event) => {
    event.preventDefault()
    const value = String(programmeNames[institutionId] || '').trim()
    if (!value) return
    run(`programme-new-${institutionId}`, () => request(`/api/admin/education/institutions/${institutionId}/programmes`, 'POST', { name: value }), 'Programme added.')
      .then(() => setProgrammeNames(prev => ({ ...prev, [institutionId]: '' })))
  }

  const saveProgramme = item => run(item.id, () =>
    request(`/api/admin/education/programmes/${item.id}`, 'PUT', { name: item.name, is_active: item.is_active }), 'Programme updated.')

  const deactivateProgramme = item => run(item.id, () =>
    request(`/api/admin/education/programmes/${item.id}`, 'DELETE'), 'Programme deactivated.')

  const addLevel = (institutionId, event) => {
    event.preventDefault()
    const value = String(levelNames[institutionId] || '').trim()
    if (!value) return
    run(`level-new-${institutionId}`, () => request('/api/admin/education/levels', 'POST', { name: value, institution_id: institutionId }), 'Academic level added.')
      .then(() => setLevelNames(prev => ({ ...prev, [institutionId]: '' })))
  }

  const saveLevel = item => run(item.id, () =>
    request(`/api/admin/education/levels/${item.id}`, 'PUT', { name: item.name, is_active: item.is_active }), 'Academic level updated.')

  const deactivateLevel = item => run(item.id, () =>
    request(`/api/admin/education/levels/${item.id}`, 'DELETE'), 'Academic level deactivated.')

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Institutions and academic options</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Manage tertiary programmes and levels, plus SHS forms and classes. These options appear during registration and in instructor course targeting.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <input type="checkbox" checked={showInactive} onChange={event => setShowInactive(event.target.checked)} className="h-4 w-4 accent-primary" />
            Show inactive
          </label>
          <button type="button" onClick={load} disabled={loading} className="inline-flex h-9 items-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold hover:bg-muted disabled:opacity-50">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {message && <div role="status" className="rounded-lg border border-success/20 bg-success/5 px-3 py-2 text-sm text-success">{message}</div>}
      {error && <div role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</div>}

      <form onSubmit={addInstitution} className="grid grid-cols-1 gap-2 rounded-xl border border-border bg-card p-3 sm:grid-cols-[minmax(0,1fr)_190px_auto] sm:p-4">
        <input value={name} onChange={event => setName(event.target.value)} className={inputClass} placeholder="Institution name" aria-label="Institution name" />
        <BrandedSelect value={type} onChange={event => setType(event.target.value)} className={inputClass} aria-label="Institution category">
          <option value="tertiary">University / Tertiary</option>
          <option value="shs">Senior High School</option>
        </BrandedSelect>
        <button type="submit" disabled={!name.trim() || !!saving} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50">
          {saving === 'institution-new' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Add institution
        </button>
      </form>

      {loading ? (
        <div className="flex min-h-32 items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /> Loading education settings</div>
      ) : activeInstitutions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No active institutions yet. Add your first institution above.</div>
      ) : (
        <div className="space-y-3">
          {activeInstitutions.map(institution => {
            const forms = data.forms.filter(item => item.institution_id === institution.id && (showInactive || Number(item.is_active) === 1))
            return (
              <section key={institution.id} className="overflow-hidden rounded-xl border border-border bg-card">
                <div className="flex flex-col gap-2 border-b border-border p-3 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    {institution.institution_type === 'shs' ? <School className="h-4 w-4 shrink-0 text-primary" /> : <Building2 className="h-4 w-4 shrink-0 text-primary" />}
                    <input value={institution.name} onChange={event => setData(prev => ({ ...prev, institutions: prev.institutions.map(item => item.id === institution.id ? { ...item, name: event.target.value } : item) }))} className={`${inputClass} min-w-0 font-semibold`} aria-label="Institution name" />
                    <span className="shrink-0 rounded-full bg-muted px-2 py-1 text-[10px] font-bold uppercase text-muted-foreground">{institution.institution_type === 'shs' ? 'SHS' : 'Tertiary'}</span>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => saveInstitution(institution)} disabled={!!saving} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold hover:bg-muted disabled:opacity-50"><Save className="h-3.5 w-3.5" /> Save</button>
                    {Number(institution.is_active) === 1 ? (
                      <button type="button" onClick={() => deactivateInstitution(institution)} disabled={!!saving} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-destructive/30 px-3 text-xs font-semibold text-destructive hover:bg-destructive/5 disabled:opacity-50"><Trash2 className="h-3.5 w-3.5" /> Deactivate</button>
                    ) : (
                      <button type="button" onClick={() => run(institution.id, () => request(`/api/admin/education/institutions/${institution.id}`, 'PUT', { name: institution.name, is_active: true }), 'Institution reactivated. Reactivate its forms and classes separately as needed.')} disabled={!!saving} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-primary/30 px-3 text-xs font-semibold text-primary hover:bg-primary/5 disabled:opacity-50"><RefreshCw className="h-3.5 w-3.5" /> Reactivate</button>
                    )}
                  </div>
                </div>

                {institution.institution_type === 'tertiary' && (
                  <div className="space-y-3 p-3 sm:p-4">
                    <div className="space-y-2">
                      <h3 className="text-sm font-bold">Programmes offered</h3>
                      {Number(institution.is_active) === 1 && (
                        <form onSubmit={event => addProgramme(institution.id, event)} className="flex gap-2">
                          <input value={programmeNames[institution.id] || ''} onChange={event => setProgrammeNames(prev => ({ ...prev, [institution.id]: event.target.value }))} className={inputClass} placeholder="Add programme (e.g. BSc Information Technology)" aria-label={`New programme for ${institution.name}`} />
                          <button type="submit" disabled={!(programmeNames[institution.id] || '').trim() || !!saving} className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50"><Plus className="h-3.5 w-3.5" /> Add</button>
                        </form>
                      )}
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {data.programmes.filter(item => item.institution_id === institution.id && (showInactive || Number(item.is_active) === 1)).map(item => (
                          <div key={item.id} className="flex min-w-0 gap-2">
                            <input value={item.name} onChange={event => setData(prev => ({ ...prev, programmes: prev.programmes.map(value => value.id === item.id ? { ...value, name: event.target.value } : value) }))} className={inputClass} aria-label="Programme name" />
                            <button type="button" onClick={() => saveProgramme(item)} disabled={!!saving} title="Save programme" className="rounded-lg border border-border px-2 hover:bg-muted"><Save className="h-4 w-4" /></button>
                            {Number(item.is_active) === 1 ? <button type="button" onClick={() => deactivateProgramme(item)} disabled={!!saving} title="Deactivate programme" className="rounded-lg border border-destructive/30 px-2 text-destructive"><Trash2 className="h-4 w-4" /></button> : <button type="button" onClick={() => run(item.id, () => request(`/api/admin/education/programmes/${item.id}`, 'PUT', { name: item.name, is_active: true }), 'Programme reactivated.')} disabled={!!saving} title="Reactivate programme" className="rounded-lg border border-primary/30 px-2 text-primary"><RefreshCw className="h-4 w-4" /></button>}
                          </div>
                        ))}
                      </div>
                      {data.programmes.filter(item => item.institution_id === institution.id && (showInactive || Number(item.is_active) === 1)).length === 0 && <p className="text-xs text-muted-foreground">No programmes configured yet.</p>}
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-sm font-bold">Academic levels</h3>
                      {Number(institution.is_active) === 1 && (
                        <form onSubmit={event => addLevel(institution.id, event)} className="flex gap-2">
                          <input value={levelNames[institution.id] || ''} onChange={event => setLevelNames(prev => ({ ...prev, [institution.id]: event.target.value }))} className={inputClass} placeholder="Add level (e.g. Level 400)" aria-label={`New academic level for ${institution.name}`} />
                          <button type="submit" disabled={!(levelNames[institution.id] || '').trim() || !!saving} className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50"><Plus className="h-3.5 w-3.5" /> Add</button>
                        </form>
                      )}
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {data.levels.filter(item => item.institution_id === institution.id && (showInactive || Number(item.is_active) === 1)).map(item => (
                          <div key={item.id} className="flex min-w-0 gap-2">
                            <input value={item.name} onChange={event => setData(prev => ({ ...prev, levels: prev.levels.map(value => value.id === item.id ? { ...value, name: event.target.value } : value) }))} className={inputClass} aria-label="Academic level name" />
                            <button type="button" onClick={() => saveLevel(item)} disabled={!!saving} title="Save level" className="rounded-lg border border-border px-2 hover:bg-muted"><Save className="h-4 w-4" /></button>
                            {Number(item.is_active) === 1 ? <button type="button" onClick={() => deactivateLevel(item)} disabled={!!saving} title="Deactivate level" className="rounded-lg border border-destructive/30 px-2 text-destructive"><Trash2 className="h-4 w-4" /></button> : <button type="button" onClick={() => run(item.id, () => request(`/api/admin/education/levels/${item.id}`, 'PUT', { name: item.name, is_active: true }), 'Academic level reactivated.')} disabled={!!saving} title="Reactivate level" className="rounded-lg border border-primary/30 px-2 text-primary"><RefreshCw className="h-4 w-4" /></button>}
                          </div>
                        ))}
                      </div>
                      {data.levels.filter(item => item.institution_id === institution.id && (showInactive || Number(item.is_active) === 1)).length === 0 && <p className="text-xs text-muted-foreground">No academic levels configured yet.</p>}
                    </div>
                  </div>
                )}

                {institution.institution_type === 'shs' && (
                  <div className="space-y-3 p-3 sm:p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold">Forms and classes</h3>
                      {Number(institution.is_active) === 1 && (
                        <form onSubmit={event => addForm(institution.id, event)} className="flex min-w-0 flex-1 gap-2 sm:max-w-sm">
                          <input value={formNames[institution.id] || ''} onChange={event => setFormNames(prev => ({ ...prev, [institution.id]: event.target.value }))} className={inputClass} placeholder="Add form (e.g. Form 1)" aria-label={`New form for ${institution.name}`} />
                          <button type="submit" disabled={!(formNames[institution.id] || '').trim() || !!saving} className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50"><Plus className="h-3.5 w-3.5" /> Add form</button>
                        </form>
                      )}
                    </div>
                    {forms.length === 0 && <p className="text-xs text-muted-foreground">No forms configured for this school yet.</p>}
                    {forms.map(form => {
                      const classes = data.classes.filter(item => item.form_id === form.id && (showInactive || Number(item.is_active) === 1))
                      return (
                        <div key={form.id} className="rounded-lg border border-border/70 p-3">
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                            <input value={form.name} onChange={event => setData(prev => ({ ...prev, forms: prev.forms.map(item => item.id === form.id ? { ...item, name: event.target.value } : item) }))} className={`${inputClass} min-w-0 flex-1`} aria-label="Form name" />
                            <div className="flex gap-2">
                              <button type="button" onClick={() => saveForm(form)} disabled={!!saving} className="inline-flex h-9 items-center gap-1 rounded-lg border border-border px-3 text-xs font-semibold hover:bg-muted"><Save className="h-3.5 w-3.5" /> Save</button>
                              {Number(form.is_active) === 1 ? (
                                <button type="button" onClick={() => deactivateForm(form)} disabled={!!saving} className="inline-flex h-9 items-center gap-1 rounded-lg border border-destructive/30 px-3 text-xs font-semibold text-destructive hover:bg-destructive/5"><Trash2 className="h-3.5 w-3.5" /> Deactivate</button>
                              ) : (
                                <button type="button" onClick={() => run(form.id, () => request(`/api/admin/education/forms/${form.id}`, 'PUT', { name: form.name, sort_order: form.sort_order, is_active: true }), 'Form reactivated. Reactivate its classes separately as needed.')} disabled={!!saving} className="inline-flex h-9 items-center gap-1 rounded-lg border border-primary/30 px-3 text-xs font-semibold text-primary hover:bg-primary/5"><RefreshCw className="h-3.5 w-3.5" /> Reactivate</button>
                              )}
                            </div>
                          </div>
                          <div className="mt-3 space-y-2 pl-0 sm:pl-3">
                            {Number(institution.is_active) === 1 && Number(form.is_active) === 1 && (
                              <form onSubmit={event => addClass(form.id, event)} className="flex gap-2">
                                <input value={classNames[form.id] || ''} onChange={event => setClassNames(prev => ({ ...prev, [form.id]: event.target.value }))} className={inputClass} placeholder="Add class (e.g. 1A)" aria-label={`New class for ${form.name}`} />
                                <button type="submit" disabled={!(classNames[form.id] || '').trim() || !!saving} className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg border border-primary/30 px-3 text-xs font-semibold text-primary hover:bg-primary/5 disabled:opacity-50"><Plus className="h-3.5 w-3.5" /> Add</button>
                              </form>
                            )}
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                              {classes.map(classItem => (
                                <div key={classItem.id} className="flex min-w-0 gap-2">
                                  <input value={classItem.name} onChange={event => setData(prev => ({ ...prev, classes: prev.classes.map(item => item.id === classItem.id ? { ...item, name: event.target.value } : item) }))} className={inputClass} aria-label="Class name" />
                                  <button type="button" onClick={() => saveClass(classItem)} disabled={!!saving} title="Save class" className="rounded-lg border border-border px-2 hover:bg-muted"><Save className="h-4 w-4" /></button>
                                  {Number(classItem.is_active) === 1 ? (
                                    <button type="button" onClick={() => deactivateClass(classItem)} disabled={!!saving} title="Deactivate class" className="rounded-lg border border-destructive/30 px-2 text-destructive hover:bg-destructive/5"><Trash2 className="h-4 w-4" /></button>
                                  ) : (
                                    <button type="button" onClick={() => run(classItem.id, () => request(`/api/admin/education/classes/${classItem.id}`, 'PUT', { name: classItem.name, sort_order: classItem.sort_order, is_active: true }), 'Class reactivated.')} disabled={!!saving} title="Reactivate class" className="rounded-lg border border-primary/30 px-2 text-primary hover:bg-primary/5"><RefreshCw className="h-4 w-4" /></button>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
