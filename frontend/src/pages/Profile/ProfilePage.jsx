import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Camera, Book, Globe, MapPin,
  CheckCircle2, Mail, Users, BarChart2, DollarSign,
  Star, ShieldCheck, TrendingUp, UserCheck, GraduationCap
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/common/Card';
import { PaymentMethodForm } from '@/components/common/PaymentMethodForm';
import { PhoneField } from '@/components/common/PhoneField';
import { fetchCountryConfig, idTypesFor, countryName } from '@/lib/countries';
import { cn } from '@/lib/utils';
import { API_BASE } from '@/lib/api';
import { formatPrice } from '@/lib/money';
import { isValidIntlPhone } from '@/lib/payoutDetails';

// ── fetch helper ──────────────────────────────────────────────────────────────
const authedFetch = (url) => {
  const token = sessionStorage.getItem('auth_token');
  return fetch(`${API_BASE}${url}`, { headers: { Authorization: `Bearer ${token}` } });
};

/**
 * Keep profile pictures small before they enter Storage. GIFs are preserved
 * as-is so animated avatars do not silently become still images.
 */
async function compressAvatarForUpload(file) {
  if (!file || file.type === 'image/gif' || typeof createImageBitmap !== 'function') {
    return file;
  }
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    const maxDimension = 512;
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.82));
    // Some browsers may fall back to PNG when WebP encoding is unavailable.
    // Keep the original file unless the encoded MIME type matches the suffix.
    if (!blob || blob.type !== 'image/webp' || blob.size >= file.size) return file;
    const baseName = file.name.replace(/\\.[^.]+$/, '') || 'profile-avatar';
    return new File([blob], `${baseName}.webp`, {
      type: blob.type,
      lastModified: Date.now(),
    });
  } catch {
    // Keep the existing upload path working on browsers that cannot decode or
    // encode a particular image format.
    return file;
  } finally {
    bitmap?.close?.();
  }
}

// ── Read-only identity display ────────────────────────────────────────────────
function IdentityField({ label, value }) {
  return (
    <div className="space-y-1">
      <p className="text-3xs font-bold text-muted-foreground uppercase tracking-widest ml-1">{label}</p>
      <p className="text-sm text-foreground break-words">{value || '—'}</p>
    </div>
  );
}

// Address + phone may be updated later; country and ID number are locked.
const IDENTITY_EDIT_FIELDS = [
  { key: 'region', label: 'Region / State' },
  { key: 'district', label: 'District' },
  { key: 'city', label: 'City / Locality' },
  { key: 'postal_code', label: 'Postal code' },
  { key: 'street_address', label: 'Street address' },
  { key: 'digital_address', label: 'Digital address' },
  { key: 'phone', label: 'Phone' },
];

// ── Role-aware stat tiles ─────────────────────────────────────────────────────
function useRoleStats(role, sharedUserStats) {
  const [stats,   setStats]   = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!role) return;

    // FIX: students used to trigger their own separate fetch to
    // /api/auth/verify here, a second, independent code path from the one
    // the Dashboard uses (the shared user.stats from AuthContext). Two
    // different fetches for "the same" data is exactly how they end up
    // disagreeing. Students now just read the same shared stats everywhere
    // else in the app already relies on, so Profile and Dashboard can never
    // show different numbers again, and both update the instant something
    // is actually completed (see updateProgress in AuthContext).
    if (role === 'student') {
      setStats(sharedUserStats || {});
      setLoading(false);
      return;
    }

    setLoading(true);
    const urls = [];
    if (['instructor'].includes(role)) urls.push('/api/instructor/stats');
    if (['admin', 'superadmin'].includes(role)) {
      urls.push('/api/admin/stats');
      urls.push('/api/instructor/stats'); // admins may also be instructors
    }

    Promise.all(urls.map(u => authedFetch(u).then(r => r.ok ? r.json() : {})))
      .then(results => {
        const merged = Object.assign({}, ...results.map(r => {
          if (r.user?.stats) return r.user.stats;
          return r;
        }));
        setStats(merged);
      })
      .catch(() => setStats({}))
      .finally(() => setLoading(false));
  }, [role, sharedUserStats]);

  return { stats, loading };
}

