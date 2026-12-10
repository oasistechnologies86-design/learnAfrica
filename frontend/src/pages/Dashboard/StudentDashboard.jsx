import { useMemo, Suspense, lazy, useState, useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import StatsCard from '@/components/dashboard/StatsCard';
import { Button } from '@/components/common/Button';
import { Card, CardContent } from '@/components/common/Card';
import { StatsCardSkeleton } from '@/components/common/LoadingSkeleton';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/Toast';
import { ScaleToFit } from '@/components/common/ScaleToFit';
import {
  Award, Download, Trophy, BookOpen, Target, Receipt, Settings, User,
  Flame, Compass, CheckCircle2, Star, Zap, Loader2,
  ArrowRight, ArrowLeft, ChevronDown, ChevronUp,
  Eye, Pencil, Check, X, Printer, Headphones, Video, Music2, Play, Pause
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { API_BASE, publicFetch } from '@/lib/api';
import { courseThumbnail } from '@/lib/courseThumbnail';
import { siteHost, verifyUrl } from '@/lib/siteUrl';
import { drawCapturedDocument, downloadPdf, printPdf } from '@/lib/pdf';
import { QRCodeSVG } from 'qrcode.react';
import { CertificateSeal } from '@/components/certificate/CertificateSeal';

const ProgressCard = lazy(() => import('@/components/dashboard/ProgressCard'));

// ── Badge configuration ────────────────────────────────────────────────────
const badgeConfig = [
  { id:'1', key:'FIRST_STEPS',        title:'First Steps',        description:'Complete your first lesson.',  iconName:'Target',   requirementType:'lessons_completed', goal:1,  color:'emerald', gradient:['#0B3D2E','#10B981'] },
  { id:'2', key:'COURSE_CHAMPION',    title:'Course Champion',    description:'Finish an entire course.',      iconName:'Trophy',   requirementType:'courses_completed', goal:1,  color:'gold',    gradient:['#0B3D2E','#0E5B43'] },
  { id:'3', key:'QUIZ_MASTER',        title:'Quiz Master',        description:'Get 10 perfect quiz scores.',    iconName:'BookOpen', requirementType:'perfect_quizzes',   goal:10,  color:'emerald', gradient:['#08352A','#0F5132'] },
  { id:'4', key:'CONSISTENT_LEARNER', title:'Consistent Learner', description:'30 day learning streak.',        iconName:'Flame',    requirementType:'streak',            goal:30,  color:'emerald', gradient:['#0B3D2E','#0A4A38'] },
  { id:'5', key:'PATHFINDER',         title:'Pathfinder',         description:'Complete your profile.',        iconName:'Compass',  requirementType:'profile_completed', goal:1,  color:'gold',    gradient:['#0B3D2E','#12503C'] },
];

const iconMap = { Target, Trophy, BookOpen, Flame, Compass, Award };

// ── PDF Badge Generator ────────────────────────────────────────────────────
async function registerBadge(badge) {
  const token = sessionStorage.getItem('auth_token');
  if (!token) throw new Error('Your session has expired. Sign in again to issue this badge.');
  const res = await fetch(`${API_BASE}/api/badges/issue`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ badge_key: badge.key })
  });
  let data = {};
  try { data = await res.json(); } catch {}
  if (!res.ok) throw new Error(data.error || 'Badge issuance failed. Please try again.');
  if (!data.badge_id) throw new Error('The badge was saved, but its verification ID was not returned. Please retry.');
  return data.badge_id;
}


// ── Unified badge design ────────────────────────────────────────────────
// Previously the on-screen BadgeCard and the downloaded badge were two
// completely separate things: a small React tile here, and a hand-written
// HTML string with its own gradient/layout built fresh in a popup window
// for downloading. They could never have matched. This component is now
// the single design used for BOTH the preview modal and the actual
// printed/downloaded output, exactly like the certificate fix.
//
// Same fixed-size + ScaleToFit approach as the certificate: designed once
// at a comfortable size, then scaled as one composition to fit any screen,
// so nothing reflows or clips on a phone versus a desktop.
export const BADGE_DESIGN_WIDTH = 700;
export const BADGE_DESIGN_HEIGHT = 495; // 1.414:1 landscape ratio

