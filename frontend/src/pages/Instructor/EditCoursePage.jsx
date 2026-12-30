import React, { useState, useEffect, useMemo } from 'react';
import { BrandedSelect } from '@/components/common/BrandedSelect';
import { SearchableMultiSelect } from '@/components/common/SearchableMultiSelect';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft, Loader2, CheckCircle2, AlertCircle, Save } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Switch } from '@/components/common/Switch';
import { TimePicker, formatDuration } from '@/components/common/TimePicker';
import { cn } from '@/lib/utils';
import { ImageUpload } from '@/components/common/ImageUpload';
import { CurriculumSection } from './CurriculumSection';
import LiveSessionsSection from '@/components/common/LiveSessionsSection';
import { API_BASE } from '@/lib/api';
import { PRESET_CATEGORIES, DIFFICULTIES } from '@/lib/categories';
import { formatPrice } from '@/lib/money';
import { safeStringify } from '@/lib/safeStringify';
import { createCurriculumLesson, createCurriculumSection } from '@/lib/useCurriculum';


const inputCls = "flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary";

const apiFetch = async (url, opts = {}) => {
  const token = sessionStorage.getItem('auth_token');
  const res = await fetch(`${API_BASE}${url}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
      ...(opts.headers || {}),
    },
  });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d.error || `Server error (${res.status})`);
  return d;
};

export function EditCoursePage() {
  const { courseId } = useParams();
  const navigate = useNavigate();

  const [tab,      setTab]      = useState('basics');
  const [form,     setForm]     = useState({
    title: '', description: '', category: '', difficulty: '',
    price: '0', thumbnail: '', rating: '4.5', num_reviews: '0',
    courseCode: '',
  });
  const [perks,    setPerks]    = useState({ hasCertificate: true, lifetimeAccess: true, hasResources: false });
  const [educationOptions, setEducationOptions] = useState({ institutions: [], forms: [], classes: [], programmes: [], levels: [] });
  const [audience, setAudience] = useState({ mode: 'all', institutionIds: [], formIds: [], classIds: [], programmeIds: [], levelIds: [] });
  const [minTimeSeconds, setMinTimeSeconds] = useState(0);
  const [enforceMinTime, setEnforceMinTime] = useState(false);
  const [weeksRequired, setWeeksRequired] = useState(0);
  const [hoursRequiredSeconds, setHoursRequiredSeconds] = useState(0);
  const [tags,     setTags]     = useState([]);
  const [tagInput, setTagInput] = useState('');
  const [outcomes, setOutcomes] = useState(['']);
  const [sections, setSections] = useState([]);
  const [courseResources, setCourseResources] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [saving,   setSaving]   = useState(false);
  const [error,    setError]    = useState('');
  const [success,  setSuccess]  = useState(false);

  // Live auto-sum of every lesson's duration_seconds (updates as instructor edits).
  // MUST come after `sections` declaration (temporal dead zone).
  const computedHoursSeconds = useMemo(() => {
    return sections.reduce((tot, sec) => {
      const lessonsSec = (sec.lessons || []).reduce(
        (s, l) => s + Number(l.duration_seconds || 0), 0
      );
      return tot + lessonsSec;
    }, 0);
  }, [sections]);

  // Section/lesson helpers
  const addSection = () =>
    setSections(p => [...p, createCurriculumSection()]);
  const removeSection = (id) =>
    setSections(p => p.filter(s => s.id !== id));
  const updateSectionTitle = (id, t) =>
    setSections(p => p.map(s => s.id === id ? { ...s, title: t } : s));
  const moveSection = (id, direction) => setSections(p => {
    const index = p.findIndex(section => section.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= p.length) return p;
    const next = [...p];
    [next[index], next[target]] = [next[target], next[index]];
    return next;
  });
  const importQuizzes = (quizzes, sectionId) => {
    if (!sectionId || !Array.isArray(quizzes) || !quizzes.length) return;
    setSections(prev => prev.map(section => section.id === sectionId
      ? { ...section, lessons: [...(section.lessons || []), ...quizzes] } : section));
  };
  const moveLesson = (sectionId, lessonId, direction) => setSections(prev => prev.map(section => {
    if (section.id !== sectionId) return section;
    const lessons = [...(section.lessons || [])];
    const index = lessons.findIndex(lesson => lesson.id === lessonId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= lessons.length) return section;
    [lessons[index], lessons[target]] = [lessons[target], lessons[index]];
    return { ...section, lessons };
  }));
  const addLesson = (sId, type = 'video') =>
    setSections(p => p.map(s => s.id === sId
      ? { ...s, lessons: [...(s.lessons || []), createCurriculumLesson(type)] }
      : s));
  const removeLesson = (sId, lId) =>
    setSections(p => p.map(s => s.id === sId
      ? { ...s, lessons: s.lessons.filter(l => l.id !== lId) }
      : s));
  const updateLesson = (sId, lId, upd) =>
    setSections(p => p.map(s => s.id === sId
      ? { ...s, lessons: s.lessons.map(l => l.id === lId ? { ...l, ...upd } : l) }
      : s));

  // Load education targeting options for the course audience editor.
  useEffect(() => {
    let active = true;
    apiFetch('/api/education/options')
      .then(data => {
        if (!active) return;
        setEducationOptions({
          institutions: Array.isArray(data.institutions) ? data.institutions : [],
          forms: Array.isArray(data.forms) ? data.forms : [],
          classes: Array.isArray(data.classes) ? data.classes : [],
          programmes: Array.isArray(data.programmes) ? data.programmes : [],
          levels: Array.isArray(data.levels) ? data.levels : [],
        });
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  // Load existing course
  useEffect(() => {
    apiFetch(`/api/instructor/courses/${courseId}`)
      .then(data => {
        const c = data.course;
        const parseIds = value => {
          if (Array.isArray(value)) return value.map(String);
          try { const parsed = JSON.parse(value || '[]'); return Array.isArray(parsed) ? parsed.map(String) : []; }
          catch { return []; }
        };
        setAudience({
          mode: c.audience_type && c.audience_type !== 'all' ? 'selected' : 'all',
          institutionIds: parseIds(c.target_institution_ids),
          formIds: parseIds(c.target_form_ids),
          classIds: parseIds(c.target_class_ids),
          programmeIds: parseIds(c.target_programme_ids),
          levelIds: parseIds(c.target_level_ids),
        });
        setForm({
          title: c.title || '',
          description: c.description || '',
          category: c.category || '',
          difficulty: c.difficulty || '',
          price: String(c.price || 0),
          thumbnail: c.thumbnail || '',
          rating: String(c.rating || '4.5'),
          num_reviews: String(c.num_reviews || '0'),
          courseCode: c.course_code || c.courseCode || '',
        });
        setTags(c.tags || []);
        setCourseResources((c.course_resources || []).map(resource => ({
          id: resource.id || crypto.randomUUID(),
          title: resource.title || '',
          url: resource.url || '',
          file_type: resource.file_type || 'file',
          file_size: resource.file_size || '',
        })));
        setOutcomes((c.learningOutcomes || []).length ? c.learningOutcomes : ['']);
        if (c.perks) setPerks(c.perks);
        setMinTimeSeconds(Number(c.min_time_seconds || 0));
        setEnforceMinTime(!!c.enforce_min_time);
        setWeeksRequired(Number(c.weeks_required || c.duration_weeks || 0));
        setHoursRequiredSeconds(Number(c.hours_required_seconds || 0));
        if (c.sections && c.sections.length > 0) {
          setSections(c.sections.map(sec => ({
            id: sec.id || crypto.randomUUID(),
            title: sec.title || '',
            lessons: (sec.lessons || []).map(les => ({
              id: les.id || crypto.randomUUID(),
              title: les.title || '',
              description: les.description || '',
              type: les.type || 'video',
              content: les.content || '',
              videoUrl: les.videoUrl || les.video_url || '',
              video_start_seconds: Math.max(0, Number(les.video_start_seconds) || 0),
              video_end_seconds: Math.max(0, Number(les.video_end_seconds) || 0),
              duration: les.duration || '',
              text_content: les.text_content || les.textContent || '',
              duration_seconds: Number(les.duration_seconds || 0),
              quiz_duration_seconds: Number(les.quiz_duration_seconds || 0),
              quiz_timer_enabled: !!les.quiz_timer_enabled,
              is_final: les.is_final || false,
              pass_score: Number(les.pass_score || 70),
              max_attempts: Number(les.max_attempts || 0),
              attempts_enabled: les.attempts_enabled !== undefined ? !!les.attempts_enabled : Number(les.max_attempts || 0) > 0,
              extra_attempt_price: Number(les.extra_attempt_price || 0),
              questions_per_attempt: Number(les.questions_per_attempt || 0),
              shuffle_questions: !!les.shuffle_questions,
              shuffle_options: !!les.shuffle_options,
              component_key: les.component_key || les.componentKey || '',
              componentKey:  les.component_key || les.componentKey || '',
              resources: (les.resources || []).map(r => ({
                id: r.id || crypto.randomUUID(),
                title: r.title || '',
                url: r.url || '',
                file_type: r.file_type || r.type || 'file',
              })),
              questions: (les.questions || []).map(q => ({
                id: q.id || (Date.now() + Math.random()),
                text: q.text || q.question_text || '',
                options: Array.isArray(q.options) ? q.options : ['', '', '', ''],
                correctAnswer: q.question_type === 'mcq_multi'
                  ? (Array.isArray(q.correct_answers) ? q.correct_answers : (() => {
                      try { return JSON.parse(q.correct_answers || '[]'); } catch { return []; }
                    })())
                  : (q.correctAnswer ?? q.correct_answer ?? 0),
                question_type: q.question_type || 'mcq',
              })),
            })),
          })));
        }
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, [courseId]);

  const setField = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const addTag = () => {
    const t = tagInput.trim();
    if (t && !tags.includes(t)) setTags(p => [...p, t]);
    setTagInput('');
  };

  const handleSave = async () => {
    const invalidMultiAnswer = sections.flatMap(s => s.lessons || []).flatMap(l => l.questions || []).find(q => q.question_type === 'mcq_multi' && (!Array.isArray(q.correctAnswer) || new Set(q.correctAnswer).size < 2));
    if (invalidMultiAnswer) { setError('Each multiple-answer question must have at least two correct options.'); setTab('curriculum'); return; }
    const invalidAttemptQuiz = sections.flatMap(s => s.lessons || []).find(l => l.type === 'quiz' && l.attempts_enabled && (!(Number(l.max_attempts) >= 1 && Number(l.max_attempts) <= 50) || !(Number(l.extra_attempt_price) > 0)));
    if (invalidAttemptQuiz) { setError('For every quiz with attempt limits enabled, set 1-50 included attempts and a price greater than GHS 0.'); setTab('curriculum'); return; }
    if (audience.mode === 'selected' && audience.institutionIds.length === 0) {
      setError('Select at least one institution or choose Everyone.');
      setTab('basics');
      return;
    }
    if (!form.title || !form.description || !form.category || !form.difficulty) {
      setError('Please fill in all required fields.');
      setTab('basics');
      return;
    }
    setSaving(true); setError(''); setSuccess(false);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category,
        difficulty: form.difficulty,
        course_code: (form.courseCode || '').trim() || null,
        price: parseFloat(form.price) || 0,
        thumbnail: form.thumbnail || '/placeholder.jpg',
        initial_rating: parseFloat(form.rating) || 4.5,
        initial_reviews: parseInt(form.num_reviews) || 0,
        tags: tags.filter(Boolean),
        learningOutcomes: outcomes.filter(o => o.trim()),
        perks: {
          hasCertificate: perks.hasCertificate,
          lifetimeAccess: perks.lifetimeAccess,
          hasResources: perks.hasResources,
        },
        course_resources: courseResources
          .filter(resource => resource.title && resource.url && !String(resource.url).startsWith('blob:'))
          .map(resource => ({ title: resource.title, url: resource.url, file_type: resource.file_type || 'file' })),
        curriculum: sections.map((s, si) => ({
          title: s.title || `Section ${si + 1}`,
          order: si,
          lessons: (s.lessons || []).map((l, li) => ({
            id: l.id || undefined,
            title: l.title || `Lesson ${li + 1}`,
            description: l.description || '',
            type: l.type || 'video',
            content: l.content || '',
            videoUrl: l.videoUrl || '',
            video_start_seconds: Math.max(0, Number(l.video_start_seconds) || 0),
            video_end_seconds: Math.max(0, Number(l.video_end_seconds) || 0),
            duration: l.type === 'quiz' ? (l.quiz_timer_enabled ? formatDuration(l.quiz_duration_seconds) : 'No limit') : (l.duration || '30 min'),
            text_content: l.text_content || l.textContent || '',
            duration_seconds: Number(l.duration_seconds || 0),
            quiz_duration_seconds: Number(l.quiz_duration_seconds || 0),
            quiz_timer_enabled: !!l.quiz_timer_enabled,
            is_final: l.is_final || false,
            attempts_enabled: !!l.attempts_enabled,
            pass_score: Math.max(1, Math.min(100, Number(l.pass_score) || 70)),
            max_attempts: Math.max(0, Math.min(50, Number(l.max_attempts) || 0)),
            extra_attempt_price: Math.max(0, Number(l.extra_attempt_price || 0)),
            questions_per_attempt: Math.max(0, Number(l.questions_per_attempt) || 0),
            shuffle_questions: !!l.shuffle_questions,
            shuffle_options: !!l.shuffle_options,
            order: li,
            component_key: l.component_key || l.componentKey || null,
            resources: (l.resources || [])
              .map(r => ({ title: r.title, url: r.url, file_type: r.file_type || r.type || 'file' }))
              .filter(r => r.title && r.url),
            questions: (l.questions || []).map(q => ({
              text: q.text || '',
              options: q.options || ['', '', '', ''],
              correctAnswer: q.correctAnswer ?? 0,
              question_type: q.question_type || 'mcq',
            })),
          })),
        })),
        min_time_seconds: minTimeSeconds,
        enforce_min_time: enforceMinTime,
        weeks_required: weeksRequired,
        audience_type: audience.mode === 'all' ? 'all' : audience.classIds.length ? 'class' : audience.formIds.length ? 'form' : 'institution',
        target_institution_ids: audience.mode === 'all' ? [] : audience.institutionIds,
        target_form_ids: audience.mode === 'all' ? [] : audience.formIds,
        target_class_ids: audience.mode === 'all' ? [] : audience.classIds,
        target_programme_ids: audience.mode === 'all' ? [] : audience.programmeIds,
        target_level_ids: audience.mode === 'all' ? [] : audience.levelIds,
      };
      await apiFetch(`/api/instructor/courses/${courseId}`, { method: 'PUT', body: safeStringify(payload) });
      setSuccess(true);
      setTimeout(() => navigate('/instructor/courses'), 1500);
    } catch (e) {
      setError(e.message);
    }
    setSaving(false);
  };

  if (loading) return (
    <div className="flex h-64 items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-primary/50" />
    </div>
  );

  const tabs = [
    { id: 'basics',     label: '1. Basics'     },
    { id: 'curriculum', label: '2. Curriculum'  },
    { id: 'finish',     label: '3. Save'        },
  ];

  return (
    <div className="container mx-auto px-4 py-6 max-w-3xl pb-20">
      <Link to="/instructor/courses"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary mb-5">
        <ArrowLeft className="h-4 w-4" /> Back to My Courses
      </Link>
      <h1 className="text-2xl font-bold mb-6">Edit Course</h1>

      {/* Tab bar */}
      <div className="mb-6 flex min-w-0 items-stretch gap-1 rounded-xl border border-border bg-muted/30 p-1.5">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={cn('min-w-0 flex-1 whitespace-normal break-words px-1 py-2 text-center text-[11px] font-bold leading-tight transition-all rounded-lg sm:px-3 sm:text-xs',
              tab === t.id
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:bg-muted')}>
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-4 flex items-center gap-2 p-3 bg-destructive/5 text-destructive text-sm rounded-xl border border-destructive/20">
          <AlertCircle className="h-4 w-4 shrink-0" />{error}
          <button onClick={() => setError('')} className="ml-auto opacity-60 hover:opacity-100">×</button>
        </div>
      )}
      {success && (
        <div className="mb-4 flex items-center gap-2 p-3 bg-success/5 text-success text-sm rounded-xl border border-success/20">
          <CheckCircle2 className="h-4 w-4" />Saved! Redirecting…
        </div>
      )}

      {/* BASICS */}
      {tab === 'basics' && (
        <Card className="p-6 space-y-5">
          {[['title', 'Course Title *'], ['description', 'Description *']].map(([k, l]) => (
            <div key={k} className="space-y-1.5">
              <label className="text-sm font-semibold">{l}</label>
              {k === 'description'
                ? <textarea className={cn(inputCls, 'h-24 resize-none')} value={form[k]} onChange={e => setField(k, e.target.value)} />
                : <input className={inputCls} value={form[k]} onChange={e => setField(k, e.target.value)} />}
            </div>
          ))}
          <section className="space-y-4 rounded-xl border border-border bg-muted/20 p-4">
            <div>
              <h3 className="text-sm font-bold">Course availability</h3>
              <p className="mt-1 text-xs text-muted-foreground">Choose who can discover this course. Existing courses stay available to everyone unless you restrict them here. Students already enrolled keep their access.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setAudience({ mode: 'all', institutionIds: [], formIds: [], classIds: [], programmeIds: [], levelIds: [] })}
                className={cn('rounded-lg border px-3 py-2 text-xs font-semibold transition-colors', audience.mode === 'all' ? 'border-primary bg-primary/10 text-primary' : 'border-border hover:bg-muted')}>
                Everyone (default)
              </button>
              <button type="button" onClick={() => setAudience(prev => ({ ...prev, mode: 'selected' }))}
                className={cn('rounded-lg border px-3 py-2 text-xs font-semibold transition-colors', audience.mode === 'selected' ? 'border-primary bg-primary/10 text-primary' : 'border-border hover:bg-muted')}>
                Specific academic groups
              </button>
            </div>
            {audience.mode === 'selected' && (
              <div className="space-y-4">
                <SearchableMultiSelect
                  label="Select institution(s)"
                  placeholder="Choose institution(s)"
                  searchPlaceholder="Search institutions..."
                  emptyMessage="No active institutions found."
                  options={educationOptions.institutions.filter(item => Number(item.is_active) === 1).map(item => ({
                    value: String(item.id),
                    label: item.name,
                    description: item.institution_type === 'shs' ? 'Senior High School' : 'University / Tertiary',
                  }))}
                  value={audience.institutionIds}
                  onChange={nextIds => setAudience(prev => ({
                    ...prev,
                    institutionIds: nextIds,
                    formIds: prev.formIds.filter(id => educationOptions.forms.some(form => String(form.id) === id && nextIds.includes(String(form.institution_id)))),
                    classIds: prev.classIds.filter(id => educationOptions.classes.some(cls => String(cls.id) === id && nextIds.includes(String(cls.institution_id)))),
                    programmeIds: prev.programmeIds.filter(id => educationOptions.programmes.some(programme => String(programme.id) === id && nextIds.includes(String(programme.institution_id)))),
                    levelIds: prev.levelIds.filter(id => educationOptions.levels.some(level => String(level.id) === id && (!level.institution_id || nextIds.includes(String(level.institution_id))))),
                  }))}
                />
                {audience.institutionIds.length > 0 && (
                  <>
                    <SearchableMultiSelect
                      label="Limit to specific programmes (optional)"
                      placeholder="Choose programme(s)"
                      searchPlaceholder="Search programmes..."
                      options={educationOptions.programmes.filter(item => Number(item.is_active) === 1 && audience.institutionIds.includes(String(item.institution_id))).map(item => ({
                        value: String(item.id),
                        label: item.name,
                        description: educationOptions.institutions.find(inst => String(inst.id) === String(item.institution_id))?.name || 'Institution',
                      }))}
                      value={audience.programmeIds}
                      onChange={programmeIds => setAudience(prev => ({ ...prev, programmeIds }))}
                    />
                    <SearchableMultiSelect
                      label="Limit to specific academic levels (optional)"
                      placeholder="Choose academic level(s)"
                      searchPlaceholder="Search academic levels..."
                      options={educationOptions.levels.filter(item => Number(item.is_active) === 1 && (!item.institution_id || audience.institutionIds.includes(String(item.institution_id)))).map(item => ({
                        value: String(item.id),
                        label: item.name,
                        description: item.institution_id ? educationOptions.institutions.find(inst => String(inst.id) === String(item.institution_id))?.name || '' : 'Available across institutions',
                      }))}
                      value={audience.levelIds}
                      onChange={levelIds => setAudience(prev => ({ ...prev, levelIds }))}
                    />
                    <SearchableMultiSelect
                      label="Limit to specific SHS forms (optional)"
                      placeholder="Choose form(s)"
                      searchPlaceholder="Search forms..."
                      options={educationOptions.forms.filter(item => Number(item.is_active) === 1 && audience.institutionIds.includes(String(item.institution_id))).map(item => ({
                        value: String(item.id),
                        label: item.name,
                        description: educationOptions.institutions.find(inst => String(inst.id) === String(item.institution_id))?.name || 'Institution',
                      }))}
                      value={audience.formIds}
                      onChange={formIds => setAudience(prev => ({
                        ...prev,
                        formIds,
                        classIds: prev.classIds.filter(id => educationOptions.classes.some(cls => String(cls.id) === id && (!formIds.length || formIds.includes(String(cls.form_id))))),
                      }))}
                    />
                    <SearchableMultiSelect
                      label="Limit to specific SHS classes (optional)"
                      placeholder="Choose class(es)"
                      searchPlaceholder="Search classes..."
                      options={educationOptions.classes.filter(item => Number(item.is_active) === 1 && audience.institutionIds.includes(String(item.institution_id)) && (!audience.formIds.length || audience.formIds.includes(String(item.form_id)))).map(item => ({
                        value: String(item.id),
                        label: item.name,
                        description: educationOptions.forms.find(form => String(form.id) === String(item.form_id))?.name || 'SHS form',
                      }))}
                      value={audience.classIds}
                      onChange={classIds => setAudience(prev => ({ ...prev, classIds }))}
                    />
                  </>
                )}
                {!audience.institutionIds.length && <p className="text-xs text-warning">Select at least one institution to restrict this course.</p>}
                <p className="text-[11px] text-muted-foreground">Students must match every selected restriction. Existing enrolments remain accessible even if a student's academic group changes later.</p>
              </div>
            )}
          </section>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Category with custom-category support */}
            <div className="space-y-1.5">
              <label className="text-sm font-semibold">Category</label>
              <BrandedSelect className={inputCls}
                value={PRESET_CATEGORIES.includes(form.category) ? form.category : (form.category ? '__custom' : '')}
                onChange={e => {
                  if (e.target.value === '__custom') setField('category', '');
                  else setField('category', e.target.value);
                }}>
                <option value="">Select…</option>
                {PRESET_CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                <option value="__custom">+ Custom category…</option>
              </BrandedSelect>
              {form.category && !PRESET_CATEGORIES.includes(form.category) && (
                <input className={inputCls + ' mt-2'}
                  value={form.category}
                  onChange={e => setField('category', e.target.value)}
                  placeholder="Type your custom category…" />
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold">Difficulty</label>
              <BrandedSelect className={inputCls} value={form.difficulty}
                onChange={e => setField('difficulty', e.target.value)}>
                <option value="">Select…</option>
                {DIFFICULTIES.map(d => <option key={d} value={d}>{d}</option>)}
              </BrandedSelect>
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-semibold">Course Code (optional)</label>
            <input
              type="text"
              className={inputCls}
              value={form.courseCode}
              onChange={e => setField('courseCode', e.target.value)}
              placeholder="e.g. WEB-101, PYDS-201"
              maxLength={40}
            />
            <p className="text-2xs text-muted-foreground">
              Short identifier. Leave blank if you don't need one.
            </p>
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-semibold">Course Thumbnail</label>
            <ImageUpload value={form.thumbnail} onChange={val => setField('thumbnail', val)} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase text-muted-foreground">Rating (0-5 ★)</label>
              <div className="relative">
                <input type="text" inputMode="decimal" min="0" max="5" step="0.1" className={inputCls}
                  value={form.rating} onChange={e => setField('rating', e.target.value)} placeholder="4.5" />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-warning">★</span>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase text-muted-foreground">Review Count</label>
              <input type="text" inputMode="numeric" min="0" className={inputCls}
                value={form.num_reviews} onChange={e => setField('num_reviews', e.target.value)} placeholder="0" />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-semibold">Tags</label>
            <div className="flex gap-2">
              <input className={cn(inputCls, 'flex-1')} value={tagInput}
                onChange={e => setTagInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addTag())}
                placeholder="Press Enter to add…" />
              <Button type="button" variant="outline" onClick={addTag}>Add</Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {tags.map(t => (
                <span key={t} className="flex items-center gap-1 bg-primary/10 text-primary text-xs px-2.5 py-1 rounded-full">
                  {t}<button onClick={() => setTags(p => p.filter(x => x !== t))} className="ml-0.5 opacity-60">×</button>
                </span>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-semibold">Learning Outcomes</label>
            {outcomes.map((o, i) => (
              <div key={i} className="flex gap-2 mb-2">
                <input className={cn(inputCls, 'flex-1')} value={o}
                  onChange={e => setOutcomes(p => p.map((x, j) => j === i ? e.target.value : x))}
                  placeholder={`Outcome ${i + 1}`} />
                {outcomes.length > 1 && (
                  <button onClick={() => setOutcomes(p => p.filter((_, j) => j !== i))}
                    className="text-muted-foreground hover:text-destructive px-2">×</button>
                )}
              </div>
            ))}
            <button type="button" onClick={() => setOutcomes(p => [...p, ''])}
              className="text-xs text-primary hover:underline">+ Add outcome</button>
          </div>

          {/* ── Course time settings ────────────────────────────────── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <div className="space-y-1.5">
              <label className="text-sm font-semibold">Weeks required</label>
              <input type="text" inputMode="numeric" min="0" className={inputCls} value={weeksRequired}
                onChange={e => setWeeksRequired(Math.max(0, parseInt(e.target.value) || 0))}
                placeholder="e.g. 8" />
              <p className="text-2xs text-muted-foreground">Shown to students as the recommended course length.</p>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-semibold">Hours required (auto)</label>
              <div className="h-10 px-3 rounded-lg bg-muted/40 border border-border flex items-center text-sm font-bold tabular-nums">
                {formatDuration(computedHoursSeconds) || '0 min'}
              </div>
              <p className="text-2xs text-muted-foreground">Sum of every lesson's duration. Edit each lesson's time picker to change.</p>
            </div>
          </div>

          {/* ── Minimum learning time gate ──────────────────────────── */}
          <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold">Enforce minimum learning time</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  When ON, students must spend at least this much time on the course before they can take the final quiz.
                </p>
              </div>
              <Switch
                checked={enforceMinTime}
                onChange={v => {
                  setEnforceMinTime(v);
                  if (v && minTimeSeconds === 0) setMinTimeSeconds(1800);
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

          <Button onClick={() => setTab('curriculum')} className="w-full h-11">Next: Curriculum →</Button>
        </Card>
      )}

      {/* CURRICULUM */}
      {tab === 'curriculum' && (
        <>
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
        {/* Live cohort sessions */}
        <Card className="p-4 sm:p-6 mt-4">
          <LiveSessionsSection courseId={courseId} mode="instructor" />
        </Card>
        </>
      )}

      {/* FINISH */}
      {tab === 'finish' && (
        <Card className="p-6 space-y-5">
          <h2 className="text-lg font-bold">Pricing &amp; Publish</h2>
          <div className="space-y-1.5">
            <label className="text-sm font-semibold">Price (GH₵) - 0 for free</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-bold">$</span>
              <input type="text" inputMode="decimal" min="0" step="0.01"
                className={cn(inputCls, 'pl-7 text-lg font-bold h-12')}
                value={form.price} onChange={e => setField('price', e.target.value)} />
            </div>
            <p className="text-xs text-muted-foreground">
              {parseFloat(form.price) > 0
                ? `Students pay ${formatPrice(parseFloat(form.price))}`
                : 'Free course'}
            </p>
          </div>
          <div className="bg-muted/30 rounded-xl p-4 text-sm space-y-2 border border-border">
            <p className="font-bold text-xs uppercase text-muted-foreground mb-3">Summary</p>
            {[
              ['Title',      form.title],
              ['Category',   form.category],
              ['Difficulty', form.difficulty],
              ['Sections',   sections.length],
              ['Lessons',    sections.reduce((a, s) => a + (s.lessons?.length || 0), 0)],
              ['Price',      parseFloat(form.price) > 0 ? `${formatPrice(parseFloat(form.price))}` : 'Free'],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between">
                <span className="text-muted-foreground">{k}</span>
                <span className="font-semibold truncate max-w-[200px]">{v}</span>
              </div>
            ))}
          </div>
          <div className="flex gap-3">
            <Button variant="outline" onClick={() => setTab('curriculum')} className="flex-1 h-11">← Back</Button>
            <Button onClick={handleSave} disabled={saving} className="flex-1 h-11 font-bold">
              {saving
                ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Saving…</>
                : <><Save className="h-4 w-4 mr-2" />Save Course</>}
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
