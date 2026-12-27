import { useState, useMemo, useEffect } from 'react';
import { BrandedSelect } from '@/components/common/BrandedSelect';
import { useNavigate, Link } from 'react-router-dom';
import { BookOpen, Layout, ChevronRight, Loader2, CheckCircle2, AlertCircle, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/common/Card';
import { cn } from '@/lib/utils';
import { useCurriculum } from '@/lib/useCurriculum';
import { CurriculumSection } from './CurriculumSection';
import { useAuth } from '@/context/AuthContext';
import { ImageUpload } from '@/components/common/ImageUpload';
import { Switch } from '@/components/common/Switch';
import { TimePicker, formatDuration } from '@/components/common/TimePicker';
import { API_BASE } from '@/lib/api';
import { PRESET_CATEGORIES, DIFFICULTIES } from '@/lib/categories';
import { formatPrice } from '@/lib/money';
import { safeStringify } from '@/lib/safeStringify';



const Field = ({ label, error, children }) => (
  <div className="space-y-1.5">
    <label className="text-sm font-semibold text-foreground">{label}</label>
    {children}
    {error && <p className="text-xs text-destructive font-medium">{error}</p>}
  </div>
);

const inputCls = "flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary transition-all placeholder:text-muted-foreground/50";

export function CreateCoursePage() {
  const navigate = useNavigate();
  const { refreshCourses } = useAuth();
  const [tab, setTab] = useState('basics');
  const [educationOptions, setEducationOptions] = useState({ institutions: [], forms: [], classes: [], programmes: [], levels: [] });
  const [audience, setAudience] = useState({ mode: 'all', institutionIds: [], formIds: [], classIds: [], programmeIds: [], levelIds: [] });

  useEffect(() => {
    let active = true;
    const token = sessionStorage.getItem('auth_token');
    fetch(`${API_BASE}/api/education/options`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not load institution options.');
        if (active) setEducationOptions({
          institutions: Array.isArray(data.institutions) ? data.institutions : [],
          forms: Array.isArray(data.forms) ? data.forms : [],
          classes: Array.isArray(data.classes) ? data.classes : [],
          programmes: Array.isArray(data.programmes) ? data.programmes : [],
          levels: Array.isArray(data.levels) ? data.levels : [],
        });
      })
      .catch(error => { if (active) setSubmitError(error.message || 'Could not load institution options.'); });
    return () => { active = false; };
  }, []);

  const [form, setForm] = useState({
    title: '', description: '', category: '', difficulty: '',
    price: '0', thumbnail: '', durationWeeks: '', initialRating: '4.5', initialReviews: '0',
    courseCode: '',
  });
  const [perks, setPerks] = useState({
    hasCertificate: true, lifetimeAccess: true, hasResources: false,
  });
  const [minTimeSeconds, setMinTimeSeconds] = useState(0);
  const [enforceMinTime, setEnforceMinTime] = useState(false);
  const [courseResources, setCourseResources] = useState([]);
  const [tags, setTags] = useState([]);
  const [tagInput, setTagInput] = useState('');
  const [outcomes, setOutcomes] = useState(['']);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const { sections, addSection, removeSection, updateSectionTitle, moveSection, importQuizzes,
          addLesson, updateLesson, removeLesson, moveLesson } = useCurriculum([]);
  const computedHoursSeconds = useMemo(() =>
    sections.reduce((tot, sec) =>
      tot + (sec.lessons || []).reduce((s, l) => s + Number(l.duration_seconds || 0), 0), 0
    ), [sections]);

  // ── validation ─────────────────────────────────────────────────────────────
  const validateBasics = () => {
    const errs = {};
    if (!form.title.trim())       errs.title       = 'Title is required';
    if (!form.description.trim()) errs.description = 'Description is required';
    if (!form.category)           errs.category    = 'Category is required';
    if (!form.difficulty)         errs.difficulty  = 'Difficulty is required';
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const isBasicsComplete = form.title && form.description && form.category && form.difficulty;

  // ── handlers ───────────────────────────────────────────────────────────────
  const set = (key, val) => setForm(p => ({ ...p, [key]: val }));

  const addTag = (e) => {
    e?.preventDefault?.();
    const t = tagInput.trim();
    if (t && !tags.includes(t)) setTags(p => [...p, t]);
    setTagInput('');
  };
  const removeTag = (t) => setTags(p => p.filter(x => x !== t));

  const addOutcome = () => setOutcomes(p => [...p, '']);
  const updateOutcome = (i, v) => setOutcomes(p => p.map((o, idx) => idx === i ? v : o));
  const removeOutcome = (i) => setOutcomes(p => p.filter((_, idx) => idx !== i));

  const goToTab = (t) => {
    if (t === 'curriculum' && !validateBasics()) return;
    setTab(t);
  };

  const handleSubmit = async () => {
    if (!validateBasics()) { setTab('basics'); return; }
    if (audience.mode === 'selected' && audience.institutionIds.length === 0) {
      setSubmitError('Select at least one institution or choose Everyone.');
      setTab('basics');
      return;
    }
    const invalidMultiAnswer = sections.flatMap(s => s.lessons || []).flatMap(l => l.questions || []).find(q => q.question_type === 'mcq_multi' && (!Array.isArray(q.correctAnswer) || new Set(q.correctAnswer).size < 2));
    if (invalidMultiAnswer) { setSubmitError('Each multiple-answer question must have at least two correct options.'); setTab('curriculum'); return; }
    const invalidAttemptQuiz = sections.flatMap(s => s.lessons || []).find(l => l.type === 'quiz' && l.attempts_enabled && (!(Number(l.max_attempts) >= 1 && Number(l.max_attempts) <= 50) || !(Number(l.extra_attempt_price) > 0)));
    if (invalidAttemptQuiz) { setSubmitError('For every quiz with attempt limits enabled, set 1-50 included attempts and a price greater than GHS 0.'); setTab('curriculum'); return; }
    setIsSubmitting(true);
    setSubmitError('');
    try {
      const token = sessionStorage.getItem('auth_token');
      if (!token) throw new Error('Not authenticated. Please log in again.');

      const price = parseFloat(form.price) || 0;
      const payload = {
        title:          form.title.trim(),
        description:    form.description.trim(),
        category:       form.category,
        difficulty:     form.difficulty,
        course_code:    (form.courseCode || '').trim() || null,
        audience_type: audience.mode === 'all' ? 'all' : audience.classIds.length ? 'class' : audience.formIds.length ? 'form' : 'institution',
        target_institution_ids: audience.mode === 'all' ? [] : audience.institutionIds,
        target_form_ids: audience.mode === 'all' ? [] : audience.formIds,
        target_class_ids: audience.mode === 'all' ? [] : audience.classIds,
        target_programme_ids: audience.mode === 'all' ? [] : audience.programmeIds,
        target_level_ids: audience.mode === 'all' ? [] : audience.levelIds,
        price,
        is_free:        price === 0,
        thumbnail:      form.thumbnail || '/placeholder.jpg',
        duration_weeks:   parseInt(form.durationWeeks) || 0,
        initial_rating:   parseFloat(form.initialRating) || 4.5,
        initial_reviews:  parseInt(form.initialReviews) || 0,
        tags:           tags.filter(Boolean),
        learningOutcomes: outcomes.filter(o => o.trim()),
        duration:       'TBD',
        hasCertificate:   perks.hasCertificate,
        hasLifetimeAccess: perks.lifetimeAccess,
        hasResources:     perks.hasResources,
        perks: {
          hasCertificate:  perks.hasCertificate,
          lifetimeAccess:  perks.lifetimeAccess,
          hasResources:    perks.hasResources,
        },
        course_resources: courseResources.map(r => ({ title: r.title, url: r.url, file_type: r.file_type })),
        curriculum: sections.map((s, si) => ({
          title:   s.title || `Section ${si + 1}`,
          order:   si,
          lessons: (s.lessons || []).map((l, li) => ({
            title:     l.title  || `Lesson ${li + 1}`,
            description: l.description || '',
            type:      l.type   || 'video',
            content:   l.content  || '',
            videoUrl:  l.videoUrl || '',
            video_start_seconds: Math.max(0, Number(l.video_start_seconds) || 0),
            video_end_seconds: Math.max(0, Number(l.video_end_seconds) || 0),
            duration: l.type === 'quiz' ? (l.quiz_timer_enabled ? formatDuration(l.quiz_duration_seconds) : 'No limit') : (l.duration || '30 min'),
            text_content: l.text_content || l.textContent || '',
            duration_seconds: Number(l.duration_seconds || 0),
            quiz_duration_seconds: Number(l.quiz_duration_seconds || 0),
            quiz_timer_enabled: !!l.quiz_timer_enabled,
            order:     li,
            is_final:  !!l.is_final,
            attempts_enabled: !!l.attempts_enabled,
            pass_score: Math.max(1, Math.min(100, Number(l.pass_score) || 70)),
            max_attempts: Math.max(0, Math.min(50, Number(l.max_attempts) || 0)),
            extra_attempt_price: Math.max(0, Number(l.extra_attempt_price || 0)),
            questions_per_attempt: Math.max(0, Number(l.questions_per_attempt) || 0),
            shuffle_questions: !!l.shuffle_questions,
            shuffle_options: !!l.shuffle_options,
            component_key: l.component_key || l.componentKey || null,
            resources: (l.resources || [])
              .map(r => ({ title: r.title, url: r.url, file_type: r.file_type || r.type || 'file' }))
              .filter(r => r.title && r.url && !String(r.url).startsWith('blob:')),
            questions: (l.questions || []).map(q => ({
              text:          q.text          || '',
              options:       q.options       || ['','','',''],
              correctAnswer: q.correctAnswer ?? 0,
              question_type: q.question_type || 'mcq',
            })),
          })),
        })),
        min_time_seconds: minTimeSeconds,
        enforce_min_time: enforceMinTime,
      };

      const res = await fetch(`${API_BASE}/api/instructor/courses`,  {
        method:  'POST',
        headers: {
          'Content-Type':  'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: safeStringify(payload),
      });

      let respData;
      try { respData = await res.json(); } catch { throw new Error(`Server error (${res.status})`); }

      if (!res.ok) throw new Error(respData.error || `Failed to create course (${res.status})`);

      // Upload any pending video files now that lessons exist in the DB
      const courseId = respData.course_id;
      if (courseId) {
        // Fetch the created course to get real lesson IDs
        const courseRes = await fetch(`${API_BASE}/api/instructor/courses/${courseId}`,  {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (courseRes.ok) {
          const courseData = await courseRes.json();
          const allLessons = (courseData.course?.sections || []).flatMap(s => s.lessons || []);

          // Find lessons with pending video files (blob URLs + _pendingVideoFile)
          const pendingVideos = [];
          sections.forEach(sec => {
            (sec.lessons || []).forEach(lesson => {
              if (lesson._pendingVideoFile) {
                // Match by title since IDs changed
                const savedLesson = allLessons.find(l => l.title === lesson.title && l.type === 'video');
                if (savedLesson) {
                  pendingVideos.push({ lessonId: savedLesson.id, file: lesson._pendingVideoFile });
                }
              }
            });
          });

          // Upload each pending video directly to Flask
          for (const { lessonId, file } of pendingVideos) {
            try {
              const fd = new FormData();
              fd.append('file', file);
              await fetch(`${API_BASE}/api/instructor/lessons/${lessonId}/upload-video`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}` },
                body: fd,
              });
            } catch (e) {
              console.warn('Video upload failed for lesson', lessonId, e.message);
            }
          }
        }
      }

      // Success
      await refreshCourses();
      navigate('/instructor/courses');
    } catch (err) {
      setSubmitError(err.message || 'An unexpected error occurred. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── tabs ───────────────────────────────────────────────────────────────────
  const tabs = [
    { id: 'basics',     label: '1. Basics',     icon: Layout   },
    { id: 'curriculum', label: '2. Curriculum',  icon: BookOpen, needsBasics: true },
    { id: 'finish',     label: '3. Publish',     icon: CheckCircle2, needsBasics: true },
  ];

  return (
    <div className="container mx-auto px-4 py-6 max-w-3xl pb-20">
      {/* Header */}
      <div className="mb-6">
        <Link to="/instructor/courses"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary transition-colors mb-4">
          <ArrowLeft className="h-4 w-4" /> Back to My Courses
        </Link>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Create New Course</h1>
        <p className="text-sm text-muted-foreground mt-1">Fill in the details, build your curriculum, then publish.</p>
      </div>

      {/* Tab bar */}
      <div className="flex items-center gap-1 bg-muted/30 p-1.5 rounded-xl border border-border mb-6 overflow-x-auto">
        {tabs.map(t => {
          const locked = t.needsBasics && !isBasicsComplete;
          const active = tab === t.id;
          return (
            <button key={t.id}
              onClick={() => !locked && goToTab(t.id)}
              disabled={locked}
              className={cn(
                'flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-all flex-1 justify-center whitespace-nowrap',
                active  ? 'bg-primary text-primary-foreground shadow-sm' :
                locked  ? 'text-muted-foreground/40 cursor-not-allowed' :
                          'text-muted-foreground hover:bg-muted'
              )}>
              <t.icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ── BASICS TAB ── */}
      {tab === 'basics' && (
        <Card className="p-5 sm:p-8 space-y-6">
          <Field label="Course Title *" error={fieldErrors.title}>
            <input className={inputCls} value={form.title}
              onChange={e => { set('title', e.target.value); setFieldErrors(p => ({...p, title: ''})); }}
              placeholder="e.g. Complete Web Development Bootcamp" />
          </Field>

          <Field label="Description *" error={fieldErrors.description}>
            <textarea className={cn(inputCls, 'h-28 resize-none')} value={form.description}
              onChange={e => { set('description', e.target.value); setFieldErrors(p => ({...p, description: ''})); }}
              placeholder="What will students learn? What problems does this course solve?" />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Category *" error={fieldErrors.category}>
              <BrandedSelect className={inputCls}
                value={PRESET_CATEGORIES.includes(form.category) ? form.category : (form.category ? '__custom' : '')}
                onChange={e => {
                  setFieldErrors(p => ({...p, category: ''}));
                  if (e.target.value === '__custom') set('category', '');
                  else set('category', e.target.value);
                }}>
                <option value="">Select category…</option>
                {PRESET_CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                <option value="__custom">+ Custom category…</option>
              </BrandedSelect>
              {!PRESET_CATEGORIES.includes(form.category) && (
                <input className={cn(inputCls, 'mt-2')}
                  value={form.category}
                  onChange={e => set('category', e.target.value)}
                  placeholder="Type your custom category…" />
              )}
            </Field>
            <Field label="Difficulty *" error={fieldErrors.difficulty}>
              <BrandedSelect className={inputCls} value={form.difficulty}
                onChange={e => { set('difficulty', e.target.value); setFieldErrors(p => ({...p, difficulty: ''})); }}>
                <option value="">Select level…</option>
                {DIFFICULTIES.map(d => <option key={d} value={d}>{d}</option>)}
              </BrandedSelect>
            </Field>
          </div>

          <section className="space-y-4 rounded-xl border border-border bg-muted/20 p-4">
            <div>
              <h3 className="text-sm font-bold">Course availability</h3>
              <p className="mt-1 text-xs text-muted-foreground">Choose who can discover this course. By default, every student can see it.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setAudience({ mode: 'all', institutionIds: [], formIds: [], classIds: [], programmeIds: [], levelIds: [] })}
                className={cn('rounded-lg border px-3 py-2 text-xs font-semibold transition-colors', audience.mode === 'all' ? 'border-primary bg-primary/10 text-primary' : 'border-border hover:bg-muted')}>
                Everyone (default)
              </button>
              <button type="button" onClick={() => setAudience(prev => ({ ...prev, mode: 'selected' }))}
                className={cn('rounded-lg border px-3 py-2 text-xs font-semibold transition-colors', audience.mode === 'selected' ? 'border-primary bg-primary/10 text-primary' : 'border-border hover:bg-muted')}>
                Specific institution(s)
              </button>
            </div>
            {audience.mode === 'selected' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {educationOptions.institutions.filter(item => Number(item.is_active) === 1).map(item => (
                    <label key={item.id} className="flex min-w-0 items-start gap-2 rounded-lg border border-border bg-background p-2.5 text-xs">
                      <input type="checkbox" checked={audience.institutionIds.includes(item.id)}
                        onChange={event => setAudience(prev => ({
                          ...prev,
                          institutionIds: event.target.checked ? [...prev.institutionIds, item.id] : prev.institutionIds.filter(id => id !== item.id),
                          formIds: prev.formIds.filter(id => educationOptions.forms.some(form => form.id === id && (event.target.checked ? true : form.institution_id !== item.id))),
                          classIds: prev.classIds.filter(id => educationOptions.classes.some(cls => cls.id === id && (event.target.checked ? true : cls.institution_id !== item.id))),
                          programmeIds: prev.programmeIds.filter(id => educationOptions.programmes.some(programme => programme.id === id && (event.target.checked ? true : programme.institution_id !== item.id))),
                          levelIds: prev.levelIds.filter(id => educationOptions.levels.some(level => level.id === id && (event.target.checked ? true : !level.institution_id || level.institution_id !== item.id))),
                        }))}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-primary" />
                      <span className="min-w-0"><span className="block font-semibold">{item.name}</span><span className="text-muted-foreground">{item.institution_type === 'shs' ? 'Senior High School' : 'University / Tertiary'}</span></span>
                    </label>
                  ))}
                </div>
                {educationOptions.institutions.filter(item => Number(item.is_active) === 1).length === 0 && (
                  <p className="text-xs text-muted-foreground">No active institutions have been added by the administrator yet.</p>
                )}
                {audience.institutionIds.length > 0 && (
                  <>
                    <div className="space-y-2">
                      <p className="text-xs font-semibold">Limit to specific programmes (optional)</p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {educationOptions.programmes.filter(item => Number(item.is_active) === 1 && audience.institutionIds.includes(item.institution_id)).map(item => (
                          <label key={item.id} className="flex items-center gap-2 rounded-lg border border-border bg-background p-2 text-xs">
                            <input type="checkbox" checked={audience.programmeIds.includes(item.id)}
                              onChange={event => setAudience(prev => ({ ...prev, programmeIds: event.target.checked ? [...prev.programmeIds, item.id] : prev.programmeIds.filter(id => id !== item.id) }))}
                              className="h-4 w-4 accent-primary" />
                            {educationOptions.institutions.find(inst => inst.id === item.institution_id)?.name} · {item.name}
                          </label>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <p className="text-xs font-semibold">Limit to specific academic levels (optional)</p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {educationOptions.levels.filter(item => Number(item.is_active) === 1 && (!item.institution_id || audience.institutionIds.includes(item.institution_id))).map(item => (
                          <label key={item.id} className="flex items-center gap-2 rounded-lg border border-border bg-background p-2 text-xs">
                            <input type="checkbox" checked={audience.levelIds.includes(item.id)}
                              onChange={event => setAudience(prev => ({ ...prev, levelIds: event.target.checked ? [...prev.levelIds, item.id] : prev.levelIds.filter(id => id !== item.id) }))}
                              className="h-4 w-4 accent-primary" />
                            {item.name}
                          </label>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <p className="text-xs font-semibold">Limit to specific SHS forms (optional)</p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {educationOptions.forms.filter(item => Number(item.is_active) === 1 && audience.institutionIds.includes(item.institution_id)).map(item => (
                          <label key={item.id} className="flex items-center gap-2 rounded-lg border border-border bg-background p-2 text-xs">
                            <input type="checkbox" checked={audience.formIds.includes(item.id)}
                              onChange={event => setAudience(prev => ({
                                ...prev,
                                formIds: event.target.checked ? [...prev.formIds, item.id] : prev.formIds.filter(id => id !== item.id),
                                classIds: event.target.checked ? prev.classIds : prev.classIds.filter(id => !educationOptions.classes.some(cls => cls.id === id && cls.form_id === item.id)),
                              }))}
                              className="h-4 w-4 accent-primary" />
                            {educationOptions.institutions.find(inst => inst.id === item.institution_id)?.name} · {item.name}
                          </label>
                        ))}
                      </div>
                    </div>
                    {audience.formIds.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold">Limit to specific SHS classes (optional)</p>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {educationOptions.classes.filter(item => Number(item.is_active) === 1 && audience.formIds.includes(item.form_id)).map(item => (
                            <label key={item.id} className="flex items-center gap-2 rounded-lg border border-border bg-background p-2 text-xs">
                              <input type="checkbox" checked={audience.classIds.includes(item.id)}
                                onChange={event => setAudience(prev => ({ ...prev, classIds: event.target.checked ? [...prev.classIds, item.id] : prev.classIds.filter(id => id !== item.id) }))}
                                className="h-4 w-4 accent-primary" />
                              {educationOptions.forms.find(form => form.id === item.form_id)?.name} · {item.name}
                            </label>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
                {audience.institutionIds.length === 0 && <p className="text-xs text-warning">Select at least one institution to restrict this course.</p>}
                <p className="text-[11px] text-muted-foreground">When forms are selected, only students currently in those forms can discover the course. When classes are selected, only students in those classes can discover it. The registered school is not changed by a student's form switch.</p>
              </div>
            )}
          </section>

          <Field label="Course Code (optional)">
            <input
              type="text"
              className={inputCls}
              value={form.courseCode}
              onChange={e => set('courseCode', e.target.value)}
              placeholder="e.g. WEB-101, PYDS-201, CS_INTRO"
              maxLength={40}
            />
            <p className="text-2xs text-muted-foreground mt-1">
              A short code students can use to identify or search for this course. Leave blank if you don't need one.
            </p>
          </Field>

          <Field label="Course Thumbnail (optional)">
            <ImageUpload
              value={form.thumbnail}
              onChange={val => set('thumbnail', val)}
            />
          </Field>

          <Field label="Tags (optional)">
            <div className="flex gap-2">
              <input className={cn(inputCls, 'flex-1')} value={tagInput}
                onChange={e => setTagInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addTag())}
                placeholder="e.g. JavaScript" />
              <Button type="button" variant="outline" onClick={addTag} className="shrink-0">Add</Button>
            </div>
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {tags.map(t => (
                  <span key={t} className="flex items-center gap-1 bg-primary/10 text-primary px-2.5 py-1 rounded-full text-xs font-semibold">
                    {t}
                    <button type="button" onClick={() => removeTag(t)} className="text-primary/60 hover:text-primary ml-0.5">×</button>
                  </span>
                ))}
              </div>
            )}
          </Field>

          <Field label="Learning Outcomes (optional)">
            <div className="space-y-2">
              {outcomes.map((o, i) => (
                <div key={i} className="flex gap-2">
                  <input className={cn(inputCls, 'flex-1')} value={o}
                    onChange={e => updateOutcome(i, e.target.value)}
                    placeholder={`Outcome ${i + 1}`} />
                  {outcomes.length > 1 && (
                    <button type="button" onClick={() => removeOutcome(i)}
                      className="text-muted-foreground hover:text-destructive text-lg px-2">×</button>
                  )}
                </div>
              ))}
            </div>
            <button type="button" onClick={addOutcome}
              className="mt-2 text-xs text-primary hover:underline font-semibold">+ Add outcome</button>
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Weeks required">
              <input type="text" inputMode="numeric" min="0" className={inputCls} value={form.durationWeeks}
                onChange={e => set('durationWeeks', e.target.value)}
                placeholder="e.g. 6" />
            </Field>
            <Field label="Hours required (auto)">
              <div className="h-10 px-3 rounded-lg bg-muted/40 border border-border flex items-center text-sm font-bold tabular-nums">
                {formatDuration(computedHoursSeconds) || '0 min'}
              </div>
            </Field>
          </div>
          <p className="text-2xs text-muted-foreground -mt-3">
            "Weeks required" is shown to students as the course length. "Hours required" auto-sums every lesson's time picker.
          </p>
          <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold">Enforce minimum learning time</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Optional. When ON, students must spend the specified time in this course before taking its final exam. When OFF, no course-time gate or tracking is applied.
                </p>
              </div>
              <Switch checked={enforceMinTime} onChange={enabled => {
                setEnforceMinTime(enabled);
                if (enabled && minTimeSeconds <= 0) setMinTimeSeconds(1800);
              }} />
            </div>
            {enforceMinTime && (
              <div className="flex flex-col items-center sm:items-start gap-2 border-t border-border pt-3">
                <TimePicker value={minTimeSeconds} onChange={setMinTimeSeconds} />
                <p className="text-xs text-muted-foreground">
                  Students must spend at least <strong>{formatDuration(minTimeSeconds)}</strong> on this course before the final exam unlocks.
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Initial Rating (0-5 ★)">
              <div className="relative">
                <input type="text" inputMode="decimal" min="0" max="5" step="0.1" className={inputCls}
                  value={form.initialRating}
                  onChange={e => set('initialRating', e.target.value)}
                  placeholder="e.g. 4.5" />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-warning">★</span>
              </div>
              <p className="text-2xs text-muted-foreground mt-1">Displayed on the course card. Default is 4.5</p>
            </Field>
            <Field label="Number of Reviews">
              <input type="text" inputMode="numeric" min="0" className={inputCls}
                value={form.initialReviews}
                onChange={e => set('initialReviews', e.target.value)}
                placeholder="e.g. 0" />
              <p className="text-2xs text-muted-foreground mt-1">Review count shown next to the stars.</p>
            </Field>
            <Field label="Price (GH₵ - set in step 3)">
              <input type="text" inputMode="decimal" min="0" step="0.01" className={inputCls} value={form.price}
                onChange={e => set('price', e.target.value)} placeholder="0.00" />
            </Field>
          </div>

          {/* ── Minimum required learning time (gates the final quiz) ── */}
          <div className="mt-6 p-4 rounded-xl border border-border bg-muted/20 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold flex items-center gap-2">
                  Enforce minimum learning time
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  When ON, students must spend at least this much time on the course before they can take the final quiz. Time accumulates across sessions.
                </p>
              </div>
              <Switch
                checked={enforceMinTime}
                onChange={v => {
                  setEnforceMinTime(v);
                  if (v && minTimeSeconds === 0) setMinTimeSeconds(1800); // 30 min default
                }}
              />
            </div>
            {enforceMinTime && (
              <div className="flex flex-col items-center sm:items-start gap-2">
                <div className="flex justify-center sm:justify-start w-full">
                  <TimePicker value={minTimeSeconds} onChange={setMinTimeSeconds} />
                </div>
                <p className="text-xs text-muted-foreground">
                  Students must spend at least <span className="font-bold text-foreground">{formatDuration(minTimeSeconds)}</span> on this course before unlocking the final quiz.
                </p>
              </div>
            )}
          </div>

          <Button onClick={() => goToTab('curriculum')} className="w-full h-12" disabled={!isBasicsComplete}>
            Next: Build Curriculum <ChevronRight className="ml-2 h-4 w-4" />
          </Button>
        </Card>
      )}

      {/* ── CURRICULUM TAB ── */}
      {tab === 'curriculum' && (
        <CurriculumSection
          sections={sections}
          coursePerks={perks}
          updateCoursePerks={setPerks}
          courseResources={courseResources}
          updateCourseResources={setCourseResources}
          addSection={addSection}
          addLesson={addLesson}
          removeSection={removeSection}
          updateSectionTitle={updateSectionTitle}
          moveSection={moveSection}
          importQuizzes={importQuizzes}
          moveLesson={moveLesson}
          updateLesson={updateLesson}
          removeLesson={removeLesson}
          onBack={() => setTab('basics')}
          onNext={() => setTab('finish')}
        />
      )}

      {/* ── FINISH TAB ── */}
      {tab === 'finish' && (
        <Card className="p-5 sm:p-8 space-y-6 max-w-md mx-auto">
          <div>
            <h2 className="text-lg font-bold">Pricing & Publish</h2>
            <p className="text-sm text-muted-foreground mt-1">Set your price and publish the course.</p>
          </div>

          {submitError && (
            <div className="flex items-start gap-3 p-4 bg-destructive/5 border border-destructive/20 rounded-xl text-destructive text-sm">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          <Field label="Price (GH₵) - enter 0 for free">
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-bold">$</span>
              <input type="text" inputMode="decimal" min="0" step="0.01" value={form.price}
                onChange={e => set('price', e.target.value)}
                className={cn(inputCls, 'pl-7 text-lg font-bold h-12')}
                placeholder="0.00" />
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {parseFloat(form.price) > 0 ? `Students will pay ${formatPrice(parseFloat(form.price))}` : 'This course will be free'}
            </p>
          </Field>

          {/* Summary */}
          <div className="bg-muted/30 rounded-xl p-4 space-y-2 text-sm border border-border">
            <p className="font-bold text-xs uppercase text-muted-foreground mb-3">Course Summary</p>
            <div className="flex justify-between"><span className="text-muted-foreground">Title</span><span className="font-medium truncate max-w-[180px]">{form.title}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Category</span><span className="font-medium">{form.category}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Difficulty</span><span className="font-medium">{form.difficulty}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Sections</span><span className="font-medium">{sections.length}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Lessons</span><span className="font-medium">{sections.reduce((a,s) => a + (s.lessons?.length||0), 0)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Price</span><span className="font-bold">{parseFloat(form.price) > 0 ? `${formatPrice(parseFloat(form.price))}` : 'Free'}</span></div>
          </div>

          <div className="flex gap-3">
            <Button variant="outline" onClick={() => setTab('curriculum')} className="flex-1 h-12">
              ← Back
            </Button>
            <Button onClick={handleSubmit} disabled={isSubmitting} className="flex-1 h-12 font-bold">
              {isSubmitting
                ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Publishing…</>
                : <><CheckCircle2 className="mr-2 h-4 w-4" />Publish Course</>}
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