export function BadgeDocument({ badge, displayName, badgeId, issuedDate, id = 'badge-content' }) {
  const isGold = badge.color === 'gold';
  const palette = isGold
    ? { start: '#5B4215', end: '#B8892D', accent: '#FFF0B8', soft: '#FFF8E6', line: 'rgba(255,240,184,.42)', qr: '#4A3510' }
    : { start: '#073D2E', end: '#087B50', accent: '#C7F5D9', soft: '#E9FFF2', line: 'rgba(199,245,217,.3)', qr: '#0B3D2E' };
  const [c1, c2] = isGold ? [palette.start, palette.end] : (badge.gradient || [palette.start, '#10B981']);
  const issued = issuedDate || new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <div
      id={id}
      className="relative flex h-[495px] w-[700px] flex-col overflow-hidden rounded-2xl px-12 py-8 text-white print:rounded-none print:w-full print:h-auto print:aspect-[1.414/1]" data-badge-theme={isGold ? 'gold' : 'emerald'}
      style={{ background: `linear-gradient(135deg, ${c1} 0%, ${c2} 100%)` }}
    >
      <style dangerouslySetInnerHTML={{ __html: `@media print { @page { size: A4 landscape; margin: 8mm; } html, body { margin:0 !important; padding:0 !important; -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; } }` }} />
      <div aria-hidden="true" className="pointer-events-none absolute inset-3 rounded-xl border border-amber-300/60" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full border border-white/10" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-10 -left-10 h-44 w-44 rounded-full border border-white/10" />
      {/* Low-opacity logo watermark adds platform identity without competing with the award title or seal. */}
      <img aria-hidden="true" src="/logo-light.png" alt="" className="pointer-events-none absolute left-1/2 top-1/2 z-0 h-[300px] w-[300px] -translate-x-1/2 -translate-y-1/2 object-contain opacity-[0.075]" />

      <header className="relative z-10 flex shrink-0 items-center justify-between border-b border-white/20 pb-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/95 p-1">
            <img src="/logo-light.png" alt="" aria-hidden="true" className="h-full w-full object-contain" />
          </span>
          <p className="text-xs font-extrabold uppercase tracking-[0.28em]" style={{ color: palette.accent }}>LearnAfrica</p>
        </div>
        <p className="text-[9px] font-semibold uppercase tracking-[0.2em]" style={{ color: palette.soft }}>Official achievement award</p>
      </header>

      <main className="relative z-10 flex min-h-0 flex-1 items-center justify-center gap-8 py-3">
        <div className="flex h-[142px] w-[126px] shrink-0 items-center justify-center rounded-[28px] border border-amber-200/80 bg-[#FFFDF5] p-2 shadow-[0_8px_24px_rgba(0,0,0,0.22)]">
          <CertificateSeal size={94} />
        </div>
        <div className="min-w-0 flex-1 text-left">
          <p className="mb-2 text-[9px] font-bold uppercase tracking-[0.24em]" style={{ color: palette.accent }}>Achievement unlocked</p>
          <h2 className="max-w-full break-words font-serif text-3xl font-bold leading-tight text-white">{badge.title}</h2>
          <p className="mt-3 max-w-[350px] text-sm leading-relaxed" style={{ color: palette.soft }}>{badge.description}</p>
          <div className="mt-4 h-0.5 w-16 rounded-full" style={{ backgroundColor: palette.accent }} />
        </div>
      </main>

      <footer className="relative z-10 flex shrink-0 items-end justify-between gap-6 border-t border-white/20 pt-3">
        <div className="min-w-0 flex-1">
          <p className="text-[9px] font-bold uppercase tracking-[0.2em]" style={{ color: palette.accent }}>Awarded to</p>
          <p className="mt-1 max-w-[390px] break-words text-xl font-bold leading-tight text-white">{displayName}</p>
          <p className="mt-2 text-[9px] uppercase tracking-[0.16em]" style={{ color: palette.soft }}>Issued by LearnAfrica · {issued}</p>
          {badgeId && <p className="mt-1 font-mono text-[9px]" style={{ color: palette.soft }}>Credential ID: {badgeId}</p>}
        </div>
        {badgeId && (
          <div data-badge-verification className="flex shrink-0 flex-col items-center gap-1.5 rounded-xl border border-white/70 bg-white p-2 shadow-sm">
            <a href={verifyUrl(badgeId)} target="_blank" rel="noopener noreferrer" title="Open the verification page">
              <QRCodeSVG value={verifyUrl(badgeId)} size={76} level="Q" marginSize={2} bgColor="#ffffff" fgColor={palette.qr} />
            </a>
            <span className="text-[9px] font-bold uppercase tracking-[0.1em] text-slate-700">Scan to verify</span>
          </div>
        )}
      </footer>
    </div>
  );
}