function StatTile({ icon: Icon, value, label, theme }) {
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-xl border border-border bg-card p-2.5 shadow-sm sm:gap-3 sm:p-4">
      <div className={cn('shrink-0 rounded-lg p-1.5 sm:p-2', theme)}>
        <Icon className="h-3.5 w-3.5 sm:h-[18px] sm:w-[18px]" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold tracking-tight text-foreground sm:text-lg">{value}</p>
        <p className="whitespace-nowrap text-[9px] font-semibold normal-case leading-tight tracking-normal text-muted-foreground sm:text-[10px] md:text-xs">{label}</p>
      </div>
    </div>
  );
}

function InstructorStats({ stats }) {
  const avgRating = stats?.average_rating ? Number(stats.average_rating).toFixed(1) : '—';
  const earnings  = stats?.total_earnings  ? formatPrice(stats.total_earnings, true) : formatPrice(0, true);
  const tiles = [
    { icon: Users,     value: stats?.total_students  || 0,  label: 'Total Students',  theme: 'text-primary bg-primary/10' },
    { icon: Book,      value: stats?.total_courses   || 0,  label: 'Courses Created', theme: 'text-foreground bg-muted' },
    { icon: Star,      value: avgRating,                    label: 'Avg Rating',      theme: 'text-warning bg-warning/10' },
    { icon: DollarSign,value: earnings,                     label: 'Your Earnings',   theme: 'text-emerald-500 bg-emerald-500/10' },
  ];
  return tiles.map((t, i) => <StatTile key={i} {...t} />);
}

function AdminStats({ stats }) {
  const gross    = stats?.gross_revenue     ? formatPrice(stats.gross_revenue, true)     : formatPrice(0, true);
  const platform = stats?.platform_earnings ? formatPrice(stats.platform_earnings, true) : formatPrice(0, true);
  const tiles = [
    { icon: Users,      value: stats?.total_users        || 0, label: 'Total Users',        theme: 'text-primary bg-primary/10' },
    { icon: GraduationCap, value: stats?.total_students  || 0, label: 'Students',           theme: 'text-foreground bg-muted' },
    { icon: Book,       value: stats?.total_courses       || 0, label: 'Total Courses',     theme: 'text-accent bg-accent/10' },
    { icon: DollarSign, value: platform,                        label: 'Platform Revenue',  theme: 'text-emerald-500 bg-emerald-500/10' },
  ];
  return tiles.map((t, i) => <StatTile key={i} {...t} />);
}

function SuperAdminStats({ stats }) {
  // superadmin sees admin stats + instructor stats if they have courses
  const hasCourses    = (stats?.total_courses || 0) > 0 && stats?.total_students !== undefined;
  const enrollments   = stats?.total_enrollments ? stats.total_enrollments.toLocaleString() : '0';
  const platform      = stats?.platform_earnings ? formatPrice(stats.platform_earnings, true) : formatPrice(0, true);
  const pending       = stats?.pending_instructors || 0;
  const tiles = [
    { icon: Users,      value: stats?.total_users     || 0, label: 'Total Users',         theme: 'text-primary bg-primary/10' },
    { icon: TrendingUp, value: enrollments,                  label: 'Enrollments',         theme: 'text-foreground bg-muted' },
    { icon: ShieldCheck,value: pending,                      label: 'Pending Approvals',   theme: pending > 0 ? 'text-warning bg-warning/10' : 'text-muted-foreground bg-muted' },
    { icon: DollarSign, value: platform,                     label: 'Platform Revenue',    theme: 'text-emerald-500 bg-emerald-500/10' },
  ];
  return tiles.map((t, i) => <StatTile key={i} {...t} />);
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function ProfilePage() {
  const { user, updateUser, refreshProfile } = useAuth();
  const fileInputRef = useRef(null);
  const role = user?.role || 'student';

  const { stats, loading: statsLoading } = useRoleStats(role, user?.stats);

  const [isEditing,    setIsEditing]    = useState(false);
  const [isSaving,     setIsSaving]     = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const [selectedAvatarFile, setSelectedAvatarFile] = useState(null);
  const [formData,     setFormData]     = useState({
    name: '', email: '', phone: '', bio: '', location: '', website: '', specialisation: '', index_number: '',
  });
  const [academicOptions, setAcademicOptions] = useState({ institutions: [], programmes: [], levels: [] });
  const [academicLoading, setAcademicLoading] = useState(false);
  const [academicError, setAcademicError] = useState('');
  const [academicLevelId, setAcademicLevelId] = useState(user?.current_level_id || '');
  const academicDefaultsAppliedRef = useRef('');
  // Payment method state (instructors + admins receive payouts here)
  const [paymentMethod, setPaymentMethod] = useState(null);
  // Read-only identity & verification details (instructors + admins).
  const [identity, setIdentity] = useState(null);
  const [identityLoading, setIdentityLoading] = useState(false);
  const [countryCfg, setCountryCfg] = useState(null);
  const [identityEdit, setIdentityEdit] = useState(false);
  const [identitySaving, setIdentitySaving] = useState(false);
  const [identityError, setIdentityError] = useState('');
  const [identityForm, setIdentityForm] = useState({
    region: '', district: '', city: '', street_address: '', postal_code: '', digital_address: '', phone: '',
  });

  const loadIdentity = useCallback(async () => {
    if (!(role === 'instructor' || role === 'admin' || role === 'superadmin')) return;
    setIdentityLoading(true);
    try {
      const res = await authedFetch('/api/instructor/profile');
      if (res.ok) {
        const data = await res.json();
        setIdentity(data.profile || null);
      }
    } catch { /* silent - the section simply stays hidden */ }
    finally { setIdentityLoading(false); }
  }, [role]);

  useEffect(() => {
    if (role === 'instructor' || role === 'admin' || role === 'superadmin') {
      loadIdentity();
      fetchCountryConfig().then(setCountryCfg).catch(() => {});
    }
  }, [role, loadIdentity]);
  useEffect(() => {
    if (role !== 'instructor' && role !== 'admin' && role !== 'superadmin') return;
    let cancelled = false;
    authedFetch('/api/users/me/payment-method')
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (!cancelled && d) setPaymentMethod(d); })
      .catch(() => { /* silent */ });
    return () => { cancelled = true; };
  }, [role]);

  const openIdentityEdit = useCallback(() => {
    if (!identity) return;
    setIdentityForm({
      region: identity.region || '', district: identity.district || '',
      city: identity.city || '', street_address: identity.street_address || '',
      postal_code: identity.postal_code || '', digital_address: identity.digital_address || '',
      phone: identity.phone || '',
    });
    setIdentityError('');
    setIdentityEdit(true);
  }, [identity]);

  const saveIdentity = useCallback(async () => {
    setIdentityError('');
    if (!String(identityForm.phone || '').trim() || !isValidIntlPhone(identityForm.phone)) {
      setIdentityError('A valid phone number is required.');
      return;
    }
    setIdentitySaving(true);
    try {
      const res = await fetch(`${API_BASE}/api/instructor/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionStorage.getItem('auth_token')}`,
        },
        body: JSON.stringify(identityForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setIdentityError(data.error || 'Could not save. Please check the details and try again.');
        return;
      }
      await loadIdentity();
      setIdentityEdit(false);
    } catch {
      setIdentityError('Could not save. Please try again.');
    } finally {
      setIdentitySaving(false);
    }
  }, [identityForm, loadIdentity]);

  const savePaymentMethod = async (next) => {
    const token = sessionStorage.getItem('auth_token');
    const res = await fetch(`${API_BASE}/api/users/me/payment-method`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(next),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to save payment method');
    setPaymentMethod({ ...next, configured: true });
    // Refresh the shared user so the instructor payout gate lifts immediately.
    try { await refreshProfile(); } catch { /* non-fatal */ }
    return data;
  };

  useEffect(() => {
    if (user) {
      setFormData({
        name:     user.name     || '',
        email:    user.email    || '',
        phone:    user.phone    || '',
        index_number: user.index_number || '',
        bio:      user.bio      || user.profile?.bio      || '',
        // Single source of truth: instructor_field (fallback to instructor_title for legacy data)
        specialisation: user.instructor_field || user.instructor_title || '',
        location: user.location || user.profile?.location || '',
        website:  user.website  || user.profile?.website  || '',
      });
    }
  }, [user]);

  useEffect(() => {
    setAcademicLevelId(user?.current_level_id || '');
  }, [user?.id, user?.current_level_id]);

  useEffect(() => {
    if (role !== 'student' || user?.education_type !== 'tertiary') return undefined;
    let active = true;
    setAcademicLoading(true);
    setAcademicError('');
    fetch(`${API_BASE}/api/education/options`)
      .then(async response => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || 'Could not load university academic options.');
        if (active) {
          setAcademicOptions({
            institutions: Array.isArray(data.institutions) ? data.institutions : [],
            programmes: Array.isArray(data.programmes) ? data.programmes : [],
            levels: Array.isArray(data.levels) ? data.levels : [],
          });
        }
      })
      .catch(error => {
        if (active) setAcademicError(error.message || 'Could not load university academic options.');
      })
      .finally(() => { if (active) setAcademicLoading(false); });
    return () => { active = false; };
  }, [role, user?.education_type]);

  // Older LearnAfrica student records predate the complete tertiary profile.
  // Fill only missing values for the existing UCC partner cohort; never replace
  // a university, programme, or level already chosen by a student.
  useEffect(() => {
    if (role !== 'student' || user?.education_type !== 'tertiary' || academicLoading ||
        academicOptions.institutions.length === 0 || !user?.id ||
        academicDefaultsAppliedRef.current === user.id) return;
    const ucc = academicOptions.institutions.find(item =>
      String(item.name || '').trim().toLowerCase() === 'university of cape coast' &&
      String(item.institution_type || 'tertiary').toLowerCase() === 'tertiary'
    );
    const institution = user.institution_id
      ? academicOptions.institutions.find(item => String(item.id) === String(user.institution_id))
      : ucc;
    const isUcc = String(institution?.name || '').trim().toLowerCase() === 'university of cape coast';
    if (!isUcc) {
      academicDefaultsAppliedRef.current = user.id;
      return;
    }
    const institutionId = user.institution_id || ucc?.id || '';
    const programme = academicOptions.programmes.find(item =>
      String(item.institution_id) === String(institutionId) &&
      String(item.name || '').trim().toLowerCase() === 'bsc information technology'
    );
    const level400 = academicOptions.levels.find(item =>
      (!item.institution_id || String(item.institution_id) === String(institutionId)) &&
      String(item.name || '').trim().toLowerCase() === 'level 400'
    );
    const defaults = {};
    if (!user.institution_id && institutionId) defaults.institution_id = institutionId;
    if (!user.current_programme_id && programme?.id) defaults.current_programme_id = programme.id;
    if (!user.current_level_id && level400?.id) defaults.current_level_id = level400.id;
    academicDefaultsAppliedRef.current = user.id;
    if (Object.keys(defaults).length) {
      updateUser(defaults).catch(error => {
        setAcademicError(error.message || 'Your university details could not be saved. Please contact support.');
      });
    }
  }, [role, user, academicLoading, academicOptions, updateUser]);

  const handleChange   = useCallback(e => setFormData(prev => ({ ...prev, [e.target.name]: e.target.value })), []);
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      window.LearnAfricaDialog.alert('Image too large (max 5MB)');
      return;
    }
    setSelectedAvatarFile(file);
    const reader = new FileReader();
    reader.onloadend = () => setPreviewImage(reader.result);
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSaving) return;
    if (!String(formData.phone || '').trim() || !isValidIntlPhone(formData.phone)) {
      await window.LearnAfricaDialog.alert('A valid phone number is required.');
      return;
    }
    setIsSaving(true);
    try {
      let avatarUrl = user?.avatar || '';
      if (selectedAvatarFile) {
        const uploadForm = new FormData();
        const optimizedAvatar = await compressAvatarForUpload(selectedAvatarFile);
        uploadForm.append('file', optimizedAvatar);
        const token = sessionStorage.getItem('auth_token');
        const uploadResponse = await fetch(`${API_BASE}/api/upload/avatar`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: uploadForm,
        });
        const uploadData = await uploadResponse.json();
        if (!uploadResponse.ok) {
          throw new Error(uploadData.error || 'Failed to upload profile image.');
        }
        avatarUrl = uploadData.url || '';
      }
      // Specialisation goes to both legacy and primary column for backward compat.
      // The image is uploaded as a file and only its URL is saved in the profile.
      const profileUpdate = {
        name: formData.name,
        phone: formData.phone,
        bio: formData.bio,
        location: formData.location,
        website: formData.website,
        instructor_title: formData.specialisation,
        instructor_field: formData.specialisation,
      };
      if (role === 'student' && user?.education_type === 'tertiary' && String(formData.index_number || '').trim()) {
        profileUpdate.index_number = String(formData.index_number).trim().toUpperCase();
      }
      if (role === 'student' && user?.education_type === 'tertiary' &&
          academicLevelId && String(academicLevelId) !== String(user?.current_level_id || '')) {
        profileUpdate.current_level_id = academicLevelId;
      }
      if (selectedAvatarFile) profileUpdate.avatar = avatarUrl;
      await updateUser(profileUpdate);
      setPreviewImage(null);
      setSelectedAvatarFile(null);
      setIsEditing(false);
    } catch (err) {
      console.error('Profile save failed:', err);
      await window.LearnAfricaDialog.alert(err.message || 'Could not save your profile. Please try again.');
    } finally { setIsSaving(false); }
  };

  // Role label display
  const roleLabel = {
    student:    'Student',
    instructor: 'Instructor',
    admin:      'Admin',
    superadmin: 'Super Admin',
  }[role] || 'Member';

  const identityIdTypeLabel = identity?.id_type
    ? (idTypesFor(countryCfg, identity.country).find((t) => t.value === identity.id_type)?.label || identity.id_type)
    : '';
  const showIdentity = role === 'instructor' || role === 'admin' || role === 'superadmin';

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-10 space-y-6 md:space-y-8 animate-in fade-in duration-500">

      {/* Student progress statistics belong on the dashboard, not the profile page. */}
      {role !== 'student' && (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-5">
          {statsLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-20 rounded-2xl bg-muted/40 animate-pulse" />
            ))
          ) : (
            <>
              {role === 'instructor' && <InstructorStats stats={stats} />}
              {role === 'admin' && <AdminStats stats={stats} />}
              {role === 'superadmin' && <SuperAdminStats stats={stats} />}
            </>
          )}
        </section>
      )}

      <div className="flex flex-col lg:flex-row gap-6 items-start">

        {/* ── Identity card ── */}
        <aside className="w-full lg:w-[320px] lg:shrink-0 lg:sticky lg:top-20">
          <Card className="w-full bg-card border-border flex flex-col shadow-sm overflow-hidden">
            <div className="h-2 bg-primary" />
            <CardContent className="p-6 md:p-7 flex flex-col items-center text-center">
              <div className="relative mb-5">
                <div
                  onClick={() => isEditing && fileInputRef.current?.click()}
                  className={cn(
                    'w-28 h-28 md:w-32 md:h-32 rounded-full p-1 bg-gradient-to-br from-primary to-accent transition-all duration-300',
                    isEditing && 'cursor-pointer ring-4 ring-primary/20 scale-105'
                  )}>
                  <div className="w-full h-full rounded-full bg-background flex items-center justify-center overflow-hidden">
                    {previewImage || user?.avatar ? (
                      <img src={previewImage || user.avatar} alt="User" loading="lazy" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-4xl font-bold text-primary">{user?.name?.charAt(0) || 'U'}</span>
                    )}
                  </div>
                </div>
                {isEditing && (
                  <button type="button" onClick={() => fileInputRef.current?.click()}
                    className="absolute bottom-1 right-1 p-2.5 bg-primary text-primary-foreground rounded-full shadow-lg border-2 border-background hover:scale-110 transition-transform">
                    <Camera className="w-4 h-4" />
                  </button>
                )}
                <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/*" />
              </div>
              <div className="space-y-2.5">
                <h2 className="text-xl font-bold text-foreground break-words">{user?.name || 'User'}</h2>
                <p className="text-3xs font-bold text-primary uppercase tracking-widest px-3 py-1.5 bg-primary/10 rounded-full inline-block border border-primary/20">
                  {roleLabel}
                </p>
                {(user?.instructor_field || user?.instructor_title) && role !== 'student' && (
                  <p className="text-sm text-muted-foreground">{user.instructor_field || user.instructor_title}</p>
                )}
              </div>
            </CardContent>
          </Card>
        </aside>

        {/* ── Profile form ── */}
        <main className="flex-1 w-full min-w-0 space-y-6">
          <Card className="w-full bg-card border-border flex flex-col shadow-sm">
            <CardHeader className="py-4 px-5 md:px-6 border-b border-border flex flex-row items-center justify-between bg-primary/[0.01]">
              <CardTitle className="text-xs md:text-sm font-bold uppercase tracking-widest text-primary">Personal Details</CardTitle>
              {!isEditing && (
                <button type="button" onClick={() => setIsEditing(true)}
                  className="bg-primary text-primary-foreground text-3xs font-bold uppercase tracking-widest px-4 md:px-6 h-9 md:h-10 rounded-lg shadow-md shadow-primary/20">
                  Edit Profile
                </button>
              )}
            </CardHeader>
            <CardContent className="p-5 md:p-6 lg:p-7">
              <form onSubmit={handleSubmit} className="space-y-6">
                {role === 'student' && user?.education_type === 'tertiary' && (
                  <section className="space-y-4 rounded-xl border border-border bg-muted/10 p-4 md:p-5" aria-labelledby="university-academic-heading">
                    <div>
                      <h3 id="university-academic-heading" className="text-sm font-bold text-foreground">University Academic Information</h3>
                      <p className="mt-1 text-xs text-muted-foreground">Your university and programme come from your registration. You can update your current academic level and add your index number.</p>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <label htmlFor="profile-university" className="text-3xs font-bold uppercase tracking-widest text-muted-foreground">University</label>
                        <Input id="profile-university" value={user.institution_name || (academicOptions.institutions.find(item => String(item.id) === String(user.institution_id))?.name) || (!user.institution_id ? 'University of Cape Coast' : 'Loading university…')} readOnly disabled className="h-11 rounded-xl bg-muted/40 border-transparent text-muted-foreground" />
                      </div>
                      <div className="space-y-1.5">
                        <label htmlFor="profile-programme" className="text-3xs font-bold uppercase tracking-widest text-muted-foreground">Programme</label>
                        <Input id="profile-programme" value={user.current_programme_name || (academicOptions.programmes.find(item => String(item.id) === String(user.current_programme_id))?.name) || (!user.current_programme_id && !user.institution_id ? 'BSc Information Technology' : 'Not available')} readOnly disabled className="h-11 rounded-xl bg-muted/40 border-transparent text-muted-foreground" />
                      </div>
                      <div className="space-y-1.5">
                        <label htmlFor="profile-academic-level" className="text-3xs font-bold uppercase tracking-widest text-muted-foreground">Current academic level</label>
                        <select id="profile-academic-level" value={academicLevelId} onChange={event => setAcademicLevelId(event.target.value)} disabled={!isEditing || academicLoading || academicOptions.levels.length === 0}
                          className={cn('h-11 w-full rounded-xl border px-3 text-sm outline-none transition', isEditing ? 'border-primary/40 bg-background focus:ring-2 focus:ring-primary/20' : 'border-transparent bg-muted/40 text-muted-foreground')}>
                          <option value="">Select academic level</option>
                          {user.current_level_id && !academicOptions.levels.some(item => String(item.id) === String(user.current_level_id)) && (
                            <option value={user.current_level_id}>{user.current_level_name || 'Current saved level'}</option>
                          )}
                          {academicOptions.levels.filter(item => !item.institution_id || String(item.institution_id) === String(user.institution_id || academicOptions.institutions.find(value => String(value.name || '').toLowerCase() === 'university of cape coast')?.id)).map(item => (
                            <option key={item.id} value={item.id}>{item.name}</option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <label htmlFor="profile-index-number" className="text-3xs font-bold uppercase tracking-widest text-muted-foreground">University index number</label>
                        <Input id="profile-index-number" name="index_number" value={formData.index_number}
                          onChange={event => setFormData(prev => ({ ...prev, index_number: event.target.value.toUpperCase() }))}
                          disabled={!isEditing} autoCapitalize="characters" spellCheck={false}
                          placeholder="Add your index number"
                          className={cn('h-11 rounded-xl uppercase', isEditing ? 'bg-background border-primary/40' : 'bg-muted/40 border-transparent text-muted-foreground')} />
                      </div>
                    </div>
                    {academicLoading && <p className="text-xs text-muted-foreground">Loading your university options…</p>}
                    {academicError && <p role="alert" className="text-xs text-destructive">{academicError}</p>}
                  </section>
                )}

                <div className="grid md:grid-cols-2 gap-5 md:gap-6">
                  <div className="space-y-2">
                    <label className="text-3xs font-bold text-muted-foreground uppercase tracking-widest ml-1">Full Name</label>
                    <Input name="name" value={formData.name} onChange={handleChange} disabled={!isEditing}
                      className={cn('h-11 transition-all duration-300 rounded-xl',
                        !isEditing ? 'bg-muted/40 border-transparent text-muted-foreground' : 'bg-background border-primary/40')} />
                  </div>
                  <div className="space-y-2">
                    <label className="text-3xs font-bold text-muted-foreground uppercase tracking-widest ml-1">Email Address</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground/50" />
                      <Input value={formData.email} readOnly disabled
                        className="h-11 pl-10 bg-muted/60 border-transparent text-muted-foreground/70 cursor-not-allowed rounded-xl" />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-3xs font-bold text-muted-foreground uppercase tracking-widest ml-1">Bio</label>
                  <textarea name="bio" value={formData.bio} onChange={handleChange} disabled={!isEditing} rows={4}
                    placeholder="Briefly describe your background…"
                    className={cn('w-full px-4 py-3 rounded-xl border transition-all outline-none text-sm leading-relaxed text-left',
                      isEditing ? 'bg-background border-primary/40 focus:ring-2 focus:ring-primary/20 focus:border-primary'
                                : 'bg-muted/40 border-transparent text-muted-foreground resize-none')} />
                </div>

                {/* Specialisation - only shown to instructors and admins */}
                {role !== 'student' && (
                  <div className="space-y-2">
                    <label className="text-3xs font-bold text-muted-foreground uppercase tracking-widest ml-1">Specialisation</label>
                    <input name="specialisation" value={formData.specialisation} onChange={handleChange} disabled={!isEditing}
                      placeholder="e.g., Web Development, Data Science, UI/UX Design"
                      className={cn('w-full h-11 px-4 rounded-xl border text-sm transition-all outline-none',
                        isEditing ? 'bg-background border-primary/40 focus:ring-2 focus:ring-primary/20' : 'bg-muted/40 border-transparent text-muted-foreground')} />
                    <p className="text-2xs text-muted-foreground/70 ml-1">Displayed under your name on every course you create.</p>
                  </div>
                )}

                <div className="grid md:grid-cols-2 gap-5 md:gap-6">
                  <div className="space-y-2">
                    <label className="text-3xs font-bold text-muted-foreground uppercase tracking-widest ml-1">Phone Number <span className="text-destructive">*</span></label>
                    <PhoneField
                      id="profile-phone"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      required
                      disabled={!isEditing}
                      placeholder="244 123 456"
                      controlHeightClass="h-11"
                      inputClassName={cn('h-11 rounded-xl',
                        isEditing ? 'bg-background border-primary/40 focus:ring-2 focus:ring-primary/20' : 'bg-muted/40 border-transparent text-muted-foreground')}
                    />
                    <p className="text-2xs text-muted-foreground/70 ml-1">Your required contact number. Only visible to you.</p>
                  </div>

                  <div className="space-y-2">
                    <label className="text-3xs font-bold text-muted-foreground uppercase tracking-widest ml-1">Location</label>
                    <div className="relative group">
                      <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground/50" />
                      <input name="location" value={formData.location} onChange={handleChange} disabled={!isEditing}
                        placeholder="e.g., Tarkwa, Ghana"
                        className={cn('w-full h-11 pl-10 pr-4 rounded-xl border text-sm transition-all outline-none',
                          isEditing ? 'bg-background border-primary/40 focus:ring-2 focus:ring-primary/20' : 'bg-muted/40 border-transparent text-muted-foreground')} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-3xs font-bold text-muted-foreground uppercase tracking-widest ml-1">Portfolio / Website</label>
                    <div className="relative group">
                      <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground/50" />
                      <input name="website" value={formData.website} onChange={handleChange} disabled={!isEditing}
                        placeholder="https://github.com/username"
                        className={cn('w-full h-11 pl-10 pr-4 rounded-xl border text-sm transition-all outline-none',
                          isEditing ? 'bg-background border-primary/40 focus:ring-2 focus:ring-primary/20' : 'bg-muted/40 border-transparent text-muted-foreground')} />
                    </div>
                  </div>
                </div>

                {isEditing && (
                  <div className="flex flex-col sm:flex-row items-center gap-3 md:gap-4 pt-6 border-t border-border animate-in slide-in-from-bottom-2">
                    <Button type="submit" isLoading={isSaving}
                      className="w-full sm:flex-1 bg-primary text-primary-foreground h-11 rounded-xl text-xs font-bold uppercase tracking-widest shadow-lg shadow-primary/20">
                      <CheckCircle2 className="w-4 h-4 mr-2" /> Save Changes
                    </Button>
                    <Button type="button" variant="outline" onClick={() => { setIsEditing(false); setAcademicLevelId(user?.current_level_id || ''); }}
                      className="w-full sm:flex-1 h-11 rounded-xl text-xs font-bold uppercase tracking-widest">
                      Discard
                    </Button>
                  </div>
                )}
              </form>
            </CardContent>
          </Card>

          {/* ── IDENTITY & VERIFICATION (read-only; country + ID are locked) ── */}
          {showIdentity && (
            <Card className="w-full bg-card border-border flex flex-col shadow-sm">
              <CardHeader className="py-4 px-5 md:px-6 border-b border-border flex flex-col gap-3 bg-primary/[0.01] sm:flex-row sm:items-center sm:justify-between">
                <CardTitle className="text-xs md:text-sm font-bold uppercase tracking-widest text-primary">Identity &amp; Verification</CardTitle>
                {identity && !identityEdit && (
                  <button type="button" onClick={openIdentityEdit}
                    className="w-full sm:w-auto max-w-full bg-primary text-primary-foreground text-3xs font-bold uppercase tracking-widest px-3 md:px-6 h-9 md:h-10 rounded-lg shadow-md shadow-primary/20 whitespace-nowrap">
                    Update address / phone
                  </button>
                )}
              </CardHeader>
              <CardContent className="p-5 md:p-6 lg:p-7">
                {identityLoading ? (
                  <p className="text-sm text-muted-foreground">Loading your details…</p>
                ) : !identity || !identity.country ? (
                  <p className="text-sm text-muted-foreground">
                    You have not submitted your identity details yet.
                  </p>
                ) : identityEdit ? (
                  <div className="space-y-5">
                    <div className="grid sm:grid-cols-2 gap-5">
                      {IDENTITY_EDIT_FIELDS.map((f) => (
                        <div key={f.key} className="space-y-1">
                          <label htmlFor={`identity-${f.key}`}
                            className="text-3xs font-bold text-muted-foreground uppercase tracking-widest ml-1">
                            {f.label}{f.key === 'phone' && <span className="ml-1 text-destructive">*</span>}
                          </label>
                          {f.key === 'phone' ? (
                            <PhoneField
                              id={`identity-${f.key}`}
                              name={f.key}
                              value={identityForm[f.key]}
                              onChange={(e) => setIdentityForm((p) => ({ ...p, [f.key]: e.target.value }))}
                              required
                              placeholder="244 123 456"
                            />
                          ) : (
                            <Input
                              id={`identity-${f.key}`}
                              value={identityForm[f.key]}
                              onChange={(e) => setIdentityForm((p) => ({ ...p, [f.key]: e.target.value }))}
                            />
                          )}
                        </div>
                      ))}
                    </div>
                    {identityError && (
                      <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{identityError}</div>
                    )}
                    <div className="flex gap-3">
                      <Button onClick={saveIdentity} disabled={identitySaving}>
                        {identitySaving ? 'Saving…' : 'Save changes'}
                      </Button>
                      <Button variant="outline" onClick={() => { setIdentityEdit(false); setIdentityError(''); }} disabled={identitySaving}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="grid sm:grid-cols-2 gap-5">
                      <IdentityField label="Country" value={countryName(countryCfg, identity.country)} />
                      <IdentityField label="Identification type" value={identityIdTypeLabel} />
                      <IdentityField label="Identification number" value={identity.id_number_masked || (identity.id_number_set ? 'Provided' : '—')} />
                      <IdentityField label="Region / State" value={identity.region} />
                      <IdentityField label="District" value={identity.district} />
                      <IdentityField label="City / Locality" value={identity.city} />
                      <IdentityField label="Street address" value={identity.street_address} />
                      <IdentityField label="Postal code" value={identity.postal_code} />
                      <IdentityField label="Digital address" value={identity.digital_address} />
                      <IdentityField label="Phone" value={identity.phone} />
                      <IdentityField label="Status" value={identity.status || identity.instructor_status} />
                    </div>
                    <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/30 p-3">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <p className="text-2xs text-muted-foreground">
                        Your country and identification number are locked after submission and cannot be
                        changed here — contact support if they need correcting. You can update your address
                        and phone with the button above. These details are never shown on your public profile.
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* ── PAYMENT METHOD (for instructors and admins who receive payouts) ── */}
          {(role === 'instructor' || role === 'admin' || role === 'superadmin') && (
            <Card className="w-full bg-card border-border flex flex-col shadow-sm">
              <CardHeader className="py-4 px-5 md:px-6 border-b border-border bg-primary/[0.01]">
                <CardTitle className="text-xs md:text-sm font-bold uppercase tracking-widest text-primary">Payment Method (Payouts)</CardTitle>
                <p className="text-xs text-muted-foreground mt-1">
                  This is where your earnings will be sent. Add your number or bank account, and we
                  pay it out manually within 24 hours of a request. You can change it anytime.
                </p>
              </CardHeader>
              <CardContent className="p-5 md:p-6 lg:p-7">
                <PaymentMethodForm
                  value={paymentMethod}
                  onChange={setPaymentMethod}
                  onSave={savePaymentMethod}
                  country={paymentMethod?.country || 'GH'}
                  requireBefore={
                    paymentMethod && !paymentMethod.configured
                      ? 'You have not yet set up your payment method. Please add it so we can send your earnings.'
                      : null
                  }
                />
              </CardContent>
            </Card>
          )}
        </main>
      </div>
    </div>
  );
}