// Same edit-name pattern as the certificate, pointed at the badge endpoints
function BadgeEditNameControl({ badgeKey, currentName, remaining, onUpdated, supportEmail }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(currentName);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const { showToast } = useToast();

  const save = async () => {
    const trimmed = value.trim();
    if (trimmed.length < 2) { setErr('Name is too short.'); return; }
    setSaving(true); setErr('');
    try {
      const token = sessionStorage.getItem('auth_token');
      const res = await fetch(`${API_BASE}/api/badges/${badgeKey}/name`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update name.');
      onUpdated(data.badgeName, data.nameChangesRemaining);
      showToast({ type: 'success', message: 'Badge name updated.' });
      setEditing(false);
    } catch (e) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  };

  if (remaining <= 0 && !editing) {
    return (
      <p className="print:hidden text-xs text-muted-foreground text-center mt-2">
        All 3 name changes used. <a href={`mailto:${supportEmail}`} className="text-primary hover:underline font-medium">Contact support</a> for correction.
      </p>
    );
  }
  if (!editing) {
    return (
      <button onClick={() => { setValue(currentName); setEditing(true); }} className="print:hidden flex items-center gap-1.5 text-xs font-medium text-primary hover:text-primary/80 transition-colors mt-2 mx-auto">
        <Pencil className="h-3 w-3" /> Edit name ({remaining} left)
      </button>
    );
  }
  return (
    <div className="print:hidden flex flex-col items-center gap-2 mt-3">
      <div className="flex items-center gap-2">
        <input value={value} onChange={e => setValue(e.target.value)} maxLength={100} autoFocus
          className="h-9 rounded-lg border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
        <button onClick={save} disabled={saving} className="h-9 w-9 flex items-center justify-center rounded-lg bg-primary text-primary-foreground disabled:opacity-50">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
        </button>
        <button onClick={() => setEditing(false)} disabled={saving} className="h-9 w-9 flex items-center justify-center rounded-lg border border-input">
          <X className="h-4 w-4" />
        </button>
      </div>
      {err && <p className="text-xs text-destructive">{err}</p>}
    </div>
  );
}

// Preview modal: what you see here is exactly what gets printed/downloaded,
// same component, same data, cannot drift apart.
function BadgePreviewModal({ badge, userName, onClose }) {
  const [badgeId, setBadgeId] = useState(null);
  const [badgeError, setBadgeError] = useState('');
  const [issuing, setIssuing] = useState(true);
  const [nameInfo, setNameInfo] = useState({ badgeName: userName, remaining: 3 });
  const [supportEmail, setSupportEmail] = useState('support@learnafrica.com');
  const { showToast } = useToast();

  useEffect(() => {
    let alive = true;
    publicFetch('/api/site/footer')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (alive && d?.email) setSupportEmail(d.email); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  // FIX for "downloading printed the whole page": this modal sits on top of
  // the full dashboard, not on its own page like the certificate. Without
  // this, window.print() would print the navbar, stats, and every other
  // badge behind it too. This class (see index.css) hides the entire app
  // during print for as long as this modal is mounted, so only the
  // portaled badge content below can appear on the printed page.
  useEffect(() => {
    document.body.classList.add('badge-print-mode');
    return () => document.body.classList.remove('badge-print-mode');
  }, []);

  const issueBadge = useCallback(async () => {
    setIssuing(true);
    setBadgeError('');
    try {
      const id = await registerBadge(badge);
      setBadgeId(id);
      const token = sessionStorage.getItem('auth_token');
      const res = await fetch(`${API_BASE}/api/badges/${badge.key}`, { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const d = await res.json();
        setNameInfo({ badgeName: d.badgeName || userName, remaining: d.nameChangesRemaining ?? 3 });
      }
    } catch (error) {
      setBadgeId(null);
      setBadgeError(error?.message || 'Badge issuance failed. Please try again.');
    } finally {
      setIssuing(false);
    }
  }, [badge, userName]);

  useEffect(() => {
    issueBadge();
  }, [issueBadge]);

  const [downloading, setDownloading] = useState(false);
  const [printing, setPrinting] = useState(false);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      // Capture the exact on-screen preview so the downloaded badge is the
      // same document the student just looked at — seal, QR and all.
      const el = document.getElementById('badge-content');
      if (!el) throw new Error('Badge preview is not on screen.');
      const doc = await drawCapturedDocument({ element: el, orientation: 'landscape', marginMm: 6, scale: 3 });
      downloadPdf(doc, `learnafrica-badge-${(badge.key || 'achievement').toLowerCase()}.pdf`);
      showToast({ type: 'success', message: 'Badge downloaded as a PDF.' });
    } catch (e) {
      showToast({ type: 'error', message: 'Could not create the badge PDF. Please try again.' });
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = async () => {
    setPrinting(true);
    try {
      const el = document.getElementById('badge-content');
      if (!el) throw new Error('Badge preview is not on screen.');
      const doc = await drawCapturedDocument({ element: el, orientation: 'landscape', marginMm: 6, scale: 3 });
      printPdf(doc);
    } catch (e) {
      showToast({ type: 'error', message: 'Could not prepare the badge for printing.' });
    } finally {
      setPrinting(false);
    }
  };

  return (
    <>
    <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm print:hidden">
      <div className="max-w-lg w-full">
        <div className="flex items-center justify-between mb-3">
          <button onClick={onClose} className="flex items-center gap-1.5 text-sm text-white/80 hover:text-white transition-colors">
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
          <button onClick={onClose} className="h-8 w-8 flex items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20">
            <X className="h-4 w-4" />
          </button>
        </div>
        {/* On-screen preview: scaled as one composition to fit any screen,
            same technique as the certificate. */}
        <div className="rounded-2xl overflow-hidden shadow-2xl">
          <ScaleToFit designWidth={BADGE_DESIGN_WIDTH} designHeight={BADGE_DESIGN_HEIGHT}>
            <BadgeDocument badge={badge} displayName={nameInfo.badgeName} badgeId={badgeId} />
          </ScaleToFit>
        </div>
        <div className="mt-4 flex flex-col items-center gap-2">
          {issuing && <p className="text-sm text-white/80">Preparing your badge and verification QR code…</p>}
          {badgeError && (
            <div role="alert" className="w-full rounded-xl border border-red-300/40 bg-red-950/40 p-3 text-center text-sm text-white">
              <p>{badgeError}</p>
              <Button variant="outline" onClick={issueBadge} className="mt-2 border-white/30 text-white hover:bg-white/10">Try again</Button>
            </div>
          )}
          <div className="flex w-full sm:w-auto items-center justify-center gap-2">
            <Button onClick={handleDownload} disabled={!badgeId || issuing || downloading} className="px-8 gap-2">
              <Download className="h-4 w-4" /> {downloading ? "Preparing…" : "Download Badge"}
            </Button>
            <Button variant="outline" onClick={handlePrint} disabled={!badgeId || issuing || printing} className="px-6 gap-2 bg-white/10 border-white/20 text-white hover:bg-white/20">
              {printing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />} Print
            </Button>
          </div>
          {badgeId && <BadgeEditNameControl
            badgeKey={badge.key}
            currentName={nameInfo.badgeName}
            remaining={nameInfo.remaining}
            supportEmail={supportEmail}
            onUpdated={(name, remaining) => setNameInfo({ badgeName: name, remaining })}
          />}
        </div>
      </div>
    </div>
    {/* Print-only instance, rendered via a REAL DOM portal to document.body
        rather than as a normal nested child. This matters because we hide
        the entire #root app tree during print (see badge-print-mode in
        index.css) — anything still physically inside #root, even a
        "hidden print:block" div, would be hidden along with it. A portal
        places this content as a genuine sibling of #root in the actual
        DOM, so it survives that hide and is the only thing left to print.
        Same component and props as the on-screen version, so content can
        never differ between preview and download. */}
    {createPortal(
      <div className="badge-print-portal">
        <BadgeDocument badge={badge} displayName={nameInfo.badgeName} badgeId={badgeId} id="badge-print" />
      </div>,
      document.body
    )}
    </>
  );
}

function BadgeCard({ badge, userName }) {
  const [showPreview, setShowPreview] = useState(false);
  const Icon = iconMap[badge.iconName] || Award;
  const pct = Math.min(Math.round((badge.currentProgress / badge.goal) * 100), 100);
  const earned = badge.earned;
  const gold = badge.color === 'gold';

  return (
    <>
      <article className={cn(
        'relative flex min-w-0 aspect-[3/4] flex-col items-center rounded-2xl border-2 bg-card px-2.5 py-3.5 shadow-sm transition-shadow hover:shadow-md sm:aspect-[4/5] sm:rounded-[2rem] sm:px-4 sm:py-5',
        earned ? (gold ? 'border-amber-200 dark:border-[#8D7950]' : 'border-emerald-200 dark:border-[#527C69]') : 'border-dashed border-slate-300 bg-slate-100/70 opacity-75 dark:border-slate-600 dark:bg-[#202A32] dark:opacity-100'
      )}>
        <div className="relative mb-3 flex h-16 w-16 shrink-0 items-center justify-center rounded-full sm:mb-4 sm:h-28 sm:w-28 md:mb-3 md:h-20 md:w-20"
          style={{ background: earned ? (gold ? '#D4AD5A' : 'var(--dashboard-earned-green, var(--primary))') : 'var(--muted)' }}>
          <Icon className={cn('h-8 w-8 sm:h-14 sm:w-14 md:h-10 md:w-10', earned ? (gold ? 'text-[#243326]' : 'text-white') : 'text-slate-500 dark:text-slate-300')} strokeWidth={1.9} />
          {earned && (
            <span className={cn('absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-card sm:h-12 sm:w-12 md:h-8 md:w-8 md:border-2', gold ? 'bg-[#D4AD5A] text-[#243326]' : 'bg-primary text-primary-foreground')}>
              <Check className="h-4 w-4 sm:h-6 sm:w-6 md:h-4 md:w-4" strokeWidth={3} />
            </span>
          )}
        </div>

        <h4 className="text-center text-xs font-bold leading-snug text-foreground sm:text-[15px]">{badge.title}</h4>
        <p className="mt-1 min-h-[2.25rem] text-center text-[11px] leading-snug text-muted-foreground sm:mt-1.5 sm:min-h-[2.5rem] sm:text-xs">{badge.description}</p>

        {earned ? (
          <button
            type="button"
            onClick={() => setShowPreview(true)}
            className={cn(
              'mt-auto flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[11px] font-semibold transition-transform active:scale-[0.98] sm:gap-2 sm:rounded-xl sm:px-3 sm:text-xs',
              gold ? 'bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-[#3B3527] dark:text-[#F0D99D] dark:hover:bg-[#49402D]' : 'bg-primary/10 text-primary hover:bg-primary/15 dark:bg-[#263A30] dark:text-[#C4E4C7] dark:hover:bg-[#304B3B]'
            )}
          >
            <Eye className="h-5 w-5 sm:h-7 sm:w-7 md:h-4 md:w-4" /> View Badge
          </button>
        ) : (
          <div className="mt-auto w-full space-y-3">
            <div className="flex justify-between text-xs font-semibold text-foreground">
              <span>{badge.currentProgress} / {badge.goal}</span>
              <span>{pct}%</span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-300 dark:bg-slate-600 sm:h-4 md:h-2.5">
              <div className={cn('h-full rounded-full transition-all', badge.currentProgress > 0 ? (gold ? 'bg-amber-400' : 'bg-primary') : 'bg-transparent')} style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}
      </article>
      {showPreview && <BadgePreviewModal badge={badge} userName={userName} onClose={() => setShowPreview(false)} />}
    </>
  );
}

// ── Universal student dashboard tutorial ───────────────────────────────────
function StudentTutorialCard({ userId }) {
  const dismissedKey = 'la-student-tutorial-dismissed:' + (userId || 'guest');
  const [tutorial, setTutorial] = useState(null);
  const [dismissed, setDismissed] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [view, setView] = useState('menu');
  const [activeAudioId, setActiveAudioId] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [audioError, setAudioError] = useState('');
  const audioRef = useRef(null);

  useEffect(() => {
    try { setDismissed(window.localStorage.getItem(dismissedKey) === '1'); } catch { setDismissed(false); }
  }, [dismissedKey]);

  useEffect(() => {
    let active = true;
    publicFetch('/api/student-tutorial').then(r => r.ok ? r.json() : null)
      .then(data => { if (active && data?.enabled) setTutorial(data); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const audioItems = Array.isArray(tutorial?.audio_items) && tutorial.audio_items.length ? tutorial.audio_items
    : (tutorial?.format === 'audio' && tutorial.media_url ? [{ id:'legacy-audio', title:tutorial.title, media_url:tutorial.media_url }] : []);
  const videoItems = Array.isArray(tutorial?.video_items) && tutorial.video_items.length ? tutorial.video_items
    : (tutorial?.format === 'video' && tutorial.media_url ? [{ id:'legacy-video', title:tutorial.title, media_url:tutorial.media_url }] : []);
  const availableAudio = audioItems.filter(item => typeof item?.media_url === 'string' && item.media_url.trim());
  const availableVideo = videoItems.filter(item => typeof item?.media_url === 'string' && item.media_url.trim());
  const defaultAudio = availableAudio.find(x => x.id === tutorial?.default_audio_id) || availableAudio.find(x => x.is_default) || availableAudio[0];
  const selectedAudio = availableAudio.find(x => x.id === activeAudioId) || defaultAudio;

  const embed = value => {
    try {
      const u = new URL(value);
      const id = u.hostname.includes('youtu.be') ? u.pathname.slice(1)
        : (u.hostname.includes('youtube.com') ? (u.searchParams.get('v') || u.pathname.split('/').filter(Boolean).pop()) : '');
      return id ? 'https://www.youtube-nocookie.com/embed/' + id : '';
    } catch { return ''; }
  };

  const stopAudio = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
      audio.removeAttribute('src');
      audio.load();
    }
    setIsPlaying(false);
    setIsLoadingAudio(false);
    setCurrentTime(0);
    setDuration(0);
    setAudioError('');
  }, []);

  useEffect(() => () => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
  }, []);

  useEffect(() => {
    if (!panelOpen) return undefined;
    const handleKeyDown = event => {
      if (event.key === 'Escape') {
        stopAudio();
        setPanelOpen(false);
        setView('menu');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [panelOpen, stopAudio]);

  const reopen = () => {
    try { window.localStorage.removeItem(dismissedKey); } catch {}
    setDismissed(false);
  };
  const dismiss = () => {
    stopAudio();
    setPanelOpen(false);
    setView('menu');
    try { window.localStorage.setItem(dismissedKey, '1'); } catch {}
    setDismissed(true);
  };
  const closePanel = () => {
    stopAudio();
    setPanelOpen(false);
    setView('menu');
  };
  const openView = nextView => {
    stopAudio();
    setView(nextView);
  };
  const backToMenu = () => {
    stopAudio();
    setView('menu');
  };
  const selectAudio = id => {
    stopAudio();
    setActiveAudioId(id || '');
  };

  const toggleAudio = async () => {
    const audio = audioRef.current;
    if (!audio || !selectedAudio?.media_url) return;
    setAudioError('');
    if (!audio.paused) {
      audio.pause();
      setIsPlaying(false);
      return;
    }
    if (audio.getAttribute('src') !== selectedAudio.media_url) {
      audio.pause();
      audio.currentTime = 0;
      audio.src = selectedAudio.media_url;
      audio.load();
    }
    setIsLoadingAudio(true);
    try {
      await audio.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
      setIsLoadingAudio(false);
      setAudioError('Unable to play this audio. Tap Play to try again.');
    }
  };

  const formatTime = value => {
    const seconds = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  };

  if (!tutorial?.enabled || (!availableAudio.length && !availableVideo.length)) return null;

  const helper = (
    <div className="pointer-events-none fixed inset-0 z-[80]">
      {panelOpen && (
        <div className="pointer-events-auto absolute inset-0 flex items-center justify-center p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:p-6">
          <button type="button" aria-label="Close guide" onClick={closePanel} className="absolute inset-0 cursor-default bg-slate-950/60 backdrop-blur-[3px]" />
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="student-guide-title"
            className="relative z-10 flex max-h-[min(82dvh,42rem)] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-2xl sm:max-h-[min(84vh,44rem)]"
          >
          <header className="flex shrink-0 items-start justify-between gap-3 border-b border-border p-4">
            <div className="min-w-0">
              {view === 'menu' ? (
                <>
                  <h2 id="student-guide-title" className="truncate text-base font-bold">{tutorial.title || 'Quick start'}</h2>
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{tutorial.description || "Choose how you'd like to learn."}</p>
                </>
              ) : (
                <>
                  <button type="button" onClick={backToMenu} aria-label="Back to guide options" className="mb-1 inline-flex min-h-8 items-center gap-1 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                    <ArrowLeft className="h-4 w-4" /> Back
                  </button>
                  <h2 id="student-guide-title" className="text-base font-bold">{view === 'listen' ? 'Audio guide' : 'Video guide'}</h2>
                </>
              )}
            </div>
            <button type="button" onClick={closePanel} aria-label="Close quick-start guide" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              <X className="h-5 w-5" />
            </button>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4">
            {view === 'menu' && (
              <div className="space-y-1">
                {availableAudio.length > 0 && (
                  <button type="button" onClick={() => openView('listen')} className="flex min-h-[68px] w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><Headphones className="h-5 w-5" /></span>
                    <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Listen to the Guide</span><span className="block text-xs text-muted-foreground">Audio Guide</span></span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </button>
                )}
                {availableVideo.length > 0 && (
                  <button type="button" onClick={() => openView('watch')} className="flex min-h-[68px] w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><Video className="h-5 w-5" /></span>
                    <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Watch the Guide</span><span className="block text-xs text-muted-foreground">Video Guide</span></span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </button>
                )}
              </div>
            )}

            {view === 'listen' && selectedAudio && (
              <div className="space-y-4">
                <div className="rounded-xl border border-border bg-muted/30 p-3">
                  <p className="text-sm font-semibold">Audio Guide</p>
                  <div className="mt-4 flex items-center gap-3">
                    <button type="button" onClick={toggleAudio} aria-label={isPlaying ? 'Pause audio guide' : 'Play audio guide'} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
                      {isLoadingAudio ? <Loader2 className="h-5 w-5 animate-spin" /> : isPlaying ? <Pause className="h-5 w-5" /> : <Play className="ml-0.5 h-5 w-5" />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: duration ? (currentTime / duration * 100) + '%' : '0%' }} />
                      </div>
                      <div className="mt-1 flex justify-between text-[11px] tabular-nums text-muted-foreground"><span>{formatTime(currentTime)}</span><span>{formatTime(duration)}</span></div>
                    </div>
                  </div>
                  {audioError && <p role="alert" className="mt-2 text-xs text-destructive">{audioError}</p>}
                  <audio
                    ref={audioRef}
                    preload="none"
                    onTimeUpdate={event => setCurrentTime(event.currentTarget.currentTime || 0)}
                    onLoadedMetadata={event => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
                    onWaiting={() => setIsLoadingAudio(true)}
                    onCanPlay={() => setIsLoadingAudio(false)}
                    onPlaying={() => { setIsLoadingAudio(false); setIsPlaying(true); }}
                    onPause={() => { setIsPlaying(false); setIsLoadingAudio(false); }}
                    onEnded={() => { const audio = audioRef.current; if (audio) audio.currentTime = 0; setCurrentTime(0); setIsPlaying(false); setIsLoadingAudio(false); }}
                    className="hidden"
                  />
                </div>
                {availableAudio.length > 1 && (
                  <div className="flex flex-wrap gap-2">
                    {availableAudio.map((item, index) => (
                      <button key={item.id || item.media_url || index} type="button" onClick={() => selectAudio(item.id || '')} aria-pressed={(selectedAudio?.id || '') === (item.id || '')} className={cn('inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary', (selectedAudio?.id || '') === (item.id || '') ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-background text-muted-foreground hover:bg-muted')}>
                        <Music2 className="h-3.5 w-3.5" />{'Audio Guide ' + (index + 1)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {view === 'watch' && (
              <div className="space-y-3">
                {availableVideo.map((item, index) => {
                  const src = embed(item.media_url);
                  return (
                    <div key={item.id || item.media_url || index} className="overflow-hidden rounded-xl border border-border bg-background">
                      {src ? (
                        <div className="aspect-video bg-black">
                          <iframe title="LearnAfrica video guide" src={src} className="h-full w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen loading="lazy" />
                        </div>
                      ) : (
                        <video className="aspect-video w-full bg-black object-contain" controls preload="none" playsInline src={item.media_url}>Video playback is not supported.</video>
                      )}
                      <p className="p-3 text-sm font-semibold">{availableVideo.length > 1 ? 'Video Guide ' + (index + 1) : 'Video Guide'}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {view === 'menu' && (
            <footer className="shrink-0 border-t border-border px-4 py-2">
              <button type="button" onClick={dismiss} className="flex min-h-10 w-full items-center justify-center rounded-lg text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">Hide this helper</button>
            </footer>
          )}
          </section>
        </div>
      )}

      <div className="pointer-events-auto absolute bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 sm:bottom-6 sm:right-6">
        {dismissed ? (
          <button type="button" onClick={reopen} title="Show guide" aria-label="Show guide" className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-primary text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
            <BookOpen className="h-5 w-5" />
          </button>
        ) : (
          <button type="button" onClick={() => { if (panelOpen) closePanel(); else { setView('menu'); setPanelOpen(true); } }} aria-label={panelOpen ? 'Close quick-start guide' : 'Open quick-start guide'} aria-expanded={panelOpen} className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/25 bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-[0_0_0_1px_rgba(16,185,129,0.18),0_6px_24px_rgba(16,185,129,0.32)] transition-all hover:-translate-y-0.5 hover:shadow-[0_0_0_1px_rgba(16,185,129,0.3),0_8px_30px_rgba(16,185,129,0.42)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
            {panelOpen ? <><X className="h-4 w-4" /> Close</> : <><Play className="h-4 w-4" /> Guide</>}
          </button>
        )}
      </div>
    </div>
  );

  return createPortal(helper, document.body);
}
// ── Main Dashboard ─────────────────────────────────────────────────────────
export default function StudentDashboard() {
  const { user, courses, isLoading } = useAuth();
  const stats    = user?.stats || {};
  const userBadges = user?.badges || [];
  const [viewAllActive, setViewAllActive] = useState(false);
  const [quickAccessOpen, setQuickAccessOpen] = useState(false);
  const [certificatesExpanded, setCertificatesExpanded] = useState(true);
  const [badgesExpanded, setBadgesExpanded] = useState(true);

  useEffect(() => {
    if (!quickAccessOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setQuickAccessOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [quickAccessOpen]);

  const enrolledCourses    = useMemo(() => courses.filter(c => c.isEnrolled),           [courses]);
  const completedCourses   = useMemo(() => courses.filter(c => c.progress === 100),     [courses]);
  const inProgressCourses  = useMemo(() => enrolledCourses.filter(c => c.progress < 100),[enrolledCourses]);

  // FIX: "View Certificate" used to show based only on the course's
  // has_certificate flag, with zero check for whether the student actually
  // passed a final exam. That meant clicking it could take a student to a
  // certificate page that then errors out, exactly the confusing flow being
  // fixed here. This now asks the same backend endpoint that actually
  // enforces the rule, and only shows the link when it genuinely says yes.
  const [certEligibility, setCertEligibility] = useState({});
  useEffect(() => {
    const toCheck = completedCourses.filter(c => c.has_certificate && !(c.id in certEligibility));
    if (toCheck.length === 0) return;
    const token = sessionStorage.getItem('auth_token');
    toCheck.forEach(course => {
      fetch(`${API_BASE}/api/certificates/${course.id}`, { headers: { Authorization: `Bearer ${token}` } })
        .then(r => setCertEligibility(prev => ({ ...prev, [course.id]: r.ok })))
        .catch(() => setCertEligibility(prev => ({ ...prev, [course.id]: false })));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [completedCourses]);
  const recommendedCourses = useMemo(() => courses.filter(c => !c.isEnrolled).slice(0,3),[courses]);

  const liveBadges = useMemo(() => badgeConfig.map(cfg => {
    const hasKey = userBadges.includes(cfg.key);
    let current = 0;
    switch (cfg.requirementType) {
      case 'lessons_completed': current = stats.lessons_completed || 0; break;
      case 'courses_completed': current = stats.courses_completed || 0; break;
      case 'perfect_quizzes':   current = stats.perfect_quizzes   || 0; break;
      case 'streak':            current = stats.streak            || 0; break;
      case 'profile_completed': current = (user?.bio && user?.avatar) ? 1 : 0; break;
    }
    const earned = hasKey || current >= cfg.goal;
    return { ...cfg, earned, currentProgress: current };
  }).sort((a, b) => b.earned - a.earned), [userBadges, stats, user]);

  const earnedCount = liveBadges.filter(b => b.earned).length;
  const earnedCertificates = useMemo(() => completedCourses.filter(course => course.has_certificate && certEligibility[course.id] === true), [completedCourses, certEligibility]);

  if (isLoading) return (
    <div className="p-4 sm:p-6 space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[1,2,3,4].map(i => <StatsCardSkeleton key={i} />)}
      </div>
    </div>
  );

  return (
    <div className="w-full max-w-7xl mx-auto space-y-4 pb-10 px-1 sm:px-0">

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-foreground">
            Welcome, <span className="text-primary">{user?.name?.trim() || 'Student'}</span>!
          </h1>
          <p className="text-muted-foreground mt-0.5 text-xs">Welcome back to your dashboard.</p>

        </div>
        <Link to="/courses" className="self-start sm:self-auto">
          <Button className="gap-2 whitespace-nowrap">
            <BookOpen className="h-4 w-4" /> Browse Courses
          </Button>
        </Link>
      </div>

      {/* ── Compact student quick access ── */}
      <section aria-label="Quick access" className="space-y-2">
        <h2 className="text-xs font-semibold tracking-wide text-muted-foreground">Quick Access</h2>
        <div className="flex w-full flex-nowrap items-stretch gap-1.5 pb-1 sm:gap-2">
          <Link to="/receipts" className="group flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-xl border border-border/80 bg-card px-2 py-2 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:bg-primary/[0.04] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary transition-colors group-hover:bg-primary/15"><Receipt className="h-3.5 w-3.5" /></span>
            <span className="min-w-0 whitespace-normal text-center text-xs font-semibold leading-tight text-foreground">My Receipts</span>
          </Link>
          <Link to="/my-certificates" className="group flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl border border-border/80 bg-card px-1.5 py-2 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:bg-primary/[0.04] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:gap-2 sm:px-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary transition-colors group-hover:bg-primary/15"><Award className="h-3.5 w-3.5" /></span>
            <span className="min-w-0 whitespace-normal text-center text-xs font-semibold leading-tight text-foreground">Certificates</span>
          </Link>
          {[
            { to: "/profile", label: "My Profile", Icon: User },
            { to: "/settings", label: "Settings", Icon: Settings },
            { to: "/courses", label: "My Courses", Icon: BookOpen },
            { to: "/dashboard/leaderboard", label: "Leaderboard", Icon: Trophy },
            { to: "/community", label: "Community", Icon: Compass },
            { to: "/verify-credential", label: "Verified Certificate", Icon: CheckCircle2 },
            { to: "/about", label: "About", Icon: Award },
          ].map(({ to, label, Icon }) => (
            <Link key={to} to={to} className="group hidden min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl border border-border/80 bg-card px-1.5 py-2 text-xs font-semibold text-foreground shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:bg-primary/[0.04] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary 2xl:inline-flex">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary transition-colors group-hover:bg-primary/15">
                <Icon className="h-3.5 w-3.5" />
              </span>
              <span className="min-w-0 whitespace-normal text-center leading-tight">{label}</span>
            </Link>
          ))}
          <button
            type="button"
            onClick={() => setQuickAccessOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={quickAccessOpen}
            className="group inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl border border-primary/20 bg-primary/[0.05] px-1.5 py-2 text-xs font-semibold text-primary shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:bg-primary/10 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:gap-2 sm:px-2 2xl:justify-start"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 transition-colors group-hover:bg-primary/15">
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
            <span className="min-w-0 whitespace-normal text-center text-xs leading-tight">View More</span>
          </button>
        </div>
      </section>

      {quickAccessOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onMouseDown={(event) => { if (event.target === event.currentTarget) setQuickAccessOpen(false); }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="quick-access-dialog-title"
            className="max-h-[min(80vh,36rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-border bg-card p-4 shadow-2xl sm:p-5"
          >
            <div className="mb-4 flex items-center justify-between gap-3 border-b border-border/70 pb-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <ArrowRight className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h3 id="quick-access-dialog-title" className="text-base font-semibold">More Quick Access</h3>
                  <p className="mt-0.5 text-xs text-muted-foreground">Shortcuts to your student account</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setQuickAccessOpen(false)}
                aria-label="Close quick access menu"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-1">
              {[
                { to: "/profile", label: "My Profile", description: "View and update your personal details", Icon: User },
                { to: "/settings", label: "Settings", description: "Manage your account preferences", Icon: Settings },
                { to: "/courses", label: "My Courses", description: "Browse courses and continue learning", Icon: BookOpen },
                { to: "/dashboard/leaderboard", label: "Leaderboard", description: "See your learning position", Icon: Trophy },
                { to: "/community", label: "Community", description: "Connect with other learners", Icon: Compass },
                { to: "/verify-credential", label: "Verified Certificate", description: "Check a certificate or badge", Icon: CheckCircle2 },
                { to: "/about", label: "About", description: "Learn about LearnAfrica", Icon: Award },
              ].map(({ to, label, description, Icon }) => (
                <Link
                  key={to}
                  to={to}
                  onClick={() => setQuickAccessOpen(false)}
                  className="group flex min-h-14 items-center gap-3 rounded-xl border border-transparent px-2.5 py-2 transition-all duration-200 hover:border-primary/15 hover:bg-primary/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary transition-colors group-hover:bg-primary/15">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-foreground">{label}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">{description}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                </Link>
              ))}
            </div>
          </section>
        </div>
      )}

      <StudentTutorialCard userId={user?.id} />

      {/* ── Stats ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Suspense fallback={<><StatsCardSkeleton /><StatsCardSkeleton /><StatsCardSkeleton /><StatsCardSkeleton /></>}>
          <StatsCard title="Enrolled"      value={enrolledCourses.length}       icon="BookOpen" compact />
          <StatsCard title="Completed"     value={completedCourses.length}      icon="Award" compact />
          <StatsCard title="Perfect Quizzes" value={stats.perfect_quizzes || 0} icon="Trophy" compact />
          <StatsCard title="Day Streak"    value={`${stats.streak || 0} 🔥`}    icon="Zap" compact
            trendValue={`${earnedCount}/${badgeConfig.length} badges`} />
        </Suspense>
      </div>

      {/* ── Continue Learning ── */}
      <section id="continue-learning" className="space-y-3 scroll-mt-20">
        <h2 className="text-lg sm:text-xl font-bold">Continue Learning</h2>
        {inProgressCourses.length > 0 ? (
          <>
            <div className="grid gap-3">
              {(viewAllActive ? inProgressCourses : inProgressCourses.slice(0, 3)).map(course => (
                <ProgressCard key={course.id} course={course} />
              ))}
            </div>
            {inProgressCourses.length > 3 && (
              <div className="flex justify-center pt-2">
                <button onClick={() => setViewAllActive(!viewAllActive)}
                  className="flex items-center gap-1 text-sm text-muted-foreground hover:text-primary transition-colors">
                  {viewAllActive
                    ? <><ChevronUp className="w-4 h-4" /> Show less</>
                    : <><ChevronDown className="w-4 h-4" /> Show {inProgressCourses.length - 3} more</>}
                </button>
              </div>
            )}
          </>
        ) : (
          <Card>
            <CardContent className="p-6 sm:p-8 text-center">
              <BookOpen className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
              <p className="text-muted-foreground text-sm">No courses in progress.</p>
              <Link to="/courses" className="text-primary hover:underline text-sm font-medium">Explore Courses →</Link>
            </CardContent>
          </Card>
        )}
      </section>

      {/* ── Certificates ── */}
      <section className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={() => setCertificatesExpanded(value => !value)} aria-expanded={certificatesExpanded} aria-controls="student-certificates-content" className="flex min-w-0 items-center gap-2 rounded-lg text-left text-lg font-bold text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:text-xl">
            My Certificates
            {certificatesExpanded ? <ChevronUp className="h-5 w-5 shrink-0 sm:h-6 sm:w-6" /> : <ChevronDown className="h-5 w-5 shrink-0 sm:h-6 sm:w-6" />}
          </button>
          <span className="shrink-0 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary sm:px-4 sm:py-2 sm:text-sm dark:bg-[#263A30] dark:text-[#C4E4C7]">
            {earnedCertificates.length} earned
          </span>
        </div>
        <div id="student-certificates-content" hidden={!certificatesExpanded} className="space-y-3">
        {earnedCertificates.length > 0 ? (
          <div className="space-y-3">
            {earnedCertificates.map(course => (
              <article key={course.id} className="flex min-w-0 items-center gap-3 rounded-2xl border border-amber-100 bg-card p-2.5 shadow-sm sm:gap-4 sm:p-4 dark:border-[#665B43] dark:bg-[#202A32]">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-amber-300 bg-amber-50 text-amber-600 sm:h-16 sm:w-16 md:h-14 md:w-14 md:rounded-xl md:border dark:border-[#9B8452] dark:bg-[#34372F] dark:text-[#E0BD72]">
                  <Award className="h-7 w-7 sm:h-10 sm:w-10 md:h-7 md:w-7" strokeWidth={1.8} />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="mb-1 line-clamp-2 text-sm font-bold leading-snug text-foreground">{course.title}</h3>
                  <p className="text-[11px] font-semibold text-muted-foreground">Course code: <span className="font-mono">{course.course_code || 'Not assigned'}</span></p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Link to={`/certificate/${encodeURIComponent(course.id)}?download=1`} aria-label={`Download certificate for ${course.title}`} title="Download certificate PDF" className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-primary text-primary transition-colors hover:bg-primary/10 sm:h-12 sm:w-12 md:h-11 md:w-11 md:rounded-xl md:border">
                    <Download className="h-5 w-5 md:h-5 md:w-5" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-border bg-card/60 px-5 py-8 text-center">
            <Award className="mx-auto h-10 w-10 text-muted-foreground/50" />
            <p className="mt-2 font-semibold">No certificates earned yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Certificates appear here after you pass the final examination for a certificate-enabled course.</p>
          </div>
        )}
        </div>
      </section>

      {/* ── Badges ── */}
      <section id="badges-section" className="space-y-4 scroll-mt-20">
        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={() => setBadgesExpanded(value => !value)} aria-expanded={badgesExpanded} aria-controls="student-badges-content" className="flex min-w-0 items-center gap-2 rounded-lg text-left text-lg font-bold text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:text-xl">
            My Badges
            {badgesExpanded ? <ChevronUp className="h-5 w-5 shrink-0 sm:h-6 sm:w-6" /> : <ChevronDown className="h-5 w-5 shrink-0 sm:h-6 sm:w-6" />}
          </button>
          <span className="shrink-0 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 sm:px-4 sm:py-2 sm:text-sm dark:bg-[#3B3527] dark:text-[#F0D99D]">
            {earnedCount} / {badgeConfig.length} earned
          </span>
        </div>
        <div id="student-badges-content" hidden={!badgesExpanded}>
        <div className="mb-4 h-3 w-full overflow-hidden rounded-full bg-slate-200 sm:h-4">
          <div className="h-full rounded-full bg-[#B99749] transition-all" style={{ width: `${(earnedCount / badgeConfig.length) * 100}%` }} />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 sm:gap-4">
          {liveBadges.map(badge => (
            <BadgeCard key={badge.id} badge={badge} userName={user?.name} />
          ))}
        </div>
        </div>
      </section>

      {/* ── Recommended ── */}
      {recommendedCourses.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg sm:text-xl font-bold">Recommended For You</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {recommendedCourses.map(course => (
              <div key={course.id} className="rounded-2xl border border-border bg-card overflow-hidden hover:shadow-md transition-shadow group">
                <div className="relative aspect-video overflow-hidden bg-muted">
                  <img src={courseThumbnail(course)} alt={course.title} loading="lazy" decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  {course.is_free && (
                    <span className="absolute top-2 left-2 text-2xs font-bold bg-success text-white px-2 py-0.5 rounded-full">Free</span>
                  )}
                </div>
                <div className="p-4 space-y-2">
                  <h3 className="font-semibold text-sm line-clamp-2 leading-snug">{course.title}</h3>
                  <p className="text-[11px] font-semibold text-muted-foreground">Course code: <span className="font-mono">{course.course_code || 'Not assigned'}</span></p>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Star className="h-3 w-3 fill-warning text-warning" />
                      {course.rating || '4.8'}
                    </span>
                    <span className="font-bold text-foreground">
                      {course.is_free ? 'Free' : `$${course.price}`}
                    </span>
                  </div>
                  <Link to={`/courses/${course.id}`} className="block mt-1">
                    <Button size="sm" className="w-full text-xs">Learn More</Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}