import { useState, useEffect, useCallback } from 'react';
import { BrandedSelect } from '@/components/common/BrandedSelect';
import BlogRichTextEditor from '@/components/admin/BlogRichTextEditor';
import { sanitizeHtml } from '@/lib/sanitizeHtml';
import { getBlogImageCandidates, normalizeBlogImageUrl } from '@/lib/blogImageUrl';
import { UpdateNoticePreview } from '@/components/common/AppUpdateNotice';
import { BrandedDatePicker } from '@/components/common/BrandedDatePicker';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Input, Label } from '../../components/common/Input';
import { cn } from '../../lib/utils';
import { API_BASE } from '@/lib/api';
import { formatPrice } from '@/lib/money';
import CouponsManager from '@/components/common/CouponsManager';
import EmergencyPasswordResetModal from '@/components/common/EmergencyPasswordResetModal';
import PasswordResetRequestsCard from '@/components/common/PasswordResetRequestsCard';
import EmailSendersCard from '@/components/common/EmailSendersCard';
import EmailUsageCard from '@/components/common/EmailUsageCard';
import { ScaleToFit } from '@/components/common/ScaleToFit';
import { CertificateDocument, CERT_DESIGN_WIDTH, CERT_DESIGN_HEIGHT } from '@/pages/Certificate/CertificatePage';
import { mergeFooterConfig, SOCIAL_NAMES, AUDIENCES } from '@/lib/footerConfig';
import StudentsListModal from '@/components/admin/StudentsListModal';
import CourseTransfersPage from '@/pages/Instructor/CourseTransfersPage';
import AdminStatementRequestsTab from './AdminStatementRequestsTab';
import AdminFinancialReports from './AdminFinancialReports';
import EducationManagement from './EducationManagement';
import AcademicProgression from './AcademicProgression';
import {
  Users, BookOpen, TrendingUp, Shield, CheckCircle2, XCircle, Loader2, Bell,
  Clock, AlertTriangle, UserCheck, UserX, BarChart2, Send, Eye, Trash2,
  GraduationCap, Edit2, X, Search, RefreshCw, Award, BookMarked,
  DollarSign, Video, Plus, ChevronDown, ChevronUp, Save,
  Receipt, Settings, Copy, ScanLine, Wallet, Banknote, CreditCard,
  Phone, Mail, MapPin, Globe, FileText, History, ShieldAlert, PenTool, ShieldCheck, Sparkles
} from 'lucide-react';


// Human labels for instructor identity documents (keys match backend ID_TYPES).
const ID_TYPE_LABELS = {
  ghana_card: 'Ghana Card',
  national_id: 'National ID',
  voter_id: "Voter's ID",
  passport: 'Passport',
  drivers_licence: "Driver's Licence",
  drivers_license: "Driver's Licence",
  nin: 'National ID Number',
  other_gov_id: 'Other government ID',
  other: 'Other government ID',
};
const idTypeLabel = (t) => ID_TYPE_LABELS[t] || (t ? String(t).replace(/_/g, ' ') : 'Identification');
const countryLabelOf = (code) => {
  if (!code) return '—';
  try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(String(code).toUpperCase()) || code }
  catch { return code }
};

const API = async (endpoint, options = {}) => {
  const token = sessionStorage.getItem('auth_token');
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
  if (!res.ok) {
    let errMsg = 'Request failed';
    try { const d = await res.json(); errMsg = d.error || errMsg; } catch {}
    throw new Error(errMsg);
  }
  return res.json();
};

const StatCard = ({ title, value, icon: Icon, color = 'primary', sub }) => (
  <Card className="p-6 hover:shadow-md transition-shadow">
    <div className="flex items-start justify-between">
      <div>
        <p className="text-sm text-muted-foreground">{title}</p>
        <p className="text-3xl font-bold mt-1">{value ?? '—'}</p>
        {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
      </div>
      <div className={cn('flex h-12 w-12 items-center justify-center rounded-xl',
        color === 'primary' ? 'bg-primary/10 text-primary' :
        color === 'warning' ? 'bg-warning/10 text-warning' :
        color === 'success' ? 'bg-success/10 text-success' :
        'bg-destructive/10 text-destructive')}>
        <Icon className="h-6 w-6" />
      </div>
    </div>
  </Card>
);

const STATUS_BADGE = ({ status, isActive }) => {
  if (status) return (
    <span className={cn('px-2 py-0.5 rounded-full text-3xs font-bold uppercase',
      status === 'published' ? 'bg-success/10 text-success' :
      status === 'suspended' ? 'bg-destructive/10 text-destructive' : 'bg-muted text-muted-foreground')}>
      {status}
    </span>
  );
  return (
    <span className={cn('px-2 py-0.5 rounded-full text-3xs font-bold uppercase',
      isActive ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive')}>
      {isActive ? 'Active' : 'Suspended'}
    </span>
  );
};

const ROLE_BADGE = ({ role }) => (
  <span className={cn('px-2 py-0.5 rounded-full text-3xs font-bold uppercase',
    role === 'superadmin' || role === 'admin' ? 'bg-destructive/10 text-destructive' :
    role === 'instructor' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground')}>
    {role}
  </span>
);

const TABS = ['Overview', 'Students', 'Education', 'Leaderboard', 'Instructors', 'Courses', 'Course Transfers', 'Applications', 'Deleted Accounts', 'Broadcast', 'Blog', 'Earnings', 'Payouts', 'All Receipts', 'Statement Requests', 'Coupons', 'Credentials', 'Certificate Signature', 'Settings', 'Forgot Password Requests', 'Footer', 'Guide', 'Audit Log'];

export default function AdminPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  // Honour ?tab=Settings (used by the Gmail "Return to Email Senders" button),
  // so an external link can land on the right tab instead of the Overview.
  const [tab, setTab] = useState(() => {
    const q = new URLSearchParams(window.location.search).get('tab');
    return q === 'Receipts' ? 'All Receipts' : TABS.includes(q) ? q : 'Overview';
  });
  const [tabCounts, setTabCounts] = useState({ password_reset_requests: 0, applications: 0 });
  const [stats, setStats] = useState(null);
  const [applications, setApplications] = useState([]);
  const [deletedAccounts, setDeletedAccounts] = useState([]);
  const [deletedSearch, setDeletedSearch] = useState('');
  const [deletedRole, setDeletedRole] = useState('all');
  const [deletedView, setDeletedView] = useState('deleted');
  const [deletedReason, setDeletedReason] = useState('all');
  const [deletedDateFrom, setDeletedDateFrom] = useState('');
  const [deletedDateTo, setDeletedDateTo] = useState('');
  const [deletedSort, setDeletedSort] = useState('newest');
  const [deletedPage, setDeletedPage] = useState(1);
  const [deletedPagination, setDeletedPagination] = useState({ page: 1, per_page: 10, count: 0, total_pages: 1 });
  const [deletedHistory, setDeletedHistory] = useState({});
  const [users, setUsers] = useState([]);
  const [students, setStudents] = useState([]);
  const [educationOptions, setEducationOptions] = useState({ institutions: [], forms: [], classes: [], programmes: [], levels: [] });
  const [studentEducationFilter, setStudentEducationFilter] = useState('all');
  const [studentInstitutionFilter, setStudentInstitutionFilter] = useState('all');
  const [studentFormFilter, setStudentFormFilter] = useState('all');
  const [studentClassFilter, setStudentClassFilter] = useState('all');
  const [studentProgrammeFilter, setStudentProgrammeFilter] = useState('all');
  const [studentLevelFilter, setStudentLevelFilter] = useState('all');
  const [studentCohortYearFilter, setStudentCohortYearFilter] = useState('all');
  const [studentAcademicYearFilter, setStudentAcademicYearFilter] = useState('all');
  const [studentRegistrationYearFilter, setStudentRegistrationYearFilter] = useState('all');
  const [studentIndexDigitFilter, setStudentIndexDigitFilter] = useState('all');
  const [studentIndexSort, setStudentIndexSort] = useState('name');
  const [adminLeaderboard, setAdminLeaderboard] = useState([]);
  const [instructors, setInstructors] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState('');
  const [appFilter, setAppFilter] = useState('pending');
  const [search, setSearch] = useState('');
  const [instructorAccountFilter, setInstructorAccountFilter] = useState('all');
  const [instructorReviewFilter, setInstructorReviewFilter] = useState('all');
  const [instructorCourseFilter, setInstructorCourseFilter] = useState('all');
  const [broadcast, setBroadcast] = useState({ title: '', message: '', role: '', type: 'system' });
  const [broadcastStatus, setBroadcastStatus] = useState(null);
  const [broadcastHistory, setBroadcastHistory] = useState([]);
  const [broadcastEditingId, setBroadcastEditingId] = useState(null);
  const [broadcastSearch, setBroadcastSearch] = useState('');
  const [broadcastStatusFilter, setBroadcastStatusFilter] = useState('all');
  const [broadcastAudienceFilter, setBroadcastAudienceFilter] = useState('all');
  const [showArchivedBroadcasts, setShowArchivedBroadcasts] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [studentsView, setStudentsView] = useState(null);
  const [identityForm, setIdentityForm] = useState(null); // admin edit of frozen country/ID
  const [savingIdentity, setSavingIdentity] = useState(false);
  const [identityEditOpen, setIdentityEditOpen] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [emergencyTarget, setEmergencyTarget] = useState(null);
  const [globalStatus, setGlobalStatus] = useState(null);
  const [earnings, setEarnings]         = useState(null);
  const [financialSummary, setFinancialSummary] = useState(null);
  const [financialForm, setFinancialForm] = useState({
    record_type: 'expense', category: 'Other business expense', amount: '', description: '', reference: '',
  });
  const [savingFinancialRecord, setSavingFinancialRecord] = useState(false);
  const [splitForm, setSplitForm]       = useState({ instructor_share: 50 });
  const [guideSteps, setGuideSteps]     = useState([]);
  const [guideForm, setGuideForm]       = useState({ title: '', description: '', video_url: '' });
  const [editingStep, setEditingStep]   = useState(null);
  const [guideStatus, setGuideStatus]   = useState(null);
  const [uploadingVideo, setUploadingVideo] = useState('');
  const [savingSplit, setSavingSplit]   = useState(false);
  const [instructorSplitEdits, setInstructorSplitEdits] = useState({});
  const [savingInstructorSplit, setSavingInstructorSplit] = useState('');
  const [paystackFeePolicy, setPaystackFeePolicy] = useState({ default_rate_pct: 1.95, effective_from: new Date().toISOString().slice(0, 10), apply_scope: 'all_instructors', instructor_overrides: {}, history: [] });
  const [feeOverrideDates, setFeeOverrideDates] = useState({});
  const [feePreview, setFeePreview] = useState(null);
  const [savingFeePolicy, setSavingFeePolicy] = useState(false);
  const [feeOverrideEdits, setFeeOverrideEdits] = useState({});
  const [earningsInstructorSearch, setEarningsInstructorSearch] = useState('');
  const [earningsInstructorCourseFilter, setEarningsInstructorCourseFilter] = useState('all');
  const [savingFeeOverride, setSavingFeeOverride] = useState('');

  useEffect(() => {
    if (tab !== 'Students' && tab !== 'Education') return undefined;
    let active = true;
    API('/api/admin/education').then(data => {
      if (active) setEducationOptions({
        institutions: Array.isArray(data.institutions) ? data.institutions : [],
        forms: Array.isArray(data.forms) ? data.forms : [],
        classes: Array.isArray(data.classes) ? data.classes : [],
        programmes: Array.isArray(data.programmes) ? data.programmes : [],
        levels: Array.isArray(data.levels) ? data.levels : [],
      });
    }).catch(error => {
      if (active) showStatus('error', 'Could not load education filters: ' + error.message);
    });
    return () => { active = false; };
  }, [tab]);

  const showStatus = (type, msg) => {
    setGlobalStatus({ type, msg });
    setTimeout(() => setGlobalStatus(null), 4000);
  };

  const load = useCallback(async (section) => {
    setLoading(true);
    try {
      if (section === 'Overview')    { const d = await API('/api/admin/stats'); setStats(d); }
      else if (section === 'Students')    { const d = await API('/api/admin/students'); setStudents(d.students); }
      else if (section === 'Leaderboard') { const d = await API('/api/admin/leaderboard'); setAdminLeaderboard(d.leaderboard || []); }
      else if (section === 'Instructors') { const d = await API('/api/admin/instructors'); setInstructors(d.instructors); }
      else if (section === 'Courses')     { const d = await API('/api/admin/courses'); setCourses(d.courses); }
      else if (section === 'Applications'){ const d = await API(`/api/admin/instructor-applications?status=${appFilter}`); setApplications(d.applications); }
      else if (section === 'Deleted Accounts'){ const params = new URLSearchParams(); if (deletedSearch.trim()) params.set('q', deletedSearch.trim()); if (deletedRole !== 'all') params.set('role', deletedRole); if (deletedReason !== 'all') params.set('reason', deletedReason); if (deletedDateFrom) params.set('date_from', deletedDateFrom); if (deletedDateTo) params.set('date_to', deletedDateTo); params.set('sort', deletedSort); params.set('page', String(deletedPage)); params.set('per_page', '10'); const endpoint = deletedView === 'reregistered' ? '/api/admin/re-registered-accounts' : '/api/admin/deleted-accounts'; const d = await API(`${endpoint}?${params.toString()}`); setDeletedAccounts(d.accounts || []); setDeletedPagination({ page: d.page || 1, per_page: d.per_page || 10, count: d.count || 0, total_pages: d.total_pages || 1 }); }
      else if (section === 'Earnings') {
        const [earnData, splitData] = await Promise.all([
          API('/api/admin/earnings'),
          API('/api/admin/revenue-split'),
        ]);
        setEarnings(earnData);
        try {
          const feePolicy = await API('/api/admin/paystack-fee-policy');
          setPaystackFeePolicy(feePolicy);
          setFeeOverrideEdits(Object.fromEntries(Object.entries(feePolicy.instructor_overrides || {}).map(([id, value]) => [id, String(value.rate_pct)])));
          setFeeOverrideDates(Object.fromEntries(Object.entries(feePolicy.instructor_overrides || {}).map(([id, value]) => [id, String(value.effective_from || feePolicy.effective_from || '')])));
        } catch (feePolicyError) {
          showStatus('error', 'Could not load Paystack fee settings: ' + feePolicyError.message);
        }
        setSplitForm({ instructor_share: splitData.instructor_share });
        setInstructorSplitEdits(Object.fromEntries((earnData.instructors || []).map(inst => [inst.id, String(inst.instructor_share_pct ?? splitData.instructor_share)])));
        // This is independent of the existing earnings request so a ledger error
        // never prevents the original revenue-sharing view from rendering.
        try {
          setFinancialSummary(await API('/api/admin/financial-records'));
        } catch (financeError) {
          setFinancialSummary({ error: financeError.message });
        }
      }
      else if (section === 'Broadcast') {
        const d = await API(`/api/admin/broadcasts?archived=${showArchivedBroadcasts ? 'true' : 'false'}`);
        setBroadcastHistory(d.broadcasts || []);
      }
      else if (section === 'Guide') {
        const d = await API('/api/admin/instructor-guide');
        setGuideSteps(d.steps || []);
      }
    } catch (e) { showStatus('error', e.message); }
    setLoading(false);
  }, [appFilter, showArchivedBroadcasts, deletedSearch, deletedRole, deletedView, deletedReason, deletedDateFrom, deletedDateTo, deletedSort, deletedPage]);

  useEffect(() => { load(tab); }, [tab]);
  useEffect(() => { if (tab === 'Broadcast') load('Broadcast'); }, [showArchivedBroadcasts]);

  const loadTabCounts = useCallback(() => {
    API('/api/admin/tab-counts')
      .then(d => setTabCounts(d.counts || {}))
      .catch(() => {});
  }, []);
  useEffect(() => { loadTabCounts(); }, [loadTabCounts, tab]);
  useEffect(() => { if (tab === 'Applications') load('Applications'); }, [appFilter]);
  useEffect(() => { if (tab === 'Deleted Accounts') load('Deleted Accounts'); }, [deletedSearch, deletedRole, deletedView, deletedReason, deletedDateFrom, deletedDateTo, deletedSort, deletedPage, tab, load]);
  useEffect(() => { if (tab === 'Guide') load('Guide'); }, [tab === 'Guide']);

  // Keep this helper above the derived lists that call it. A const function
  // expression is not initialized until execution reaches its declaration.
  const filterList = (list, keys) => {
    if (!search) return list;
    const q = String(search).toLowerCase();
    return (Array.isArray(list) ? list : []).filter(item =>
      keys.some(key => String(item?.[key] ?? '').toLowerCase().includes(q))
    );
  };

  const filteredEarningsInstructors = (earnings?.instructors || []).filter(inst => {
    const query = earningsInstructorSearch.trim().toLowerCase();
    const matchesSearch = !query || [inst.name, inst.email]
      .some(value => String(value || '').toLowerCase().includes(query));
    const courseCount = Number(inst.course_count || 0);
    const matchesCourses = earningsInstructorCourseFilter === 'all' ||
      (earningsInstructorCourseFilter === 'has_courses' ? courseCount > 0 : courseCount === 0);
    return matchesSearch && matchesCourses;
  });

  const filteredStudents = filterList(students, ['name', 'email', 'index_number'])
    .filter(student => studentEducationFilter === 'all' || (studentEducationFilter === 'not_set' ? !student.education_type : student.education_type === studentEducationFilter))
    .filter(student => studentInstitutionFilter === 'all' || student.institution_id === studentInstitutionFilter)
    .filter(student => studentFormFilter === 'all' || student.current_form_id === studentFormFilter)
    .filter(student => studentClassFilter === 'all' || student.current_class_id === studentClassFilter)
    .filter(student => studentProgrammeFilter === 'all' || student.current_programme_id === studentProgrammeFilter)
    .filter(student => studentLevelFilter === 'all' || student.current_level_id === studentLevelFilter)
    .filter(student => studentAcademicYearFilter === 'all' || String(student.current_academic_year_id || '') === studentAcademicYearFilter)
    .filter(student => studentRegistrationYearFilter === 'all' || String(student.registration_year || '') === studentRegistrationYearFilter)
    .filter(student => studentCohortYearFilter === 'all' || String(student.latest_course_year || '') === studentCohortYearFilter)
    .filter(student => studentIndexDigitFilter === 'all' ||
      String(student.index_number || '').trim().toUpperCase().endsWith(studentIndexDigitFilter))
    .sort((a, b) => studentIndexSort === 'index_asc'
      ? String(a.index_number || '').localeCompare(String(b.index_number || ''), undefined, { numeric: true })
      : studentIndexSort === 'index_desc'
        ? String(b.index_number || '').localeCompare(String(a.index_number || ''), undefined, { numeric: true })
        : String(a.name || '').localeCompare(String(b.name || '')));

  const filteredInstructors = instructors.filter(inst => {
    // Defensive UI guard: deleted accounts belong only in the Deleted Accounts area.
    if (inst.deleted_at) return false;
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || [inst.name, inst.email, inst.location]
      .some(value => String(value || '').toLowerCase().includes(query));
    const isAccountActive = inst.is_active === true || inst.is_active === 1 ||
      inst.is_active === '1' || String(inst.is_active).toLowerCase() === 'true';
    const matchesAccount = instructorAccountFilter === 'all' ||
      (instructorAccountFilter === 'active' ? isAccountActive : !isAccountActive);
    const reviewStatus = String(inst.instructor_status || '').toLowerCase();
    const matchesReview = instructorReviewFilter === 'all' || reviewStatus === instructorReviewFilter;
    const courseCount = Number(inst.course_count || 0);
    const matchesCourses = instructorCourseFilter === 'all' ||
      (instructorCourseFilter === 'has_courses' ? courseCount > 0 : courseCount === 0);
    return matchesSearch && matchesAccount && matchesReview && matchesCourses;
  });

  // ── CRUD helpers ──────────────────────────────────────────────────────────
  const reviewApp = async (uid, action, note = '') => {
    const application = applications.find(item => item.user_id === uid);
    const label = application?.name || application?.email || 'this applicant';
    const verb = action === 'approve' ? 'approve' : 'reject';
    if (!(await window.LearnAfricaDialog.confirm(`Are you sure you want to ${verb} ${label}'s instructor application?`))) return;
    setActionLoading(uid + action);
    try {
      await API(`/api/admin/instructor-applications/${uid}/review`, { method: 'PUT', body: JSON.stringify({ action, note }) });
      showStatus('success', `Application ${action === 'approve' ? 'approved' : 'rejected'}!`);
      await load('Applications');
      // Refresh stats
      const d = await API('/api/admin/stats'); setStats(d);
    } catch (e) { showStatus('error', e.message); }
    setActionLoading('');
  };

  const changeRole = async (uid, role) => {
    if (!(await window.LearnAfricaDialog.confirm(`Change this account's role to ${role}? This changes the account's access and permissions.`))) return;
    setActionLoading(uid + 'role');
    try {
      await API(`/api/admin/users/${uid}/role`, { method: 'PUT', body: JSON.stringify({ role }) });
      showStatus('success', 'Role updated');
      await load(tab);
    } catch (e) { showStatus('error', e.message); }
    setActionLoading('');
  };

  const toggleSuspend = async (uid) => {
    const instructor = instructors.find(item => item.id === uid);
    const label = instructor?.name || instructor?.email || 'this instructor';
    const action = instructor?.is_active ? 'suspend' : 'reactivate';
    if (!(await window.LearnAfricaDialog.confirm(`Are you sure you want to ${action} ${label}? This changes their account access.`))) return;
    setActionLoading(uid + 'suspend');
    try {
      const res = await API(`/api/admin/users/${uid}/suspend`, { method: 'PUT' });
      showStatus('success', res.message === 'suspended' ? 'User suspended' : 'User reactivated');
      await load(tab);
    } catch (e) { showStatus('error', e.message); }
    setActionLoading('');
  };

  const deleteUser = async (uid, role) => {
    if (role === 'superadmin') { showStatus('error', 'Cannot delete the super admin account.'); return; }
    if (!(await window.LearnAfricaDialog.confirm('Move this account to Deleted Accounts? Account access will be disabled. The original email, application, learning, payment, receipt, payout and audit history will be retained. The email can be used for a new registration later.'))) return;
    setActionLoading(uid + 'delete');
    try {
      await API(`/api/admin/users/${uid}`, { method: 'DELETE' });
      showStatus('success', 'Account moved to Deleted Accounts. History retained.');
      await load(tab);
    } catch (e) { showStatus('error', e.message); }
    setActionLoading('');
  };

  const loadDeletedHistory = async (uid) => { try { const d = await API(`/api/admin/deleted-accounts/${uid}/history`); setDeletedHistory(prev => ({ ...prev, [uid]: d.events || [] })); } catch (e) { showStatus('error', e.message); } };

  const setCourseStatus = async (cid, status) => {
    const course = courses.find(item => item.id === cid);
    const action = status === 'suspended' ? 'suspend' : 'restore';
    if (!(await window.LearnAfricaDialog.confirm(`Are you sure you want to ${action} “${course?.title || 'this course'}”?`))) return;
    setActionLoading(cid + status);
    try {
      await API(`/api/admin/courses/${cid}/status`, { method: 'PUT', body: JSON.stringify({ status }) });
      showStatus('success', `Course ${status}`);
      await load('Courses');
    } catch (e) { showStatus('error', e.message); }
    setActionLoading('');
  };

  const deleteCourse = async (cid) => {
    if (!(await window.LearnAfricaDialog.confirm('Delete this course permanently? All enrollments and progress will be lost.'))) return;
    setActionLoading(cid + 'delete');
    try {
      await API(`/api/instructor/courses/${cid}`, { method: 'DELETE' });
      showStatus('success', 'Course deleted.');
      await load('Courses');
    } catch (e) { showStatus('error', e.message); }
    setActionLoading('');
  };

  const refreshBroadcastHistory = async () => {
    const d = await API(`/api/admin/broadcasts?archived=${showArchivedBroadcasts ? 'true' : 'false'}`);
    setBroadcastHistory(d.broadcasts || []);
  };

  const saveBroadcast = async (action = 'draft') => {
    if (!broadcast.title.trim() || !broadcast.message.trim()) {
      setBroadcastStatus({ type: 'error', msg: 'Title and message are required.' });
      return;
    }
    if (action === 'send') {
      const audience = broadcast.role || 'all active users';
      if (!(await window.LearnAfricaDialog.confirm(`Send “${broadcast.title}” to ${audience}? Please confirm the audience and message.`))) return;
    }
    setActionLoading('broadcast');
    try {
      const payload = { ...broadcast, action };
      const res = broadcastEditingId
        ? await API(`/api/admin/broadcasts/${broadcastEditingId}`, { method: 'PUT', body: JSON.stringify(payload) })
        : await API('/api/admin/broadcasts', { method: 'POST', body: JSON.stringify(payload) });
      setBroadcastStatus({ type: 'success', msg: res.message || (action === 'send' ? 'Broadcast sent.' : 'Draft saved.') });
      setBroadcast({ title: '', message: '', role: '', type: 'system' });
      setBroadcastEditingId(null);
      await refreshBroadcastHistory();
    } catch (e) { setBroadcastStatus({ type: 'error', msg: e.message }); }
    finally { setActionLoading(''); }
  };

  const editBroadcast = (item) => {
    if (item.status !== 'draft') return;
    setBroadcastEditingId(item.id);
    setBroadcast({ title: item.title || '', message: item.message || '', role: item.role_target || '', type: item.notification_type || 'system' });
    setBroadcastStatus({ type: 'success', msg: 'Draft loaded for editing. Sent broadcasts cannot be changed.' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const runBroadcastAction = async (item, action) => {
    const prompts = {
      send: `Send “${item.title}” to ${item.role_target || 'all active users'} now?`,
      resend: `Retry any failed deliveries for “${item.title}”? Users who already received it will not receive a duplicate.`,
      archive: `Archive “${item.title}”? It will be hidden from the active history.`,
      restore: `Restore “${item.title}” to the active broadcast history?`,
      delete: `Permanently delete “${item.title}” and remove all linked in-app notifications? This cannot be undone.`,
      duplicate: `Create a new draft copy of “${item.title}”?`,
    };
    if (!(await window.LearnAfricaDialog.confirm(prompts[action]))) return;
    setActionLoading(`broadcast-${item.id}`);
    try {
      let result;
      if (action === 'delete') result = await API(`/api/admin/broadcasts/${item.id}`, { method: 'DELETE' });
      else if (action === 'send' || action === 'resend') result = await API(`/api/admin/broadcasts/${item.id}/send`, { method: 'POST' });
      else result = await API(`/api/admin/broadcasts/${item.id}/${action}`, { method: 'POST' });
      setBroadcastStatus({ type: 'success', msg: result.message || 'Broadcast updated.' });
      await refreshBroadcastHistory();
    } catch (e) { setBroadcastStatus({ type: 'error', msg: e.message }); }
    finally { setActionLoading(''); }
  };


  const viewUserDetail = async (uid) => {
    try {
      const d = await API(`/api/admin/users/${uid}`);
      setSelectedUser(d.user);
      setIdentityEditOpen(false);
      setIdentityForm({
        country: d.user?.instructor_application?.country || d.user?.country || '',
        id_type: d.user?.instructor_application?.id_type || d.user?.id_type || '',
        id_number: d.user?.instructor_application?.id_number || d.user?.id_number || '',
      });
    } catch (e) { showStatus('error', e.message); }
  };

  // Payment Recovery links can open the exact student record directly.
  useEffect(() => {
    const studentId = new URLSearchParams(window.location.search).get('studentId');
    if (studentId) {
      setTab('Students');
      viewUserDetail(studentId);
    }
  }, []);

  const viewCourseStudents = (course) => {
    setStudentsView({
      endpoint: `/api/admin/courses/${course.id}/students`,
      title: `${course.title} · Students`,
      subtitle: `Enrolments for ${course.title}. Financial figures show successful course payments only.`,
      summary: {
        gross_revenue: course.gross_revenue || 0,
        paystack_fees: course.paystack_fees || 0,
        net_after_paystack: course.net_after_paystack || 0,
        instructor_earnings: course.instructor_earnings || 0,
        platform_earnings: course.platform_earnings || 0,
        student_count: course.student_count || 0,
      },
    });
  };

  const viewInstructorStudents = (instructor) => {
    setStudentsView({
      endpoint: `/api/admin/instructors/${instructor.id}/students`,
      title: `${instructor.name || 'Instructor'} · Students`,
      subtitle: 'All enrolment records across this instructor’s courses.',
      summary: {
        gross_revenue: instructor.gross_revenue,
        paystack_fees: instructor.paystack_fees,
        net_after_paystack: instructor.net_after_paystack,
        instructor_earnings: instructor.total_earned,
        platform_earnings: instructor.platform_earnings,
        student_count: instructor.total_students,
      },
    });
  };

  const saveIdentityEdit = async () => {
    if (!selectedUser || !identityForm) return;
    if (!(await window.LearnAfricaDialog.confirm(`Save the identity and address corrections for ${selectedUser.name || selectedUser.email || 'this instructor'}? The change will be recorded in the Admin audit log.`))) return;
    setSavingIdentity(true);
    try {
      await API(`/api/admin/instructor-applications/${selectedUser.id}/identity`, {
        method: 'PUT', body: JSON.stringify(identityForm),
      });
      showStatus('success', 'Identity updated.');
      setIdentityEditOpen(false);
      await viewUserDetail(selectedUser.id);
    } catch (e) { showStatus('error', e.message); }
    finally { setSavingIdentity(false); }
  };

  const saveUserEdit = async () => {
    if (!editUser) return;
    if (!(await window.LearnAfricaDialog.confirm(`Save the account detail changes for ${editUser.name || editUser.email || 'this user'}?`))) return;
    setActionLoading('editUser');
    try {
      await API(`/api/admin/users/${editUser.id}`, { method: 'PUT', body: JSON.stringify(editUser) });
      showStatus('success', 'User updated.');
      setEditUser(null);
      await load(tab);
    } catch (e) { showStatus('error', e.message); }
    setActionLoading('');
  };

  const saveFinancialRecord = async (event) => {
    event.preventDefault();
    const amount = Number(financialForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      showStatus('error', 'Enter an amount greater than zero.');
      return;
    }
    const recordLabel = financialForm.record_type === 'withdrawal' ? 'owner withdrawal' : 'business expense';
    if (!(await window.LearnAfricaDialog.confirm(`Record a ${recordLabel} of GH₵ ${amount.toFixed(2)}?${financialForm.description ? `\n\nDescription: ${financialForm.description}` : ''}${financialForm.reference ? `\nReference: ${financialForm.reference}` : ''}`))) return;
    setSavingFinancialRecord(true);
    try {
      await API('/api/admin/financial-records', {
        method: 'POST',
        body: JSON.stringify({ ...financialForm, amount }),
      });
      setFinancialForm(prev => ({ ...prev, amount: '', description: '', reference: '' }));
      setFinancialSummary(await API('/api/admin/financial-records'));
      showStatus('success', financialForm.record_type === 'withdrawal'
        ? 'Owner withdrawal recorded.' : 'Business expense recorded.');
    } catch (e) {
      showStatus('error', e.message);
    } finally {
      setSavingFinancialRecord(false);
    }
  };

  const saveSplit = async () => {
    const instructorShare = Number(splitForm.instructor_share);
    if (!Number.isFinite(instructorShare) || instructorShare < 0 || instructorShare > 100) {
      showStatus('error', 'Enter an instructor share between 0 and 100.');
      return;
    }
    const platformShare = 100 - instructorShare;
    if (!(await window.LearnAfricaDialog.confirm(`Apply this platform-wide revenue split to future eligible transactions?\n\nInstructor: ${instructorShare}%\nLearnAfrica: ${platformShare.toFixed(2)}%`))) return;
    setSavingSplit(true);
    try {
      const res = await API('/api/admin/revenue-split', {
        method: 'PUT',
        body: JSON.stringify({ instructor_share: parseFloat(splitForm.instructor_share) }),
      });
      showStatus('success', `Split updated: Instructor ${res.instructor_share}% / Platform ${res.admin_share}%`);
      // Reload earnings data
      const earnData = await API('/api/admin/earnings');
      setEarnings(earnData);
      setInstructorSplitEdits(Object.fromEntries((earnData.instructors || []).map(inst => [inst.id, String(inst.instructor_share_pct ?? splitForm.instructor_share)])));
      setSplitForm({ instructor_share: res.instructor_share });
    } catch (e) { showStatus('error', e.message); }
    setSavingSplit(false);
  };
  const saveInstructorSplit = async (instructorId, reset = false) => {
    const raw = instructorSplitEdits[instructorId];
    const value = reset ? null : Number(String(raw ?? '').trim());
    if (!reset && (String(raw ?? '').trim() === '' || !Number.isFinite(value) || value < 0 || value > 100)) {
      showStatus('error', 'Enter an instructor share between 0 and 100.');
      return;
    }
    const instructor = earnings?.instructors?.find(item => item.id === instructorId);
    const label = instructor?.name || instructor?.email || 'this instructor';
    const prompt = reset
      ? `Remove ${label}'s custom revenue split and return them to the platform default?`
      : `Change ${label}'s future revenue split?\n\nInstructor: ${value}%\nLearnAfrica: ${(100 - value).toFixed(2)}%`;
    if (!(await window.LearnAfricaDialog.confirm(prompt))) return;
    setSavingInstructorSplit(instructorId);
    try {
      const res = await API('/api/admin/instructors/' + instructorId + '/revenue-split', {
        method: 'PUT',
        body: JSON.stringify({ instructor_share: value }),
      });
      showStatus('success', reset
        ? 'Instructor returned to the platform default split.'
        : 'Instructor split saved: ' + res.instructor_share + '% / Platform ' + res.admin_share + '%');
      const earnData = await API('/api/admin/earnings');
      setEarnings(earnData);
      setInstructorSplitEdits(Object.fromEntries((earnData.instructors || []).map(inst => [inst.id, String(inst.instructor_share_pct ?? splitForm.instructor_share)])));
    } catch (e) {
      showStatus('error', e.message);
    } finally {
      setSavingInstructorSplit('');
    }
  };

  // ── Reusable user table row ───────────────────────────────────────────────
  const UserRow = ({ u, showEnrolled, showCourses, showStats }) => (
    <tr className="border-b border-border/40 hover:bg-muted/20 transition-colors">
      <td className="p-3">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xs shrink-0">
            {(u.name || 'U')[0].toUpperCase()}
          </div>
          <div>
            <p className="font-medium text-sm">{u.name}</p>
            <p className="text-xs text-muted-foreground">{u.email}</p>
            {(u.institution_name || u.index_number || u.current_form_name || u.current_class_name || u.current_programme_name || u.current_level_name) && (
              <p className="mt-0.5 max-w-[300px] text-[11px] text-muted-foreground">
                {[u.institution_name, u.current_programme_name, u.current_level_name, u.current_form_name, u.current_class_name].filter(Boolean).join(' · ')}
                {u.index_number ? ` · Index: ${u.index_number}` : ''}
                {u.current_academic_year_name ? ` · Academic year: ${u.current_academic_year_name}` : ''}{u.registration_year ? ` · Registered: ${u.registration_year}` : ''}{u.latest_course_year ? ` · Latest course enrolment year: ${u.latest_course_year}` : ''}
              </p>
            )}
          </div>
        </div>
      </td>
      {showEnrolled && <td className="p-3 text-center text-sm">{u.enrolled_count ?? '—'}</td>}
      {showCourses  && <td className="p-3 text-center text-sm">{u.course_count ?? '—'}</td>}
      {showStats && (
        <>
          <td className="p-3 text-center text-sm">{u.lessons_completed ?? 0}</td>
          <td className="p-3 text-center text-sm">{u.courses_completed ?? 0}</td>
          <td className="p-3 text-center text-sm">{u.streak ?? 0}</td>
        </>
      )}
      <td className="p-3"><STATUS_BADGE isActive={u.is_active} /></td>
      <td className="p-3 text-xs text-muted-foreground">{u.created_at?.slice(0,10)}</td>
      <td className="p-3">
        <div className="flex flex-wrap items-center gap-1">
          <button onClick={() => viewUserDetail(u.id)} title="View"
            className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-primary transition-colors">
            <Eye className="h-3.5 w-3.5" />
          </button>
          <button onClick={() => setEditUser({...u})} title="Edit"
            className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-primary transition-colors">
            <Edit2 className="h-3.5 w-3.5" />
          </button>
          <button onClick={() => toggleSuspend(u.id)} title={u.is_active ? 'Suspend' : 'Activate'}
            disabled={actionLoading === u.id + 'suspend'}
            className={cn('p-1.5 rounded transition-colors', u.is_active ? 'hover:bg-destructive/10 text-muted-foreground hover:text-destructive' : 'hover:bg-success/10 text-muted-foreground hover:text-success')}>
            {actionLoading === u.id + 'suspend' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : u.is_active ? <UserX className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}
          </button>
          {u.role !== 'superadmin' && u.id !== user?.id && (
            <button onClick={() => deleteUser(u.id, u.role)} title="Delete permanently"
              disabled={actionLoading === u.id + 'delete'}
              className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors">
              {actionLoading === u.id + 'delete' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>
      </td>
    </tr>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Shield className="h-8 w-8 text-primary" />Admin Panel
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">Welcome, {user?.name}. Full platform management.</p>
        </div>
        <div className="flex items-center gap-2">
          {stats?.pending_instructors > 0 && (
            <button onClick={() => setTab('Applications')}
              className="flex items-center gap-2 px-4 py-2 bg-warning/10 text-warning rounded-xl border border-warning/20 text-sm font-medium hover:bg-warning/20 transition-colors">
              <AlertTriangle className="h-4 w-4" />
              {stats.pending_instructors} pending
            </button>
          )}
          <a href="/admin/payment-recovery" className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-muted transition-colors">Payment Recovery</a>
          <button onClick={() => load(tab)} className="p-2 rounded-lg border border-border hover:bg-muted transition-colors" title="Refresh">
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Global status */}
      {globalStatus && (
        <div className={cn('flex items-center gap-3 p-4 rounded-xl border text-sm font-medium',
          globalStatus.type === 'success' ? 'bg-success/5 text-success border-success/20' : 'bg-destructive/5 text-destructive border-destructive/20')}>
          {globalStatus.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
          {globalStatus.msg}
          <button onClick={() => setGlobalStatus(null)} className="ml-auto opacity-60 hover:opacity-100 text-lg leading-none">×</button>
        </div>
      )}

      {/* Tabs */}
      <div className="relative">
      <div aria-hidden="true" className="pointer-events-none absolute right-0 top-0 bottom-4 w-10 bg-gradient-to-l from-background to-transparent md:hidden z-10" />
      <div className="flex gap-2 border-b border-border pb-4 pr-8 md:pr-2 overflow-x-auto scrollbar-thin -mx-2 px-2 [&::-webkit-scrollbar]:h-1">
        {TABS.map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={cn('px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all flex items-center gap-1.5',
              tab === t ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
            {t === 'Overview' && <BarChart2 className="h-3.5 w-3.5" />}
            {t === 'Students' && <Users className="h-3.5 w-3.5" />}
            {t === 'Education' && <GraduationCap className="h-3.5 w-3.5" />}
            {t === 'Leaderboard' && <Award className="h-3.5 w-3.5" />}
            {t === 'Instructors' && <GraduationCap className="h-3.5 w-3.5" />}
            {t === 'Courses' && <BookOpen className="h-3.5 w-3.5" />}
            {t === 'Applications' && <UserCheck className="h-3.5 w-3.5" />}
            {t === 'Deleted Accounts' && <Trash2 className="h-3.5 w-3.5" />}
            {t === 'Broadcast' && <Bell className="h-3.5 w-3.5" />}
            {t === 'Credentials' && <Award className="h-3.5 w-3.5" />}
            {t}
            {t === 'Applications' && (tabCounts.applications || stats?.pending_instructors) > 0 && (
              <span className="inline-flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-destructive text-destructive-foreground text-3xs font-bold">
                {tabCounts.applications || stats?.pending_instructors}
              </span>
            )}
            {t === 'Forgot Password Requests' && tabCounts.password_reset_requests > 0 && (
              <span className="inline-flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-destructive text-destructive-foreground text-3xs font-bold">
                {tabCounts.password_reset_requests}
              </span>
            )}
          </button>
        ))}
      </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary/50" /></div>
      ) : (
        <>
          {/* ── OVERVIEW ── */}
          {tab === 'Overview' && stats && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard title="Total Users"    value={stats.total_users}    icon={Users}      color="primary" />
                <StatCard title="Students"       value={stats.total_students} icon={Users}      color="success" />
                <StatCard title="Instructors"    value={stats.total_instructors} icon={GraduationCap} color="warning" />
                <StatCard title="Total Courses"  value={stats.total_courses}  icon={BookOpen}   color="primary" />
                <StatCard title="Enrollments"    value={stats.total_enrollments} icon={BarChart2} color="success" sub="all time" />
                <StatCard title="Pending Apps"   value={stats.pending_instructors} icon={Clock}  color={stats.pending_instructors > 0 ? 'warning' : 'primary'} />
                <StatCard title="Deleted Accounts" value={stats.deleted_accounts_count || 0} icon={Trash2} color="danger" sub="excluded from active users" />
              </div>

              <div className="grid lg:grid-cols-2 gap-6">
                <Card>
                  <CardHeader className="border-b border-border pb-3">
                    <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Recent Users</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <table className="w-full text-sm">
                      <tbody>
                        {(stats.recent_users || []).map(u => (
                          <tr key={u.id} className="border-b border-border/40 hover:bg-muted/20">
                            <td className="p-3 font-medium">{u.name}</td>
                            <td className="p-3"><ROLE_BADGE role={u.role} /></td>
                            <td className="p-3 text-xs text-muted-foreground">{u.created_at?.slice(0,10)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="border-b border-border pb-3">
                    <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Recent Courses</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <table className="w-full text-sm">
                      <tbody>
                        {(stats.recent_courses || []).map(c => (
                          <tr key={c.id} className="border-b border-border/40 hover:bg-muted/20">
                            <td className="p-3 font-medium max-w-[150px] truncate">{c.title}</td>
                            <td className="p-3 text-xs text-muted-foreground">{c.instructor_name}</td>
                            <td className="p-3 text-right text-xs">{c.enrollments} students</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {tab === 'Leaderboard' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-bold">Student Leaderboard</h2>
                <p className="text-sm text-muted-foreground mt-1">Admin view with student names and learning activity. Select View to open the existing student profile details.</p>
              </div>
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/30 border-b border-border">
                    <tr>
                      <th className="p-3 text-left">Rank</th><th className="p-3 text-left">Student</th>
                      <th className="p-3 text-right">Points</th><th className="p-3 text-right">Courses</th>
                      <th className="p-3 text-right">Badges</th><th className="p-3 text-right">Streak</th>
                      <th className="p-3 text-right">Avg. quiz score</th><th className="p-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {adminLeaderboard.map(row => (
                      <tr key={row.id} className="border-b border-border/40 hover:bg-muted/20">
                        <td className="p-3 font-semibold">#{row.rank}</td>
                        <td className="p-3"><p className="font-medium">{row.name}</p><p className="text-xs text-muted-foreground">{row.email}</p></td>
                        <td className="p-3 text-right tabular-nums">{row.points}</td>
                        <td className="p-3 text-right tabular-nums">{row.courses}</td>
                        <td className="p-3 text-right tabular-nums">{row.badges}</td>
                        <td className="p-3 text-right tabular-nums">{row.streak}</td>
                        <td className="p-3 text-right tabular-nums">{row.average_score == null ? '—' : row.average_score + '%'}</td>
                        <td className="p-3 text-right"><Button size="sm" variant="outline" onClick={() => viewUserDetail(row.id)}>View</Button></td>
                      </tr>
                    ))}
                    {adminLeaderboard.length === 0 && <tr><td colSpan={8} className="p-6 text-center text-muted-foreground">No student activity to rank yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ── STUDENTS ── */}
          {tab === 'Students' && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input placeholder="Search name, email or index number…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
                </div>
                <p className="text-sm text-muted-foreground">{filteredStudents.length} students</p>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                <BrandedSelect value={studentEducationFilter} onChange={e => { setStudentEducationFilter(e.target.value); setStudentInstitutionFilter('all'); setStudentFormFilter('all'); setStudentClassFilter('all'); setStudentProgrammeFilter('all'); setStudentLevelFilter('all'); }} className="h-10 rounded-lg border border-border bg-background px-3 text-sm">
                  <option value="all">All student categories</option>
                  <option value="tertiary">University / Tertiary</option>
                  <option value="shs">Senior High School</option>
                  <option value="independent">Other / Independent</option>
                  <option value="not_set">Not yet selected (existing account)</option>
                </BrandedSelect>
                <BrandedSelect value={studentInstitutionFilter} onChange={e => { setStudentInstitutionFilter(e.target.value); setStudentFormFilter('all'); setStudentClassFilter('all'); setStudentProgrammeFilter('all'); setStudentLevelFilter('all'); setStudentAcademicYearFilter('all'); }} className="h-10 rounded-lg border border-border bg-background px-3 text-sm">
                  <option value="all">All institutions</option>
                  {educationOptions.institutions.filter(item => Number(item.is_active) === 1 && (studentEducationFilter === 'all' || item.institution_type === studentEducationFilter)).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                </BrandedSelect>
                <BrandedSelect value={studentFormFilter} onChange={e => { setStudentFormFilter(e.target.value); setStudentClassFilter('all'); }} className="h-10 rounded-lg border border-border bg-background px-3 text-sm">
                  <option value="all">All forms</option>
                  {educationOptions.forms.filter(item => Number(item.is_active) === 1 && (studentInstitutionFilter === 'all' || item.institution_id === studentInstitutionFilter)).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                </BrandedSelect>
                <BrandedSelect value={studentClassFilter} onChange={e => setStudentClassFilter(e.target.value)} className="h-10 rounded-lg border border-border bg-background px-3 text-sm">
                  <option value="all">All classes</option>
                  {educationOptions.classes.filter(item => Number(item.is_active) === 1 && (studentFormFilter === 'all' || item.form_id === studentFormFilter)).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                </BrandedSelect>
                <BrandedSelect value={studentProgrammeFilter} onChange={e => setStudentProgrammeFilter(e.target.value)} className="h-10 rounded-lg border border-border bg-background px-3 text-sm">
                  <option value="all">All programmes</option>
                  {educationOptions.programmes.filter(item => Number(item.is_active) === 1 && (studentInstitutionFilter === 'all' || item.institution_id === studentInstitutionFilter)).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                </BrandedSelect>
                <BrandedSelect value={studentLevelFilter} onChange={e => setStudentLevelFilter(e.target.value)} className="h-10 rounded-lg border border-border bg-background px-3 text-sm">
                  <option value="all">All academic levels</option>
                  {educationOptions.levels.filter(item => Number(item.is_active) === 1 && (!item.institution_id || studentInstitutionFilter === 'all' || item.institution_id === studentInstitutionFilter)).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                </BrandedSelect>
                <BrandedSelect value={studentAcademicYearFilter} onChange={e => setStudentAcademicYearFilter(e.target.value)} className="h-10 rounded-lg border border-border bg-background px-3 text-sm">
                  <option value="all">All current academic years</option>
                  {[...new Map(students.filter(item => item.current_academic_year_id).map(item => [String(item.current_academic_year_id), item.current_academic_year_name || 'Academic year not named']))].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                </BrandedSelect>
                <BrandedSelect value={studentRegistrationYearFilter} onChange={e => setStudentRegistrationYearFilter(e.target.value)} className="h-10 rounded-lg border border-border bg-background px-3 text-sm">
                  <option value="all">All registration years</option>
                  {[...new Set(students.map(item => item.registration_year).filter(Boolean))].sort((a, b) => b - a).map(year => <option key={year} value={String(year)}>{year}</option>)}
                </BrandedSelect>
                <BrandedSelect value={studentCohortYearFilter} onChange={e => setStudentCohortYearFilter(e.target.value)} className="h-10 rounded-lg border border-border bg-background px-3 text-sm">
                  <option value="all">All latest course enrolment years</option>
                  {[...new Set(students.map(item => item.latest_course_year).filter(Boolean))].sort((a, b) => b - a).map(year => <option key={year} value={String(year)}>{year}</option>)}
                </BrandedSelect>
                <BrandedSelect value={studentIndexDigitFilter} onChange={e => setStudentIndexDigitFilter(e.target.value)} className="h-10 rounded-lg border border-border bg-background px-3 text-sm">
                  <option value="all">All index-number endings</option>
                  {Array.from({ length: 10 }, (_, digit) => <option key={digit} value={String(digit)}>Index number ends in {digit}</option>)}
                </BrandedSelect>
                <BrandedSelect value={studentIndexSort} onChange={e => setStudentIndexSort(e.target.value)} className="h-10 rounded-lg border border-border bg-background px-3 text-sm">
                  <option value="name">Sort by student name</option>
                  <option value="index_asc">Index number: ascending</option>
                  <option value="index_desc">Index number: descending</option>
                </BrandedSelect>
              </div>
              {(studentEducationFilter !== 'all' || studentInstitutionFilter !== 'all' || studentFormFilter !== 'all' || studentClassFilter !== 'all' || studentProgrammeFilter !== 'all' || studentLevelFilter !== 'all' || studentAcademicYearFilter !== 'all' || studentRegistrationYearFilter !== 'all' || studentCohortYearFilter !== 'all' || studentIndexDigitFilter !== 'all' || studentIndexSort !== 'name') && (
                <div className="flex justify-end">
                  <Button size="sm" variant="outline" onClick={() => { setStudentEducationFilter('all'); setStudentInstitutionFilter('all'); setStudentFormFilter('all'); setStudentClassFilter('all'); setStudentProgrammeFilter('all'); setStudentLevelFilter('all'); setStudentAcademicYearFilter('all'); setStudentRegistrationYearFilter('all'); setStudentCohortYearFilter('all'); setStudentIndexDigitFilter('all'); setStudentIndexSort('name'); }}>Clear education filters</Button>
                </div>
              )}
              <div className="overflow-x-auto rounded-xl border border-border -mx-0">
                <table className="w-full text-sm">
                  <thead className="bg-muted/30 border-b border-border">
                    <tr>
                      <th className="p-3 text-left font-medium text-muted-foreground">Student</th>
                      <th className="p-3 text-center font-medium text-muted-foreground">Enrolled</th>
                      <th className="p-3 text-center font-medium text-muted-foreground">Lessons</th>
                      <th className="p-3 text-center font-medium text-muted-foreground">Completed</th>
                      <th className="p-3 text-center font-medium text-muted-foreground">Streak</th>
                      <th className="p-3 font-medium text-muted-foreground">Status</th>
                      <th className="p-3 font-medium text-muted-foreground">Joined</th>
                      <th className="p-3 font-medium text-muted-foreground">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.map(u => (
                      <UserRow key={u.id} u={u} showEnrolled showStats />
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'Education' && <div className="space-y-6"><EducationManagement /><AcademicProgression /></div>}

          {/* ── INSTRUCTORS ── */}
          {tab === 'Instructors' && (
            <div className="space-y-4">
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="relative flex-1 min-w-0">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input placeholder="Search name, email or location…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
                  </div>
                  <p className="text-sm text-muted-foreground whitespace-nowrap">{filteredInstructors.length} of {instructors.length} instructors</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <BrandedSelect aria-label="Filter by account status" value={instructorAccountFilter} onChange={e => setInstructorAccountFilter(e.target.value)} className="h-10 rounded-lg border border-border bg-background px-3 text-sm">
                    <option value="all">All account statuses</option><option value="active">Active accounts</option><option value="suspended">Suspended accounts</option>
                  </BrandedSelect>
                  <BrandedSelect aria-label="Filter by instructor review status" value={instructorReviewFilter} onChange={e => setInstructorReviewFilter(e.target.value)} className="h-10 rounded-lg border border-border bg-background px-3 text-sm">
                    <option value="all">All application statuses</option><option value="approved">Approved</option><option value="pending">Pending</option><option value="rejected">Rejected</option>
                  </BrandedSelect>
                  <BrandedSelect aria-label="Filter by course presence" value={instructorCourseFilter} onChange={e => setInstructorCourseFilter(e.target.value)} className="h-10 rounded-lg border border-border bg-background px-3 text-sm">
                    <option value="all">All course activity</option><option value="has_courses">Has courses</option><option value="no_courses">No courses</option>
                  </BrandedSelect>
                </div>
                {(search || instructorAccountFilter !== 'all' || instructorReviewFilter !== 'all' || instructorCourseFilter !== 'all') && (
                  <div className="flex justify-end"><Button size="sm" variant="outline" onClick={() => { setSearch(''); setInstructorAccountFilter('all'); setInstructorReviewFilter('all'); setInstructorCourseFilter('all'); }}>Clear filters</Button></div>
                )}
              </div>
              <div className="space-y-4">
                {filteredInstructors.map(inst => (
                  <Card key={inst.id} className="overflow-hidden">
                    <div className="p-5">
                      <div className="flex items-start justify-between gap-4 flex-wrap">
                        <div className="flex items-center gap-4 min-w-0">
                          <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center font-bold text-primary text-lg shrink-0">
                            {(inst.name || 'I')[0].toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold break-words">{inst.name}</p>
                            <p className="text-sm text-muted-foreground break-all">{inst.email}</p>
                            <div className="flex items-center gap-2 mt-1">
                              <span className={cn('text-2xs font-bold px-2 py-0.5 rounded-full border',
                                inst.instructor_status === 'approved' ? 'bg-success/10 text-success border-success/20' :
                                inst.instructor_status === 'pending' ? 'bg-warning/10 text-warning border-warning/20' :
                                'bg-destructive/10 text-destructive border-destructive/20')}>
                                {inst.instructor_status}
                              </span>
                              {inst.location && <span className="text-xs text-muted-foreground">📍 {inst.location}</span>}
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground shrink-0">
                          <span className="flex items-center gap-1"><BookMarked className="h-4 w-4" />{inst.course_count} courses</span>
                          <span className="flex items-center gap-1"><Users className="h-4 w-4" />{inst.total_students} students</span>
                          <STATUS_BADGE isActive={inst.is_active} />
                        </div>
                      </div>

                      {inst.courses?.length > 0 && (
                        <div className="mt-4 pt-4 border-t border-border/50">
                          <p className="text-xs font-bold uppercase text-muted-foreground mb-2">Courses</p>
                          <div className="flex flex-wrap gap-2">
                            {inst.courses.map(c => (
                              <button key={c.id} type="button"
                                onClick={() => navigate(`/instructor/preview/${c.id}`)}
                                title="Preview this course as a student"
                                className="text-xs bg-muted px-2 py-1 rounded-lg border border-border flex items-center gap-1.5 hover:bg-primary/10 hover:border-primary/30 transition-colors">
                                {c.title}
                                <span className="text-muted-foreground">· {c.enrollments} students</span>
                                <Eye className="h-3 w-3 text-muted-foreground" />
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2 mt-4">
                        <button onClick={() => viewUserDetail(inst.id)} title="View details"
                          className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-border text-muted-foreground hover:bg-muted hover:text-primary transition-colors">
                          <Eye className="h-3.5 w-3.5" />View
                        </button>
                        <button onClick={() => viewInstructorStudents(inst)} title="View all students enrolled in this instructor’s courses"
                          className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-primary/30 text-primary hover:bg-primary/5 transition-colors">
                          <Users className="h-3.5 w-3.5" />View Students
                        </button>
                        <button onClick={() => toggleSuspend(inst.id)}
                          disabled={actionLoading === inst.id + 'suspend'}
                          className={cn('flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                            inst.is_active ? 'border-destructive/30 text-destructive hover:bg-destructive/10' : 'border-success/30 text-success hover:bg-success/10')}>
                          {inst.is_active ? <UserX className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}
                          {inst.is_active ? 'Suspend' : 'Activate'}
                        </button>
                        {inst.id !== user?.id && (
                          <button onClick={() => deleteUser(inst.id, inst.role)}
                            className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-destructive/30 text-destructive hover:bg-destructive/10 transition-colors">
                            <Trash2 className="h-3.5 w-3.5" />Delete
                          </button>
                        )}
                        {user?.role === 'superadmin' && (
                          <button onClick={() => setEmergencyTarget(inst)} title="Emergency password reset (superadmin only)"
                            className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-destructive text-destructive hover:bg-destructive hover:text-white transition-colors">
                            <ShieldAlert className="h-3.5 w-3.5" />Emergency Password Reset
                          </button>
                        )}
                      </div>
                    </div>
                  </Card>
                ))}
                {filteredInstructors.length === 0 && (
                  <div className="rounded-xl border border-dashed border-border py-10 text-center text-sm text-muted-foreground">No instructors match your search and filters.</div>
                )}
              </div>
            </div>
          )}

          {/* ── COURSES ── */}
          {tab === 'Courses' && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input placeholder="Search courses…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
                </div>
                <p className="text-sm text-muted-foreground">{filterList(courses, ['title','category','instructor_name']).length} courses</p>
              </div>
              <div className="overflow-x-auto rounded-xl border border-border -mx-0">
                <table className="w-full text-sm">
                  <thead className="bg-muted/30 border-b border-border">
                    <tr>
                      <th className="p-3 text-left font-medium text-muted-foreground">Course</th>
                      <th className="p-3 text-left font-medium text-muted-foreground">Instructor</th>
                      <th className="p-3 text-left font-medium text-muted-foreground">Category</th>
                      <th className="p-3 text-center font-medium text-muted-foreground">Price</th>
                      <th className="p-3 text-center font-medium text-muted-foreground">Students</th>
                      <th className="p-3 text-left font-medium text-muted-foreground">Status</th>
                      <th className="p-3 text-right font-medium text-muted-foreground">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filterList(courses, ['title','category','instructor_name']).map(c => (
                      <tr key={c.id} className="border-b border-border/40 hover:bg-muted/20">
                        <td className="p-3 font-medium max-w-[200px]"><p className="truncate">{c.title}</p></td>
                        <td className="p-3 text-muted-foreground">{c.instructor_name}</td>
                        <td className="p-3 text-muted-foreground">{c.category}</td>
                        <td className="p-3 text-center">{c.is_free ? <span className="text-success font-medium">Free</span> : `${formatPrice(c.price)}`}</td>
                        <td className="p-3 text-center">{c.student_count || c.enrollments}</td>
                        <td className="p-3"><STATUS_BADGE status={c.status || 'published'} /></td>
                        <td className="p-3">
                          <div className="flex justify-end gap-1">
                            <button onClick={() => navigate(`/instructor/courses/edit/${c.id}`)}
                              title="Manage course content and quiz settings"
                              className="flex items-center gap-1 px-2 py-1 text-xs rounded border border-primary/30 text-primary hover:bg-primary/5 transition-colors">
                              Manage
                            </button>
                            <button onClick={() => viewCourseStudents(c)}
                              title="View students and course financial breakdown"
                              className="flex items-center gap-1 px-2 py-1 text-xs rounded border border-primary/30 text-primary hover:bg-primary/5 transition-colors">
                              <Users className="h-3.5 w-3.5" />Students
                            </button>
                            <button onClick={() => navigate(`/instructor/preview/${c.id}`)}
                              title="Preview this course as a student"
                              className="flex items-center gap-1 px-2 py-1 text-xs rounded border border-border text-muted-foreground hover:bg-muted hover:text-primary transition-colors">
                              <Eye className="h-3.5 w-3.5" />Preview
                            </button>
                            {c.status !== 'suspended'
                              ? <button onClick={() => setCourseStatus(c.id, 'suspended')}
                                  disabled={actionLoading === c.id + 'suspended'}
                                  className="px-2 py-1 text-xs rounded border border-destructive/30 text-destructive hover:bg-destructive/10 transition-colors">
                                  Suspend
                                </button>
                              : <button onClick={() => setCourseStatus(c.id, 'published')}
                                  disabled={actionLoading === c.id + 'published'}
                                  className="px-2 py-1 text-xs rounded border border-success/30 text-success hover:bg-success/10 transition-colors">
                                  Restore
                                </button>}
                            <button onClick={() => deleteCourse(c.id)}
                              disabled={actionLoading === c.id + 'delete'}
                              className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors">
                              {actionLoading === c.id + 'delete' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ── APPLICATIONS ── */}
          {tab === 'Applications' && (
            <div className="space-y-5">
              <div className="rounded-xl border border-warning/30 bg-warning/10 p-4">
                <p className="text-sm font-semibold text-foreground">Instructor application review</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Applicants are advised that review may take up to 5 working days. The LearnAfrica team may
                  contact them using the phone number or email they submitted, either before or after a decision.
                  Only active, non-deleted instructor accounts appear here. Deleted applications remain available
                  in the Deleted Accounts section for administrative history.
                </p>
              </div>
              <div className="flex gap-2">
                {['pending','approved','rejected'].map(s => (
                  <button key={s} onClick={() => setAppFilter(s)}
                    className={cn('px-4 py-2 rounded-lg text-sm font-medium capitalize transition-all',
                      appFilter === s ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/70')}>
                    {s}
                  </button>
                ))}
              </div>
              {applications.length === 0
                ? <div className="text-center py-16 text-muted-foreground">No {appFilter} applications.</div>
                : applications.map(app => (
                  <Card key={app.id} className="p-6">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="space-y-2 flex-1">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary">
                            {(app.name || 'U')[0].toUpperCase()}
                          </div>
                          <div>
                            <p className="font-bold">{app.name}</p>
                            <p className="text-sm text-muted-foreground break-all inline-flex items-center gap-1.5">
                              <Mail className="h-3.5 w-3.5 shrink-0" />{app.email || 'Email not provided'}
                            </p>
                            <p className="text-xs text-muted-foreground inline-flex items-center gap-1.5">
                              <Phone className="h-3.5 w-3.5 shrink-0" />
                              {app.phone || 'Phone number not provided'}
                            </p>
                          </div>
                        </div>
                        {app.bio && <p className="text-sm text-muted-foreground">{app.bio}</p>}
                        <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                          {app.location && <span className="inline-flex min-w-0 items-start gap-1.5 break-words"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />{app.location}</span>}
                          {app.website && <a href={app.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-primary hover:underline"><Globe className="h-3.5 w-3.5 shrink-0" />Website</a>}
                          <span>Applied: {app.applied_at?.slice(0,10)}</span>
                        </div>
                        {(app.id_number || app.ghana_card_number || app.ghana_post_gps || app.country || app.city) && (
                          <div className="flex flex-wrap gap-2 text-xs font-medium">
                            {app.country && (
                              <span className="inline-flex min-w-0 max-w-full items-start gap-1.5 rounded-md bg-muted px-2.5 py-1.5">
                                <Globe className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                <span className="break-words">{countryLabelOf(app.country)}</span>
                              </span>
                            )}
                            {(app.id_number || app.ghana_card_number) && (
                              <span className="inline-flex min-w-0 max-w-full items-start gap-1.5 rounded-md bg-muted px-2.5 py-1.5">
                                <CreditCard className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                <span className="min-w-0 break-words">{idTypeLabel(app.id_type)}: <span className="font-mono">{app.id_number || app.ghana_card_number}</span></span>
                              </span>
                            )}
                            {(app.city || app.region || app.street_address || app.postal_code) && (
                              <span className="inline-flex min-w-0 max-w-full items-start gap-1.5 rounded-md bg-muted px-2.5 py-1.5">
                                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                <span className="break-words">{[app.street_address, app.city, app.region, app.postal_code].filter(Boolean).join(', ')}</span>
                              </span>
                            )}
                            {(app.digital_address || app.ghana_post_gps) && (
                              <span className="inline-flex min-w-0 max-w-full items-start gap-1.5 rounded-md bg-muted px-2.5 py-1.5">
                                <ScanLine className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                <span className="min-w-0 break-words">{app.digital_address || app.ghana_post_gps}</span>
                              </span>
                            )}
                          </div>
                        )}
                        {app.admin_note && <p className="text-xs italic text-muted-foreground border-l-2 border-border pl-2">{app.admin_note}</p>}
                      </div>
                      {app.account_deleted_at || app.account_is_active === 0 ? (
                        <div className="shrink-0 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"><p className="font-semibold">{app.account_deleted_at ? 'Account deleted' : 'Account inactive'}</p><p className="text-xs">{app.account_deleted_at ? `Deleted ${new Date(app.account_deleted_at).toLocaleString()}` : 'Deletion date/reason was not recorded on this older account.'}</p><p className="mt-1 text-xs">Approval is disabled. This application remains for history.</p></div>
                      ) : appFilter === 'pending' ? (
                        <div className="flex gap-2 shrink-0">
                          <Button size="sm" disabled={actionLoading === app.user_id + 'approve'} onClick={() => reviewApp(app.user_id, 'approve')}
                            className="bg-success text-white hover:bg-success/90">
                            {actionLoading === app.user_id + 'approve' ? <Loader2 className="h-4 w-4 animate-spin" /> : <><CheckCircle2 className="h-4 w-4 mr-1" />Approve</>}
                          </Button>
                          <Button size="sm" variant="outline" disabled={actionLoading === app.user_id + 'reject'} onClick={() => reviewApp(app.user_id, 'reject', 'Application did not meet requirements.')}
                            className="text-destructive border-destructive/30 hover:bg-destructive hover:text-white">
                            {actionLoading === app.user_id + 'reject' ? <Loader2 className="h-4 w-4 animate-spin" /> : <><XCircle className="h-4 w-4 mr-1" />Reject</>}
                          </Button>
                        </div>
                      ) : (
                        <span className={cn('px-3 py-1 rounded-full text-xs font-bold',
                          appFilter === 'approved' ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive')}>
                          {appFilter}
                        </span>
                      )}
                    </div>
                  </Card>
                ))}
            </div>
          )}

          {/* ── BROADCAST ── */}
          {tab === 'Earnings' && (
            <div className="space-y-6">
              <Card className="p-5"><AdminFinancialReports /></Card>
              {/* Financial summary and owner-entered cash movements */}
              <Card className="p-5 space-y-5">
                <div>
                  <h2 className="text-lg font-bold flex items-center gap-2">
                    <Wallet className="h-5 w-5 text-primary" /> Financial Summary
                  </h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    A record-based overview of successful transactions, Paystack fees calculated using your saved rate, instructor payouts and business expenses you record here.
                  </p>
                </div>
                {financialSummary?.error ? (
                  <p className="text-sm text-warning">Financial summary is temporarily unavailable. Your existing Earnings information remains available.</p>
                ) : financialSummary ? (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                      {[
                        ['Total successful payments received', financialSummary.total_collected],
                        ['Configured Paystack fee calculation', financialSummary.paystack_fees],
                        ['Revenue after Paystack transaction fees', financialSummary.net_after_paystack],
                        ['Instructor share earned', financialSummary.instructor_earned],
                        ['LearnAfrica share (after Paystack fees, before other expenses)', financialSummary.platform_earned],
                        ['Completed instructor payouts', financialSummary.instructor_paid],
                        ['Unpaid instructor balance', financialSummary.instructor_outstanding],
                        ['Recorded operating expenses', financialSummary.other_expenses],
                        ['Owner withdrawals', financialSummary.owner_withdrawals],
                        ['Original value of refunded transactions', financialSummary.refunded_transaction_value],
                      ].map(([label, value]) => (
                        <div key={label} className="rounded-xl border border-border bg-muted/20 p-3">
                          <p className="text-xs text-muted-foreground">{label}</p>
                          <p className="text-lg font-bold mt-1 tabular-nums">{formatPrice(value || 0)}</p>
                          {label === 'Configured Paystack fee calculation' && (
                            <>
                              <p className="text-[10px] text-muted-foreground mt-1">
                                Configured Paystack fee calculation using the saved rate
                              </p>
                              <p className="text-[10px] text-muted-foreground">
                                This is not a separate LearnAfrica fee or a provider-reported amount
                              </p>
                            </>
                          )}
                        </div>
                      ))}
                      <div className="rounded-xl border border-success/30 bg-success/5 p-3">
                        <p className="text-xs text-muted-foreground">Estimated platform ledger balance after fees, payouts and recorded expenses</p>
                        <p className="text-lg font-bold text-success mt-1 tabular-nums">{formatPrice(financialSummary.estimated_remaining || 0)}</p>
                      </div>
                      <div className="rounded-xl border border-border bg-muted/20 p-3">
                        <p className="text-xs text-muted-foreground">Estimated platform balance after instructor obligations</p>
                        <p className={cn('text-lg font-bold mt-1 tabular-nums', Number(financialSummary.available_after_instructor_obligations || 0) < 0 ? 'text-destructive' : 'text-foreground')}>
                          {formatPrice(financialSummary.available_after_instructor_obligations || 0)}
                        </p>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Actual Paystack processing fees reported by the provider: <strong>{formatPrice(financialSummary.paystack_fees_actual || 0)}</strong>.
                      {Number(financialSummary.paystack_fee_unverified_count || 0) > 0
                        ? ` Provider fee data is unavailable for ${financialSummary.paystack_fee_unverified_count} successful course or quiz transactions.`
                        : ' Provider fee data is available for all included course and quiz transactions.'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      The configured Paystack fee is counted once. Actual provider-reported fees are shown separately for reconciliation and are not added again. Do not record Paystack fees as manual expenses. A transfer to your bank is an owner withdrawal, not a business expense.
                    </p>
                  </>
                ) : (
                  <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-primary/50" /></div>
                )}
                <div className="border-t border-border pt-4 space-y-3">
                  <h3 className="font-semibold text-sm">Record a financial movement</h3>
                  <form onSubmit={saveFinancialRecord} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <BrandedSelect
                      value={financialForm.record_type}
                      onChange={e => setFinancialForm(prev => ({
                        ...prev, record_type: e.target.value,
                        category: e.target.value === 'withdrawal' ? 'Owner withdrawal' : 'Other business expense',
                      }))}
                      className="h-10 rounded-lg border border-border bg-background px-3 text-sm"
                    >
                      <option value="expense">Business expense</option>
                      <option value="withdrawal">Owner withdrawal</option>
                    </BrandedSelect>
                    <input required maxLength={80} value={financialForm.category}
                      onChange={e => setFinancialForm(prev => ({ ...prev, category: e.target.value }))}
                      placeholder="Category (e.g. hosting, internet, equipment)"
                      className="h-10 rounded-lg border border-border bg-background px-3 text-sm" />
                    <input required type="number" min="0.01" step="0.01" value={financialForm.amount}
                      onChange={e => setFinancialForm(prev => ({ ...prev, amount: e.target.value }))}
                      placeholder="Amount (GHS)"
                      className="h-10 rounded-lg border border-border bg-background px-3 text-sm" />
                    <input maxLength={120} value={financialForm.reference}
                      onChange={e => setFinancialForm(prev => ({ ...prev, reference: e.target.value }))}
                      placeholder="Reference (optional)"
                      className="h-10 rounded-lg border border-border bg-background px-3 text-sm" />
                    <input maxLength={500} value={financialForm.description}
                      onChange={e => setFinancialForm(prev => ({ ...prev, description: e.target.value }))}
                      placeholder="Description (optional)"
                      className="h-10 rounded-lg border border-border bg-background px-3 text-sm sm:col-span-2" />
                    <Button type="submit" disabled={savingFinancialRecord} className="sm:col-span-2">
                      {savingFinancialRecord ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Plus className="h-4 w-4 mr-2" />}
                      {savingFinancialRecord ? 'Saving…' : 'Save financial record'}
                    </Button>
                  </form>
                </div>
                {(financialSummary?.records || []).length > 0 && (
                  <div className="border-t border-border pt-4">
                    <h3 className="font-semibold text-sm mb-3">Recent financial records</h3>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead><tr className="border-b border-border text-left text-xs text-muted-foreground">
                          <th className="py-2 pr-3">Type</th><th className="py-2 pr-3">Category</th>
                          <th className="py-2 pr-3 text-right">Amount</th><th className="py-2">Date</th>
                        </tr></thead>
                        <tbody>
                          {financialSummary.records.map(record => (
                            <tr key={record.id} className="border-b border-border/50">
                              <td className="py-2 pr-3 capitalize">{record.record_type}</td>
                              <td className="py-2 pr-3">{record.category}</td>
                              <td className="py-2 pr-3 text-right font-medium">{formatPrice(record.amount)}</td>
                              <td className="py-2 text-muted-foreground">{record.created_at ? new Date(record.created_at).toLocaleDateString() : '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </Card>
              {/* Revenue Split Control */}
              <Card className="p-6 space-y-5">
                <div>
                  <h2 className="text-lg font-bold flex items-center gap-2">
                    <DollarSign className="h-5 w-5 text-primary" /> Revenue Split
                  </h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    Set the default split for instructors without an individual override. Individual overrides affect only new course purchases and paid quiz-attempt transactions. Existing transactions, receipts, earnings already recorded, and payouts keep their original amounts.
                  </p>
                </div>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-semibold">
                      Instructor Share: <span className="text-primary font-bold">{splitForm.instructor_share}%</span>
                      &nbsp;&nbsp;|&nbsp;&nbsp;
                      Platform Share: <span className="text-success font-bold">{100 - parseFloat(splitForm.instructor_share || 0)}%</span>
                    </label>
                    <input type="range" min="0" max="100" step="1"
                      value={splitForm.instructor_share}
                      onChange={e => setSplitForm({ instructor_share: parseFloat(e.target.value) })}
                      className="w-full accent-primary cursor-pointer" />
                    <div className="flex rounded-full overflow-hidden h-3">
                      <div className="bg-primary transition-all" style={{width:`${splitForm.instructor_share}%`}} />
                      <div className="bg-success transition-all" style={{width:`${100 - parseFloat(splitForm.instructor_share||0)}%`}} />
                    </div>
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>0% instructor</span>
                      <span>100% instructor</span>
                    </div>
                  </div>
                  <Button onClick={async () => {
                    setActionLoading('split');
                    try {
                      const res = await API('/api/admin/revenue-split', {
                        method: 'PUT',
                        body: JSON.stringify({ instructor_share: parseFloat(splitForm.instructor_share) }),
                      });
                      showStatus('success', `Split updated: Instructor ${res.instructor_share}% / Platform ${res.admin_share}%`);
                      const earnData = await API('/api/admin/earnings');
                      setEarnings(earnData);
                      setInstructorSplitEdits(Object.fromEntries((earnData.instructors || []).map(inst => [inst.id, String(inst.instructor_share_pct ?? splitForm.instructor_share)])));
                    } catch(e) { showStatus('error', e.message); }
                    setActionLoading('');
                  }} disabled={actionLoading === 'split'} className="w-full">
                    {actionLoading === 'split' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                    Save Revenue Split
                  </Button>
                </div>
              </Card>

              {/* Paystack fee rate: calculated by LearnAfrica and separate from the revenue split */}
              <Card className="p-5 space-y-4">
                <div>
                  <h2 className="font-bold text-base">Paystack Fees</h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    Set the Paystack fee rate LearnAfrica should calculate on successful course and extra-attempt payments. This calculation is independent of the payment provider. Instructor-specific rates can be set in the instructor table below.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                  <label className="text-sm space-y-1">
                    <span className="font-medium">Paystack fee rate (%) · default for all instructors</span>
                    <input type="number" min="0" max="100" step="0.01"
                      value={paystackFeePolicy.default_rate_pct ?? 0}
                      onChange={e => setPaystackFeePolicy(p => ({ ...p, default_rate_pct: e.target.value }))}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2" />
                  </label>
                  <label className="text-sm space-y-1">
                    <span className="font-medium">Effective from</span>
                    <BrandedDatePicker value={paystackFeePolicy.effective_from || ''}
                      onChange={e => { setPaystackFeePolicy(p => ({ ...p, effective_from: e.target.value })); setFeePreview(null); }}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2" />
                  </label>
                  <div className="flex gap-2">
                    <Button variant="outline" className="flex-1"
                      onClick={async () => {
                        try {
                          const preview = await API('/api/admin/paystack-fee-policy/preview', { method: 'POST', body: JSON.stringify({ effective_from: paystackFeePolicy.effective_from }) });
                          setFeePreview(preview);
                        } catch (e) { showStatus('error', e.message); }
                      }}>Preview impact</Button>
                    <Button className="flex-1" disabled={savingFeePolicy}
                      onClick={async () => {
                        const rate = Number(paystackFeePolicy.default_rate_pct);
                        if (!Number.isFinite(rate) || rate < 0 || rate > 100) { showStatus('error', 'Enter a Paystack fee rate between 0 and 100.'); return; }
                        if (!(await window.LearnAfricaDialog.confirm(`Save the default Paystack fee rate of ${rate}% effective from ${paystackFeePolicy.effective_from || 'the selected date'}? This affects the financial calculations for the selected period; recorded payouts are not rewritten.`))) return;
                        setSavingFeePolicy(true);
                        try {
                          const saved = await API('/api/admin/paystack-fee-policy', { method: 'PUT', body: JSON.stringify({
                            default_rate_pct: Number(paystackFeePolicy.default_rate_pct),
                            effective_from: paystackFeePolicy.effective_from,
                          }) });
                          setPaystackFeePolicy(saved);
                          // Refresh both financial views immediately so the selected date/rate is reflected in the displayed amounts.
                          const [updatedEarnings, updatedFinancialSummary] = await Promise.all([
                            API('/api/admin/earnings'),
                            API('/api/admin/financial-records'),
                          ]);
                          setEarnings(updatedEarnings);
                          setFinancialSummary(updatedFinancialSummary);
                          showStatus('success', 'Paystack fee rate saved and financial figures refreshed.');
                        } catch (e) { showStatus('error', e.message); }
                        setSavingFeePolicy(false);
                      }}>{savingFeePolicy ? 'Saving…' : 'Save fee policy'}</Button>
                  </div>
                </div>
                {feePreview && (
                  <div className="rounded-lg border border-border bg-muted/20 p-3 text-sm space-y-1">
                    <p className="font-semibold">Impact preview from {feePreview.effective_from}</p>
                    <p>{Number(feePreview.transaction_count || 0).toLocaleString()} successful course and extra-attempt payments</p>
                    <p>Gross amount: {formatPrice(feePreview.gross || 0)}</p>
                    <p>Paystack fees calculated at this rate: {formatPrice(feePreview.estimated_policy_fees || 0)}</p>
                    <p className="text-muted-foreground">{feePreview.note}</p>
                  </div>
                )}
                {(paystackFeePolicy.history || []).length > 0 && (
                  <div className="border-t border-border pt-3 space-y-2">
                    <h3 className="font-semibold text-sm">Recent fee-policy changes</h3>
                    <div className="max-h-48 overflow-y-auto space-y-2">
                      {[...(paystackFeePolicy.history || [])].slice(-8).reverse().map((entry, index) => (
                        <div key={entry.changed_at || index} className="text-xs rounded-md bg-muted/20 p-2 flex flex-wrap justify-between gap-2">
                          <span>
                            {entry.action === 'override' ? 'Instructor override' : entry.action === 'reset_to_default' ? 'Instructor reset' : 'Default rate change'}
                            {entry.instructor_id ? ' · Instructor ' + entry.instructor_id : ''}
                          </span>
                          <span className="text-muted-foreground">
                            {entry.old_rate_pct !== undefined ? Number(entry.old_rate_pct).toFixed(2) + '% → ' + Number(entry.new_rate_pct).toFixed(2) + '%' : entry.rate_pct !== null && entry.rate_pct !== undefined ? Number(entry.rate_pct).toFixed(2) + '%' : 'Reset to default'}
                            {' · '}{entry.changed_at ? new Date(entry.changed_at).toLocaleString() : 'Date unavailable'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                <div className="text-xs text-muted-foreground">
                  Instructor-specific rates are stored separately from the revenue split. Resetting an instructor rate returns them to the default. The selected date controls which payments are included in the reports and when this calculated Paystack fee applies. Recorded transaction shares and completed payouts are not rewritten.
                </div>
              </Card>

              {/* Earnings breakdown per instructor */}
              {earnings && (
                <Card className="overflow-hidden">
                  <div className="p-5 border-b border-border bg-muted/20">
                    <h2 className="font-bold text-base">Platform Income Overview</h2>
                    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 mt-4">
                      <div className="text-left p-3 bg-background rounded-xl border border-border">
                        <p className="text-lg font-bold">{formatPrice(earnings.total_gross || 0)}</p>
                        <p className="text-xs text-muted-foreground mt-1">Successful course and quiz payments before fees</p>
                      </div>
                      <div className="text-left p-3 bg-primary/5 rounded-xl border border-primary/20">
                        <p className="text-lg font-bold text-primary">{formatPrice(earnings.instructors_total || 0)}</p>
                        <p className="text-xs text-muted-foreground mt-1">Instructor share earned</p>
                      </div>
                      <div className="text-left p-3 bg-success/5 rounded-xl border border-success/20">
                        <p className="text-lg font-bold text-success">{formatPrice(earnings.platform_course_earnings || 0)}</p>
                        <p className="text-xs text-muted-foreground mt-1">LearnAfrica course share (excluding service fees)</p>
                      </div>
                      <div className="text-left p-3 bg-warning/5 rounded-xl border border-warning/20">
                        <p className="text-lg font-bold text-warning">{formatPrice(earnings.registration_fees_total || 0)}</p>
                        <p className="text-xs text-muted-foreground mt-1">Registration income (platform-owned)</p>
                      </div>
                      <div className="text-left p-3 bg-primary/5 rounded-xl border border-primary/20">
                        <p className="text-lg font-bold text-primary">{formatPrice(earnings.statement_service_fees_total || 0)}</p>
                        <p className="text-xs text-muted-foreground mt-1">Statement service income (platform-owned)</p>
                      </div>
                      <div className="text-left p-3 bg-muted/30 rounded-xl border border-border">
                        <p className="text-lg font-bold">{formatPrice(earnings.paystack_fees_total || 0)}</p>
                        <p className="text-xs text-muted-foreground mt-1">Configured Paystack fee calculation</p>
                        <p className="text-[10px] text-muted-foreground mt-1">Counted once, not an additional LearnAfrica fee</p>
                      </div>
                      <div className="text-left p-3 bg-muted/30 rounded-xl border border-border">
                        <p className="text-lg font-bold">{formatPrice(earnings.paystack_fees_actual_total || 0)}</p>
                        <p className="text-xs text-muted-foreground mt-1">Actual Paystack fees reported by provider</p>
                        <p className="text-[10px] text-muted-foreground mt-1">
                          {Number(earnings.paystack_fee_unverified_count || 0)} successful transactions without provider fee data
                        </p>
                      </div>
                      <div className="text-left p-3 bg-success/5 rounded-xl border border-success/20">
                        <p className="text-lg font-bold text-success">{formatPrice(earnings.net_after_paystack_total ?? earnings.total_gross ?? 0)}</p>
                        <p className="text-xs text-muted-foreground mt-1">Course revenue after configured Paystack fees</p>
                      </div>
                    </div>
                    <p className="mt-3 text-xs text-muted-foreground">The course share, registration income and statement service income are separate components. Add these three figures once to reconcile total LearnAfrica platform income; service fees are not included in the course-share figure.</p>
                  </div>
                  {(earnings.instructors||[]).length > 0 ? (
                    <>
                      <div className="mb-3 rounded-xl border border-border bg-muted/10 p-3 space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_220px_auto] gap-2">
                          <div className="relative min-w-0">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input aria-label="Search earnings instructors by name or email" placeholder="Search instructor name or email…" value={earningsInstructorSearch} onChange={e => setEarningsInstructorSearch(e.target.value)} className="pl-9" />
                          </div>
                          <BrandedSelect aria-label="Filter earnings instructors by course activity" value={earningsInstructorCourseFilter} onChange={e => setEarningsInstructorCourseFilter(e.target.value)} className="h-10 rounded-lg border border-border bg-background px-3 text-sm">
                            <option value="all">All course activity</option>
                            <option value="has_courses">Has courses</option>
                            <option value="no_courses">No courses</option>
                          </BrandedSelect>
                          <Button size="sm" variant="outline" disabled={!earningsInstructorSearch && earningsInstructorCourseFilter === 'all'} onClick={() => { setEarningsInstructorSearch(''); setEarningsInstructorCourseFilter('all'); }}>Clear</Button>
                        </div>
                        <p className="text-xs text-muted-foreground">{filteredEarningsInstructors.length} of {(earnings.instructors || []).length} instructors shown</p>
                      </div>
                      <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-muted/20 border-b border-border">
                          <tr>
                            <th className="text-left p-3 font-medium text-muted-foreground">Instructor</th>
                            <th className="text-center p-3 font-medium text-muted-foreground">Courses</th>
                            <th className="text-right p-3 font-medium text-muted-foreground">Gross course revenue</th>
                            <th className="text-right p-3 font-medium text-muted-foreground">Configured Paystack fee</th>
                            <th className="text-right p-3 font-medium text-muted-foreground">After Paystack fee</th>
                            <th className="text-right p-3 font-medium text-muted-foreground">Instructor share earned</th>
                            <th className="text-right p-3 font-medium text-muted-foreground">LearnAfrica share</th>
                            <th className="text-left p-3 font-medium text-muted-foreground">Future Split Override</th>
                            <th className="text-left p-3 font-medium text-muted-foreground">Configured fee override</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredEarningsInstructors.map((inst, i) => (
                            <tr key={inst.id||i} className="border-b border-border/40 hover:bg-muted/20">
                              <td className="p-3">
                                <p className="font-medium">{inst.name}</p>
                                <p className="text-xs text-muted-foreground">{inst.email}</p>
                              </td>
                              <td className="p-3 text-center">{inst.course_count}</td>
                              <td className="p-3 text-right font-medium">{formatPrice(inst.gross_revenue)}</td>
                              <td className="p-3 text-right text-muted-foreground">
                                {formatPrice(inst.paystack_fees || 0)}
                              </td>
                              <td className="p-3 text-right font-medium">{formatPrice(inst.net_after_paystack ?? inst.gross_revenue)}</td>
                              <td className="p-3 text-right font-bold text-primary">{formatPrice(inst.instructor_earnings)}</td>
                              <td className="p-3 text-right text-success">{formatPrice(inst.platform_earnings)}</td>
                              <td className="p-3 min-w-[190px]">
                                {inst.role === "instructor" ? (
                                  <>
                                    <div className="flex items-center gap-2">
                                      <input
                                        type="number" min="0" max="100" step="0.01"
                                        aria-label={"Instructor share for " + inst.name}
                                        value={instructorSplitEdits[inst.id] ?? String(inst.instructor_share_pct ?? 50)}
                                        onChange={e => setInstructorSplitEdits(prev => ({ ...prev, [inst.id]: e.target.value }))}
                                        className="w-20 rounded-md border border-border bg-background px-2 py-1 text-sm tabular-nums"
                                      />
                                      <span className="text-xs text-muted-foreground">/ {100 - Number(instructorSplitEdits[inst.id] ?? inst.instructor_share_pct ?? 50)}%</span>
                                    </div>
                                    <div className="flex flex-wrap gap-1 mt-2">
                                      <Button size="sm" onClick={() => saveInstructorSplit(inst.id)} disabled={savingInstructorSplit === inst.id}>
                                        {savingInstructorSplit === inst.id ? 'Saving…' : 'Save'}
                                      </Button>
                                      {inst.has_custom_split && (
                                        <Button size="sm" variant="outline" onClick={() => saveInstructorSplit(inst.id, true)} disabled={savingInstructorSplit === inst.id}>
                                          Reset
                                        </Button>
                                      )}
                                    </div>
                                    <p className="text-[11px] text-muted-foreground mt-1">{inst.has_custom_split ? 'Custom split · future payments only' : 'Using platform default'}</p>
                                  </>
                                ) : (
                                  <span className="text-xs text-muted-foreground">Platform-owned account</span>
                                )}
                              </td>
                              <td className="p-3 min-w-[190px]">
                                {inst.role === 'instructor' ? (
                                  <>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <input type="number" min="0" max="100" step="0.01"
                                        aria-label={"Paystack fee rate for " + inst.name}
                                        value={feeOverrideEdits[inst.id] ?? ''}
                                        placeholder={String(paystackFeePolicy.default_rate_pct ?? 0)}
                                        onChange={e => setFeeOverrideEdits(prev => ({ ...prev, [inst.id]: e.target.value }))}
                                        className="w-24 rounded-md border border-border bg-background px-2 py-1 text-sm tabular-nums" />
                                      <span className="text-xs text-muted-foreground">%</span>
                                      <BrandedDatePicker aria-label={"Paystack fee effective date for " + inst.name}
                                        value={feeOverrideDates[inst.id] ?? paystackFeePolicy.effective_from ?? ''}
                                        onChange={e => setFeeOverrideDates(prev => ({ ...prev, [inst.id]: e.target.value }))}
                                        className="rounded-md border border-border bg-background px-2 py-1 text-xs" />
                                    </div>
                                    <div className="flex flex-wrap gap-1 mt-2">
                                      <Button size="sm" disabled={savingFeeOverride === inst.id || feeOverrideEdits[inst.id] === undefined || feeOverrideEdits[inst.id] === ''}
                                        onClick={async () => {
                                          const rate = Number(feeOverrideEdits[inst.id]);
                                          const effectiveFrom = feeOverrideDates[inst.id] || paystackFeePolicy.effective_from;
                                          if (!Number.isFinite(rate) || rate < 0 || rate > 100) { showStatus('error', 'Enter an instructor Paystack fee rate between 0 and 100.'); return; }
                                          if (!(await window.LearnAfricaDialog.confirm(`Save a Paystack fee rate of ${rate}% for ${inst.name || inst.email || 'this instructor'} from ${effectiveFrom || 'the selected date'}?`))) return;
                                          setSavingFeeOverride(inst.id);
                                          try {
                                            await API('/api/admin/instructors/' + inst.id + '/paystack-fee-policy', { method: 'PUT', body: JSON.stringify({ rate_pct: Number(feeOverrideEdits[inst.id]), effective_from: feeOverrideDates[inst.id] || paystackFeePolicy.effective_from }) });
                                            setPaystackFeePolicy(p => ({ ...p, instructor_overrides: { ...(p.instructor_overrides || {}), [inst.id]: { rate_pct: Number(feeOverrideEdits[inst.id]), effective_from: feeOverrideDates[inst.id] || p.effective_from } } }));
                                            showStatus('success', 'Instructor fee override saved.');
                                          } catch (e) { showStatus('error', e.message); }
                                          setSavingFeeOverride('');
                                        }}>{savingFeeOverride === inst.id ? 'Saving…' : 'Save'}</Button>
                                      {(paystackFeePolicy.instructor_overrides || {})[inst.id] && (
                                        <Button size="sm" variant="outline" disabled={savingFeeOverride === inst.id}
                                          onClick={async () => {
                                            if (!(await window.LearnAfricaDialog.confirm(`Reset ${inst.name || inst.email || 'this instructor'} to the default Paystack fee rate?`))) return;
                                            setSavingFeeOverride(inst.id);
                                            try {
                                              await API('/api/admin/instructors/' + inst.id + '/paystack-fee-policy', { method: 'PUT', body: JSON.stringify({ reset_to_default: true }) });
                                              setPaystackFeePolicy(p => { const next = { ...(p.instructor_overrides || {}) }; delete next[inst.id]; return { ...p, instructor_overrides: next }; });
                                              setFeeOverrideEdits(prev => { const next = { ...prev }; delete next[inst.id]; return next; });
                                              setFeeOverrideDates(prev => { const next = { ...prev }; delete next[inst.id]; return next; });
                                              showStatus('success', 'Instructor now uses the platform default.');
                                            } catch (e) { showStatus('error', e.message); }
                                            setSavingFeeOverride('');
                                          }}>Reset</Button>
                                      )}
                                    </div>
                                    <p className="text-[11px] text-muted-foreground mt-1">{(paystackFeePolicy.instructor_overrides || {})[inst.id] ? 'Custom fee rate' : 'Using platform default'}</p>
                                  </>
                                ) : <span className="text-xs text-muted-foreground">Not applicable</span>}
                              </td>
                            </tr>
                          ))}
                        {filteredEarningsInstructors.length === 0 && (
                          <tr><td colSpan={9} className="p-6 text-center text-muted-foreground">No instructors match this search and filter.</td></tr>
                        )}
                        </tbody>
                      </table>
                    </div>
                    </>
                  ) : (
                    <div className="p-8 text-center text-muted-foreground text-sm">No paid course sales yet.</div>
                  )}
                </Card>
              )}
              {!earnings && <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary/50" /></div>}
            </div>
          )}

          {tab === 'Course Transfers' && <CourseTransfersPage />}

          {tab === 'Blog' && <AdminBlogTab />}

          {tab === 'Payouts' && <AdminPayoutsTab />}
          {tab === 'All Receipts' && <AdminReceiptsTab />}
          {tab === 'Statement Requests' && <AdminStatementRequestsTab />}

          {tab === 'Deleted Accounts' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-bold">{deletedView === 'reregistered' ? 'Re-registered history' : 'Deleted accounts'}</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  {deletedView === 'reregistered'
                    ? 'Previous deleted accounts that later registered again. Both account histories remain separate and linked for reference.'
                    : 'A permanent administrative history of deleted accounts. Records are retained and cannot be cleared from this section.'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant={deletedView === 'deleted' ? 'default' : 'outline'} onClick={() => { setDeletedPage(1); setDeletedView('deleted'); }}>Deleted Accounts</Button>
                <Button size="sm" variant={deletedView === 'reregistered' ? 'default' : 'outline'} onClick={() => { setDeletedPage(1); setDeletedView('reregistered'); }}>Re-registered History</Button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                <div className="relative sm:col-span-2 xl:col-span-1"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"/><Input className="pl-9" placeholder="Search name, email or account ID…" value={deletedSearch} onChange={e => { setDeletedPage(1); setDeletedSearch(e.target.value); }} /></div>
                <BrandedSelect aria-label="Filter by role" className="h-10 rounded-md border border-border bg-background px-3 text-sm" value={deletedRole} onChange={e => { setDeletedPage(1); setDeletedRole(e.target.value); }}><option value="all">All roles</option><option value="student">Students</option><option value="instructor">Instructors</option><option value="admin">Admins</option></BrandedSelect>
                <BrandedSelect aria-label="Filter by deletion reason" className="h-10 rounded-md border border-border bg-background px-3 text-sm" value={deletedReason} onChange={e => { setDeletedPage(1); setDeletedReason(e.target.value); }}><option value="all">All deletion reasons</option><option value="self_service">User requested deletion</option><option value="admin_action">Admin initiated deletion</option></BrandedSelect>
                <label className="flex flex-col gap-1 text-xs text-muted-foreground">Deleted from<Input aria-label="Deleted from date" type="date" value={deletedDateFrom} onChange={e => { setDeletedPage(1); setDeletedDateFrom(e.target.value); }} /></label>
                <label className="flex flex-col gap-1 text-xs text-muted-foreground">Deleted to<Input aria-label="Deleted to date" type="date" value={deletedDateTo} onChange={e => { setDeletedPage(1); setDeletedDateTo(e.target.value); }} /></label>
                <BrandedSelect aria-label="Sort account history" className="h-10 rounded-md border border-border bg-background px-3 text-sm" value={deletedSort} onChange={e => { setDeletedPage(1); setDeletedSort(e.target.value); }}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></BrandedSelect>
                <Button size="sm" variant="outline" onClick={() => { setDeletedSearch(''); setDeletedRole('all'); setDeletedReason('all'); setDeletedDateFrom(''); setDeletedDateTo(''); setDeletedSort('newest'); setDeletedPage(1); }}><RefreshCw className="h-4 w-4 mr-1"/>Reset filters</Button>
                <Button size="sm" variant="outline" onClick={() => load('Deleted Accounts')}><RefreshCw className="h-4 w-4 mr-1"/>Refresh</Button>
              </div>
              <p className="text-xs text-muted-foreground">{deletedPagination.count} record(s) · Page {deletedPagination.page} of {deletedPagination.total_pages}</p>
              {!deletedAccounts.length ? <div className="rounded-xl border border-border p-10 text-center text-sm text-muted-foreground">{deletedView === 'reregistered' ? 'No re-registered accounts to display.' : 'No deleted accounts to display.'}</div> : deletedAccounts.map(account => (
                <Card key={account.id} className="p-4 sm:p-5">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold">{account.name || 'Name unavailable'}</p>
                      <span className={cn('rounded-full px-2 py-1 text-xs font-semibold', deletedView === 'reregistered' ? 'bg-primary/10 text-primary' : 'bg-destructive/10 text-destructive')}>
                        {deletedView === 'reregistered' ? 'Re-registered' : 'Deleted'}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground break-all">{account.email || 'Email unavailable'}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <p>Previous account ID: <span className="font-medium text-foreground break-all">{account.id}</span></p>
                      <p>Role: <span className="font-medium text-foreground capitalize">{account.role}</span></p>
                      <p>Originally registered: <span className="font-medium text-foreground">{account.created_at ? new Date(account.created_at).toLocaleString() : 'Date unavailable'}</span></p>
                      <p>Deleted: <span className="font-medium text-foreground">{account.deleted_at ? new Date(account.deleted_at).toLocaleString() : 'Date unavailable'}</span></p>
                      <p>Deleted by: <span className="font-medium text-foreground break-all">{account.deleted_by_name || account.deleted_by || 'Not recorded'}</span></p>
                      <p>Reason: <span className="font-medium text-foreground">{account.deletion_reason === 'self_service' ? 'User requested deletion' : 'Admin initiated deletion'}</span></p>
                      {account.instructor_status && <p>Instructor status: <span className="font-medium text-foreground">{account.instructor_status}</span></p>}
                    </div>
                    {deletedView === 'reregistered' && (
                      <div className="mt-3 rounded-lg border border-primary/20 bg-primary/5 p-3 space-y-1">
                        <p className="text-xs font-semibold text-primary">New account</p>
                        <p className="text-sm font-medium">{account.new_account_name || 'Name unavailable'}</p>
                        <p className="text-xs text-muted-foreground break-all">{account.new_account_email || account.email}</p>
                        <p className="text-xs text-muted-foreground break-all">New account ID: {account.new_account_id}</p>
                        <p className="text-xs text-muted-foreground">Registered again: {account.re_registered_at ? new Date(account.re_registered_at).toLocaleString() : 'Date unavailable'}</p>
                        <p className="text-xs text-muted-foreground">New account created: {account.new_account_created_at ? new Date(account.new_account_created_at).toLocaleString() : 'Date unavailable'}</p>
                      </div>
                    )}
                    <button className="pt-1 text-xs font-semibold text-primary hover:underline" onClick={() => deletedHistory[account.id] ? setDeletedHistory(prev => ({...prev,[account.id]:null})) : loadDeletedHistory(account.id)}>{deletedHistory[account.id] ? 'Hide history' : 'View account history'}</button>
                    {deletedHistory[account.id] && <div className="rounded-lg bg-muted/40 p-3 space-y-1">{deletedHistory[account.id].map(event => <p key={event.id} className="text-xs text-muted-foreground">{String(event.event_type || '').replaceAll('_',' ')} · {event.created_at ? new Date(event.created_at).toLocaleString() : 'Date unavailable'}</p>)}</div>}
                  </div>
                </Card>
              ))}
              <div className="flex items-center justify-between gap-3 pt-2">
                <Button size="sm" variant="outline" disabled={deletedPagination.page <= 1} onClick={() => setDeletedPage(page => Math.max(1, page - 1))}>Previous</Button>
                <span className="text-xs text-muted-foreground">Showing page {deletedPagination.page} of {deletedPagination.total_pages}</span>
                <Button size="sm" variant="outline" disabled={deletedPagination.page >= deletedPagination.total_pages} onClick={() => setDeletedPage(page => Math.min(deletedPagination.total_pages, page + 1))}>Next</Button>
              </div>
            </div>
          )}

          {tab === 'Audit Log' && <AdminAuditLogTab />}

          {tab === 'Coupons' && <CouponsManager role="admin" />}

          {tab === 'Credentials' && <AdminCredentialsTab canManage={user && ['admin', 'superadmin'].includes(user.role)} />}
          {tab === 'Certificate Signature' && <AdminCertificateSignatureTab />}

          {tab === 'Forgot Password Requests' && (
            <div className="max-w-3xl"><PasswordResetRequestsCard onChanged={loadTabCounts} /></div>
          )}
          {tab === 'Settings' && <AdminSettingsTab />}

          {tab === 'Footer' && <AdminFooterTab />}

          {tab === 'Guide' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <GraduationCap className="h-5 w-5 text-primary" /> Instructor Guide Management
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Edit the steps and add tutorial video URLs that instructors see on their dashboard.
                </p>
                {/* Reseed default guide */}
                <div className="mt-3 flex items-center gap-2 flex-wrap">
                  {guideSteps.length === 0 ? (
                    <Button
                      size="sm"
                      onClick={async () => {
                        try {
                          setActionLoading('reseed');
                          const r = await API('/api/admin/instructor-guide/reseed', { method: 'POST', body: JSON.stringify({}) });
                          setGuideStatus({type:'success', msg:`Seeded ${r.step_count} default steps. Reloading...`});
                          const d = await API('/api/admin/instructor-guide');
                          setGuideSteps(d.steps || []);
                        } catch(e) { setGuideStatus({type:'error', msg:e.message}); }
                        setActionLoading('');
                      }}
                      disabled={actionLoading === 'reseed'}
                    >
                      {actionLoading === 'reseed' ? <><Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> Seeding...</> : <>+ Load Default 10-Step Guide</>}
                    </Button>
                  ) : (
                    <button
                      onClick={async () => {
                        if (!(await window.LearnAfricaDialog.confirm(`This will DELETE all ${guideSteps.length} existing steps and replace them with the default 10-step guide. Continue?`))) return;
                        try {
                          setActionLoading('reseed');
                          const r = await API('/api/admin/instructor-guide/reseed', { method: 'POST', body: JSON.stringify({force: true}) });
                          setGuideStatus({type:'success', msg:`Reseeded with ${r.step_count} default steps`});
                          const d = await API('/api/admin/instructor-guide');
                          setGuideSteps(d.steps || []);
                        } catch(e) { setGuideStatus({type:'error', msg:e.message}); }
                        setActionLoading('');
                      }}
                      disabled={actionLoading === 'reseed'}
                      className="text-xs text-destructive hover:underline"
                    >
                      {actionLoading === 'reseed' ? 'Resetting...' : 'Reset to default 10-step guide (deletes all current steps)'}
                    </button>
                  )}
                </div>
              </div>

              {guideStatus && (
                <div className={cn('flex items-center gap-3 p-3 rounded-xl border text-sm font-medium',
                  guideStatus.type === 'success' ? 'bg-success/5 text-success border-success/20' : 'bg-destructive/5 text-destructive border-destructive/20')}>
                  {guideStatus.msg}
                  <button onClick={() => setGuideStatus(null)} className="ml-auto opacity-60 hover:opacity-100">×</button>
                </div>
              )}

              {/* Existing steps */}
              <div className="space-y-4">
                {guideSteps.map((step, index) => (
                  <Card key={step.id} className="overflow-hidden">
                    {editingStep?.id === step.id ? (
                      <div className="p-5 space-y-4">
                        <div className="flex items-center justify-between">
                          <h3 className="font-bold text-sm">Editing Step {index + 1}</h3>
                          <button onClick={() => setEditingStep(null)} className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
                        </div>
                        <div className="space-y-3">
                          <div>
                            <label className="text-xs font-semibold uppercase text-muted-foreground">Title</label>
                            <input className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary"
                              value={editingStep.title}
                              onChange={e => setEditingStep(p => ({...p, title: e.target.value}))} />
                          </div>
                          <div>
                            <label className="text-xs font-semibold uppercase text-muted-foreground">Description</label>
                            <textarea className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none resize-none min-h-[80px] focus:ring-2 focus:ring-primary"
                              value={editingStep.description}
                              onChange={e => setEditingStep(p => ({...p, description: e.target.value}))} />
                          </div>
                          <div>
                            <label className="text-xs font-semibold uppercase text-muted-foreground">Video URL (YouTube or direct link)</label>
                            <input className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary"
                              value={editingStep.video_url || ''}
                              placeholder="https://youtube.com/watch?v=... or paste video URL"
                              onChange={e => setEditingStep(p => ({...p, video_url: e.target.value}))} />
                          </div>
                          {editingStep.video_url && (
                            <div className="flex items-center justify-between p-2 rounded-lg bg-success/5 border border-success/20">
                              <span className="text-xs text-success font-medium flex items-center gap-1.5">
                                <Video className="h-3.5 w-3.5" /> Video URL set
                              </span>
                              <button
                                type="button"
                                onClick={() => setEditingStep(p => ({...p, video_url: ''}))}
                                className="flex items-center gap-1 text-xs text-destructive hover:underline shrink-0"
                              >
                                <X className="h-3 w-3" /> Clear
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="flex gap-2 pt-2">
                          <Button variant="outline" onClick={() => setEditingStep(null)} className="flex-1">Cancel</Button>
                          <Button onClick={async () => {
                            setActionLoading('saveStep');
                            try {
                              await API(`/api/admin/instructor-guide/${step.id}`, {
                                method: 'PUT',
                                body: JSON.stringify(editingStep)
                              });
                              setGuideStatus({type:'success', msg:'Step saved!'});
                              setEditingStep(null);
                              const d = await API('/api/admin/instructor-guide');
                              setGuideSteps(d.steps || []);
                            } catch(e) { setGuideStatus({type:'error', msg:e.message}); }
                            setActionLoading('');
                          }} disabled={actionLoading==='saveStep'} className="flex-1">
                            {actionLoading==='saveStep' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                            Save Step
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="p-5">
                        <div className="flex items-start gap-4">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-sm font-bold">
                            {index + 1}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-sm">{step.title}</p>
                            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{step.description}</p>
                            {step.video_url && (
                              <div className="flex items-center gap-3 mt-1">
                                <span className="text-xs text-primary flex items-center gap-1">
                                  <Video className="h-3 w-3" /> Video attached
                                </span>
                                <button
                                  type="button"
                                  title="Remove video"
                                  onClick={async (e) => {
                                    e.stopPropagation();
                                    if (!(await window.LearnAfricaDialog.confirm('Remove the video from this step?'))) return;
                                    try {
                                      await API(`/api/admin/instructor-guide/${step.id}`, {
                                        method: 'PUT',
                                        body: JSON.stringify({ video_url: null }),
                                      });
                                      setGuideSteps(prev => prev.map(s => s.id === step.id ? {...s, video_url: null} : s));
                                      setGuideStatus({type:'success', msg:'Video removed.'});
                                    } catch(e) { setGuideStatus({type:'error', msg:e.message}); }
                                  }}
                                  className="text-xs text-destructive hover:underline flex items-center gap-1"
                                >
                                  <X className="h-3 w-3" /> Remove video
                                </button>
                              </div>
                            )}
                          </div>
                          <div className="flex gap-2 shrink-0">
                            <button onClick={() => setEditingStep({...step})}
                              className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-primary transition-colors">
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button onClick={async () => {
                              if (!(await window.LearnAfricaDialog.confirm('Delete this guide step?'))) return;
                              try {
                                await API(`/api/admin/instructor-guide/${step.id}`, { method: 'DELETE' });
                                setGuideSteps(prev => prev.filter(s => s.id !== step.id));
                                setGuideStatus({type:'success', msg:'Step deleted.'});
                              } catch(e) { setGuideStatus({type:'error', msg:e.message}); }
                            }} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-destructive transition-colors">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </Card>
                ))}
              </div>

              {/* Add new step */}
              <Card className="p-5 border-dashed space-y-4">
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <Plus className="h-4 w-4 text-primary" /> Add New Step
                </h3>
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-semibold uppercase text-muted-foreground">Title</label>
                    <input className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary"
                      value={guideForm.title} placeholder="e.g. Set Up Your Profile"
                      onChange={e => setGuideForm(p => ({...p, title: e.target.value}))} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold uppercase text-muted-foreground">Description</label>
                    <textarea className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none resize-none min-h-[80px] focus:ring-2 focus:ring-primary"
                      value={guideForm.description} placeholder="What should the instructor do in this step?"
                      onChange={e => setGuideForm(p => ({...p, description: e.target.value}))} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold uppercase text-muted-foreground">Video URL (optional)</label>
                    <input className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary"
                      value={guideForm.video_url} placeholder="https://youtube.com/watch?v=..."
                      onChange={e => setGuideForm(p => ({...p, video_url: e.target.value}))} />
                  </div>
                </div>
                <Button onClick={async () => {
                  if (!guideForm.title || !guideForm.description) {
                    setGuideStatus({type:'error', msg:'Title and description are required.'});
                    return;
                  }
                  setActionLoading('addStep');
                  try {
                    await API('/api/admin/instructor-guide', {
                      method: 'POST',
                      body: JSON.stringify(guideForm)
                    });
                    setGuideForm({ title: '', description: '', video_url: '' });
                    setGuideStatus({type:'success', msg:'Step added!'});
                    const d = await API('/api/admin/instructor-guide');
                    setGuideSteps(d.steps || []);
                  } catch(e) { setGuideStatus({type:'error', msg:e.message}); }
                  setActionLoading('');
                }} disabled={actionLoading==='addStep'} className="w-full">
                  {actionLoading==='addStep' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
                  Add Step
                </Button>
              </Card>
            </div>
          )}

          {tab === 'Broadcast' && (
            <div className="space-y-6">
              <Card className="p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold flex items-center gap-2"><Bell className="h-5 w-5 text-primary" />{broadcastEditingId ? 'Edit Draft' : 'Create Broadcast'}</h2>
                    <p className="text-sm text-muted-foreground mt-1">Create a draft, preview its audience, then send when ready.</p>
                  </div>
                  {broadcastEditingId && <Button type="button" variant="outline" onClick={() => { setBroadcastEditingId(null); setBroadcast({ title: '', message: '', role: '', type: 'system' }); }}>Cancel edit</Button>}
                </div>
                {broadcastStatus && (
                  <div className={cn('p-3 rounded-xl text-sm font-medium flex items-center gap-2 border',
                    broadcastStatus.type === 'success' ? 'bg-success/10 text-success border-success/20' : 'bg-destructive/10 text-destructive border-destructive/20')}>
                    {broadcastStatus.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                    {broadcastStatus.msg}
                  </div>
                )}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-sm font-medium block">Title</label>
                    <Input value={broadcast.title} maxLength={160} placeholder="Notification title"
                      onChange={e => setBroadcast(p => ({...p, title: e.target.value}))} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-sm font-medium block mb-1">Audience</label>
                      <BrandedSelect value={broadcast.role} onChange={e => setBroadcast(p => ({...p, role: e.target.value}))}
                        className="w-full h-10 rounded-lg border border-input bg-background px-3 text-sm">
                        <option value="">All active users</option>
                        <option value="student">Students only</option>
                        <option value="instructor">Instructors only</option>
                        <option value="admin">Admins only</option>
                      </BrandedSelect>
                    </div>
                    <div>
                      <label className="text-sm font-medium block mb-1">Type</label>
                      <BrandedSelect value={broadcast.type} onChange={e => setBroadcast(p => ({...p, type: e.target.value}))}
                        className="w-full h-10 rounded-lg border border-input bg-background px-3 text-sm">
                        <option value="system">System</option><option value="info">Info</option>
                        <option value="achievement">Achievement</option><option value="reminder">Reminder</option>
                      </BrandedSelect>
                    </div>
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">Message</label>
                  <textarea value={broadcast.message} maxLength={10000} placeholder="Write your announcement…"
                    onChange={e => setBroadcast(p => ({...p, message: e.target.value}))}
                    className="w-full min-h-[120px] rounded-lg border border-input bg-background px-3 py-2 text-sm resize-y focus:ring-2 focus:ring-primary outline-none" />
                  <p className="text-xs text-muted-foreground text-right mt-1">{broadcast.message.length}/10,000</p>
                </div>
                <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Live preview</p>
                  <div className="rounded-lg border border-border bg-card p-4">
                    <p className="font-semibold break-words">{broadcast.title || 'Your notification title'}</p>
                    <p className="text-sm text-muted-foreground mt-2 whitespace-pre-wrap break-words">{broadcast.message || 'Your announcement message will appear here.'}</p>
                    <p className="text-xs text-muted-foreground mt-3">Audience: {broadcast.role || 'All active users'} · Type: {broadcast.type}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => saveBroadcast('draft')} disabled={actionLoading === 'broadcast'} variant="outline">
                    {actionLoading === 'broadcast' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}Save Draft
                  </Button>
                  <Button onClick={() => saveBroadcast(broadcastEditingId ? 'draft' : 'send')} disabled={actionLoading === 'broadcast'}>
                    {actionLoading === 'broadcast' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                    {broadcastEditingId ? 'Update Draft' : 'Send Broadcast'}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">Sent broadcasts are preserved as a record and cannot be edited. Duplicate one to prepare a corrected or updated message.</p>
              </Card>

              <Card className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold">Broadcast History</h2>
                    <p className="text-sm text-muted-foreground">Review delivery results and manage previous announcements.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">{broadcastHistory.length} records</span>
                    <Button size="sm" variant="outline" onClick={() => load('Broadcast')}>Refresh</Button>
                    <Button size="sm" variant="outline" onClick={() => setShowArchivedBroadcasts(v => !v)}>{showArchivedBroadcasts ? 'View active' : 'View archived'}</Button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <Input value={broadcastSearch} placeholder="Search title or message…" onChange={e => setBroadcastSearch(e.target.value)} />
                  <BrandedSelect value={broadcastStatusFilter} onChange={e => setBroadcastStatusFilter(e.target.value)} className="h-10 rounded-lg border border-input bg-background px-3 text-sm">
                    <option value="all">All statuses</option><option value="draft">Draft</option>
                    <option value="sent">Sent</option><option value="partial">Partially sent</option><option value="failed">Failed</option><option value="legacy">Historical (legacy)</option>
                  </BrandedSelect>
                  <BrandedSelect value={broadcastAudienceFilter} onChange={e => setBroadcastAudienceFilter(e.target.value)} className="h-10 rounded-lg border border-input bg-background px-3 text-sm">
                    <option value="all">All audiences</option><option value="">All active users</option>
                    <option value="student">Students</option><option value="instructor">Instructors</option><option value="admin">Admins</option>
                  </BrandedSelect>
                </div>
                <div className="space-y-3">
                  {broadcastHistory.filter(item => {
                    const q = broadcastSearch.trim().toLowerCase();
                    return (!q || `${item.title || ''} ${item.message || ''}`.toLowerCase().includes(q))
                      && (broadcastStatusFilter === 'all' || item.status === broadcastStatusFilter)
                      && (broadcastAudienceFilter === 'all' || (item.role_target || '') === broadcastAudienceFilter);
                  }).length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No broadcasts match these filters.</div>
                  ) : broadcastHistory.filter(item => {
                    const q = broadcastSearch.trim().toLowerCase();
                    return (!q || `${item.title || ''} ${item.message || ''}`.toLowerCase().includes(q))
                      && (broadcastStatusFilter === 'all' || item.status === broadcastStatusFilter)
                      && (broadcastAudienceFilter === 'all' || (item.role_target || '') === broadcastAudienceFilter);
                  }).map(item => (
                    <div key={item.id} className="rounded-xl border border-border p-4 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-semibold break-words">{item.title}</h3>
                            <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold capitalize',
                              item.status === 'sent' ? 'bg-success/10 text-success' : item.status === 'failed' ? 'bg-destructive/10 text-destructive' : 'bg-muted text-muted-foreground')}>{item.status === 'legacy' ? 'Historical (legacy)' : item.status}</span>
                            {item.archived ? <span className="text-xs text-muted-foreground">Archived</span> : null}
                          </div>
                          <p className="text-sm text-muted-foreground mt-1 whitespace-pre-wrap break-words line-clamp-3">{item.message}</p>
                          <details className="mt-2 text-sm">
                            <summary className="cursor-pointer text-primary font-medium">View full message and details</summary>
                            <p className="mt-2 rounded-lg bg-muted/30 p-3 whitespace-pre-wrap break-words">{item.message}</p>
                          </details>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-muted-foreground">
                            <span>Audience: {item.role_target || 'All active users'}</span>
                            <span>Created: {item.created_at ? new Date(item.created_at).toLocaleString() : '—'}</span>
                            <span>By: {item.created_by_name || 'Admin'}</span>
                            {item.status !== 'legacy' && <span>Delivered: {Number(item.delivered_count || 0)}/{Number(item.recipient_count || 0)}</span>}
                            {item.status !== 'legacy' && Number(item.failed_count || 0) > 0 && <span className="text-destructive">Failed: {item.failed_count}</span>}
                            {item.status === 'legacy' && <span>Delivery details unavailable for this older record</span>}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2 border-t border-border/60 pt-3">
                        {item.status === 'draft' && <Button size="sm" variant="outline" onClick={() => editBroadcast(item)}>Edit draft</Button>}
                        {item.status === 'draft' && <Button size="sm" onClick={() => runBroadcastAction(item, 'send')}>Send</Button>}
                        {(item.status === 'partial' || item.status === 'failed') && <Button size="sm" variant="outline" onClick={() => runBroadcastAction(item, 'resend')}>Retry failed deliveries</Button>}
                        <Button size="sm" variant="outline" onClick={() => runBroadcastAction(item, 'duplicate')}>Duplicate</Button>
                        {!showArchivedBroadcasts && <Button size="sm" variant="outline" onClick={() => runBroadcastAction(item, 'archive')}>Archive</Button>}
                        {showArchivedBroadcasts && <Button size="sm" variant="outline" onClick={() => runBroadcastAction(item, 'restore')}>Restore</Button>}
                        <Button size="sm" variant="destructive" onClick={() => runBroadcastAction(item, 'delete')}>Delete permanently</Button>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )}
        </>
      )}

      {/* ── User Detail Modal ── */}
      {selectedUser && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto p-4 pt-24 bg-background/80 backdrop-blur-sm">
          <Card className="w-full max-w-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">
                {selectedUser.role === 'instructor' ? 'Instructor Details' : 'Student Details'}
              </h2>
              <button onClick={() => setSelectedUser(null)} className="p-1 rounded hover:bg-muted"><X className="h-5 w-5" /></button>
            </div>
            <div className="space-y-4">
              {/* Identity + contact */}
              <div className="flex items-center gap-4">
                <div className="h-14 w-14 rounded-xl bg-primary/10 flex items-center justify-center text-primary text-2xl font-bold overflow-hidden shrink-0">
                  {selectedUser.avatar
                    ? <img src={selectedUser.avatar} alt="" className="h-full w-full object-cover" />
                    : (selectedUser.name || 'U')[0].toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-lg truncate">{selectedUser.name}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <ROLE_BADGE role={selectedUser.role} />
                    <STATUS_BADGE isActive={selectedUser.is_active} />
                    {selectedUser.role === 'instructor' && selectedUser.instructor_status && (
                      <span className="text-3xs font-bold uppercase px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                        {selectedUser.instructor_status}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Contact block — what the admin needs to reach the user */}
              <div className="rounded-xl border border-border divide-y divide-border/60">
                <div className="flex items-center gap-3 p-3">
                  <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
                  <span className="text-xs text-muted-foreground w-20 shrink-0">Email</span>
                  <a href={`mailto:${selectedUser.email}`} className="text-sm font-medium text-primary hover:underline truncate">
                    {selectedUser.email || '—'}
                  </a>
                </div>
                <div className="flex items-center gap-3 p-3">
                  <Phone className="h-4 w-4 text-muted-foreground shrink-0" />
                  <span className="text-xs text-muted-foreground w-20 shrink-0">Call line</span>
                  {selectedUser.phone ? (
                    <a href={`tel:${selectedUser.phone}`} className="text-sm font-medium text-primary hover:underline">
                      {selectedUser.phone}
                    </a>
                  ) : <span className="text-sm text-muted-foreground">Not provided</span>}
                </div>
                {(selectedUser.location || selectedUser.website) && (
                  <div className="flex items-center gap-3 p-3">
                    {selectedUser.location
                      ? <MapPin className="h-4 w-4 text-muted-foreground shrink-0" />
                      : <Globe className="h-4 w-4 text-muted-foreground shrink-0" />}
                    <span className="text-xs text-muted-foreground w-20 shrink-0">
                      {selectedUser.location ? 'Location' : 'Website'}
                    </span>
                    <span className="text-sm truncate">{selectedUser.location || selectedUser.website}</span>
                  </div>
                )}
                <div className="flex items-center gap-3 p-3">
                  <Clock className="h-4 w-4 text-muted-foreground shrink-0" />
                  <span className="text-xs text-muted-foreground w-20 shrink-0">Joined</span>
                  <span className="text-sm">{(selectedUser.created_at || '').slice(0, 10) || '—'}</span>
                </div>
              </div>

              {selectedUser.bio && (
                <div>
                  <p className="text-sm font-semibold mb-1">Bio</p>
                  <p className="text-sm text-muted-foreground">{selectedUser.bio}</p>
                </div>
              )}

              {/* Instructor identity verification — country-aware, admin-only */}
              {selectedUser.role === 'instructor' && (
                <div className="rounded-xl border border-border bg-muted/20 p-3 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold flex items-center gap-1">
                      <ShieldCheck className="h-4 w-4 text-primary" /> Identity & Location
                    </p>
                    <button
                      type="button"
                      onClick={() => setIdentityEditOpen(v => !v)}
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      {identityEditOpen ? 'Cancel' : 'Edit (admin only)'}
                    </button>
                  </div>

                  {!identityEditOpen ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground w-24 shrink-0">Country</span>
                        <span>{countryLabelOf(selectedUser.instructor_application?.country || selectedUser.country)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground w-24 shrink-0">{idTypeLabel(selectedUser.instructor_application?.id_type || selectedUser.id_type)}</span>
                        <span className="font-mono">{selectedUser.instructor_application?.id_number || selectedUser.id_number || selectedUser.ghana_card_number || '—'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground w-24 shrink-0">City / region</span>
                        <span>{[selectedUser.instructor_application?.city || selectedUser.city,
                                 selectedUser.instructor_application?.region || selectedUser.region].filter(Boolean).join(', ') || '—'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground w-24 shrink-0">Postal code</span>
                        <span>{selectedUser.instructor_application?.postal_code || selectedUser.postal_code || '—'}</span>
                      </div>
                      <div className="flex items-center gap-2 sm:col-span-2">
                        <span className="text-xs text-muted-foreground w-24 shrink-0">Address</span>
                        <span className="truncate">{selectedUser.instructor_application?.street_address || selectedUser.street_address || '—'}</span>
                      </div>
                      {(selectedUser.instructor_application?.digital_address || selectedUser.ghana_post_gps) && (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-muted-foreground w-24 shrink-0">Digital address</span>
                          <span className="font-mono">{selectedUser.instructor_application?.digital_address || selectedUser.ghana_post_gps}</span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/10 p-2">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
                        <p className="text-2xs text-muted-foreground">
                          These fields are frozen for the instructor. Changing them here is recorded in the audit log.
                        </p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-xs text-muted-foreground">Country (ISO code)</label>
                          <Input value={identityForm?.country || ''}
                            onChange={e => setIdentityForm(f => ({ ...f, country: e.target.value.toUpperCase() }))}
                            placeholder="e.g. GH, US, GB" />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs text-muted-foreground">Identification type</label>
                          <Input value={identityForm?.id_type || ''}
                            onChange={e => setIdentityForm(f => ({ ...f, id_type: e.target.value }))}
                            placeholder="e.g. passport" />
                        </div>
                        <div className="space-y-1 sm:col-span-2">
                          <label className="text-xs text-muted-foreground">Identification number</label>
                          <Input value={identityForm?.id_number || ''}
                            onChange={e => setIdentityForm(f => ({ ...f, id_number: e.target.value }))} />
                        </div>
                      </div>
                      <Button size="sm" onClick={saveIdentityEdit} disabled={savingIdentity}>
                        {savingIdentity ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save identity'}
                      </Button>
                    </div>
                  )}

                  {selectedUser.instructor_application?.registration_paid_at && (
                    <p className="text-xs text-success">
                      Registration fee paid
                      {selectedUser.instructor_application?.registration_fee
                        ? ` (GH₵ ${Number(selectedUser.instructor_application.registration_fee).toFixed(2)})` : ''}
                    </p>
                  )}
                </div>
              )}

              {/* Stats — differ for student vs instructor */}
              {selectedUser.role === 'instructor' ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl bg-muted/30 p-3 text-center">
                    <p className="text-lg font-bold">{selectedUser.courses_taught?.length || 0}</p>
                    <p className="text-xs text-muted-foreground">Courses</p>
                  </div>
                  <div className="rounded-xl bg-muted/30 p-3 text-center">
                    <p className="text-lg font-bold">{selectedUser.total_students ?? 0}</p>
                    <p className="text-xs text-muted-foreground">Students</p>
                  </div>
                  <div className="rounded-xl bg-muted/30 p-3 text-center">
                    <p className="text-lg font-bold">{formatPrice(selectedUser.gross_revenue || 0)}</p>
                    <p className="text-xs text-muted-foreground">Gross revenue</p>
                  </div>
                  <div className="rounded-xl bg-muted/30 p-3 text-center">
                    <p className="text-lg font-bold">{formatPrice(selectedUser.paystack_fees || 0)}</p>
                    <p className="text-xs text-muted-foreground">Paystack fees</p>
                  </div>
                  <div className="rounded-xl bg-muted/30 p-3 text-center">
                    <p className="text-lg font-bold">{formatPrice(selectedUser.net_after_paystack || 0)}</p>
                    <p className="text-xs text-muted-foreground">After Paystack</p>
                  </div>
                  <div className="rounded-xl bg-muted/30 p-3 text-center">
                    <p className="text-lg font-bold text-primary">{formatPrice(selectedUser.total_earned || 0)}</p>
                    <p className="text-xs text-muted-foreground">Instructor earnings</p>
                  </div>
                  <div className="rounded-xl bg-muted/30 p-3 text-center">
                    <p className="text-lg font-bold">{formatPrice(selectedUser.platform_earnings || 0)}</p>
                    <p className="text-xs text-muted-foreground">Platform share</p>
                  </div>
                  <div className="flex items-center justify-center">
                    <button type="button" onClick={() => viewInstructorStudents(selectedUser)}
                      className="w-full rounded-lg border border-primary/30 px-3 py-2 text-xs font-semibold text-primary hover:bg-primary/5">
                      <Users className="mr-1 inline h-3.5 w-3.5" />View all students
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-3">
                  <div className="text-center p-3 bg-muted/30 rounded-xl">
                    <p className="text-xl font-bold">{selectedUser.stats?.lessons_completed || 0}</p>
                    <p className="text-xs text-muted-foreground">Lessons</p>
                  </div>
                  <div className="text-center p-3 bg-muted/30 rounded-xl">
                    <p className="text-xl font-bold">{selectedUser.stats?.courses_completed || 0}</p>
                    <p className="text-xs text-muted-foreground">Courses</p>
                  </div>
                  <div className="text-center p-3 bg-muted/30 rounded-xl">
                    <p className="text-xl font-bold">{selectedUser.badges?.length || 0}</p>
                    <p className="text-xs text-muted-foreground">Badges</p>
                  </div>
                </div>
              )}

              {selectedUser.role === 'student' && (
                <section className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold">Certificates</p>
                    <span className="text-xs text-muted-foreground">{selectedUser.certificates?.length || 0} issued</span>
                  </div>
                  {selectedUser.certificates?.length ? (
                    <div className="space-y-2">
                      {selectedUser.certificates.map(certificate => (
                        <div key={certificate.certificate_id} className="rounded-lg border border-border/60 bg-muted/20 p-3">
                          <p className="text-sm font-semibold">{certificate.course_name || 'Course certificate'}</p>
                          <p className="mt-1 break-all font-mono text-xs text-muted-foreground">{certificate.certificate_id}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                            <span className={certificate.revoked_at ? 'font-semibold text-destructive' : 'font-semibold text-success'}>
                              {certificate.revoked_at ? 'Revoked' : 'Active'}
                            </span>
                            <span className="text-muted-foreground">
                              Issued {certificate.issued_at ? String(certificate.issued_at).slice(0, 10) : 'date unavailable'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
                      No certificates have been issued to this student.
                    </p>
                  )}
                </section>
              )}

              {/* Instructor: courses taught */}
              {selectedUser.role === 'instructor' && selectedUser.courses_taught?.length > 0 && (
                <div>
                  <p className="mb-2 text-sm font-semibold">Courses Taught</p>
                  <div className="max-h-64 space-y-2 overflow-y-auto">
                    {selectedUser.courses_taught.map(c => (
                      <div key={c.id} className="rounded-lg border border-border/60 bg-muted/20 p-3">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold">{c.title}</p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {c.student_count ?? c.enrollments ?? 0} students
                              {c.price ? ` · Course price ${formatPrice(c.price)}` : ''}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              Gross {formatPrice(c.gross_revenue || 0)} · Paystack feess {formatPrice(c.paystack_fees || 0)}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              After Paystack {formatPrice(c.net_after_paystack || 0)} · Instructor {formatPrice(c.instructor_earnings || 0)} · Platform {formatPrice(c.platform_earnings || 0)}
                            </p>
                          </div>
                          <button type="button" onClick={() => viewCourseStudents(c)}
                            className="shrink-0 rounded-lg border border-primary/30 px-3 py-2 text-xs font-semibold text-primary hover:bg-primary/5">
                            <Users className="mr-1 inline h-3.5 w-3.5" />View Students
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Student: enrolled courses */}
              {selectedUser.enrollments?.length > 0 && (
                <div>
                  <p className="text-sm font-semibold mb-2">Enrolled Courses</p>
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {selectedUser.enrollments.map(e => (
                      <div key={e.course_id} className="flex items-center justify-between p-2 bg-muted/20 rounded-lg text-sm">
                        <span className="font-medium truncate">{e.course_title}</span>
                        <span className="text-muted-foreground shrink-0 ml-2">{e.progress}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Student: quiz activity */}
              {selectedUser.role !== 'instructor' && selectedUser.quiz_attempts?.length > 0 && (
                <div>
                  <p className="text-sm font-semibold mb-2">Recent Quiz Attempts</p>
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {selectedUser.quiz_attempts.slice(0, 10).map(q => (
                      <div key={q.id} className="flex items-center justify-between p-2 bg-muted/20 rounded-lg text-sm">
                        <span className="font-medium truncate">{q.quiz_title || 'Quiz'}</span>
                        <span className="text-muted-foreground shrink-0 ml-2">{q.score}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Student: payments */}
              {selectedUser.role !== 'instructor' && selectedUser.transactions?.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-semibold">Payments</p>
                    <p className="text-xs text-muted-foreground">
                      Total spent: <span className="font-bold text-primary">{formatPrice(selectedUser.total_spent || 0)}</span>
                    </p>
                  </div>
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {selectedUser.transactions.slice(0, 10).map(t => (
                      <div key={t.receipt_id || t.created_at} className="flex items-center justify-between p-2 bg-muted/20 rounded-lg text-sm">
                        <span className="truncate">{t.course_title || t.type}</span>
                        <span className="shrink-0 ml-2 flex items-center gap-2">
                          <span className="text-xs uppercase text-muted-foreground">{t.status}</span>
                          <span className="font-medium">{formatPrice(t.amount || 0)}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* ── Edit User Modal ── */}
      {editUser && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto p-4 pt-24 bg-background/80 backdrop-blur-sm">
          <Card className="w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Edit User</h2>
              <button onClick={() => setEditUser(null)} className="p-1 rounded hover:bg-muted"><X className="h-5 w-5" /></button>
            </div>
            <div className="space-y-3">
              {['name','email','bio','location','website'].map(field => (
                <div key={field}>
                  <label className="text-xs font-semibold uppercase text-muted-foreground block mb-1">{field}</label>
                  <Input value={editUser[field] || ''} onChange={e => setEditUser(p => ({...p, [field]: e.target.value}))} />
                </div>
              ))}
              <div>
                <label className="text-xs font-semibold uppercase text-muted-foreground block mb-1">Role</label>
                <BrandedSelect value={editUser.role} onChange={e => setEditUser(p => ({...p, role: e.target.value}))}
                  disabled={editUser.role === 'superadmin' || editUser.id === user?.id}
                  className="w-full h-10 rounded-lg border border-input bg-background px-3 text-sm disabled:opacity-50">
                  <option value="student">student</option>
                  <option value="instructor">instructor</option>
                  <option value="admin">admin</option>
                  <option value="superadmin">superadmin</option>
                </BrandedSelect>
              </div>
            </div>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setEditUser(null)}>Cancel</Button>
              <Button className="flex-1" disabled={actionLoading === 'editUser'} onClick={saveUserEdit}>
                {actionLoading === 'editUser' ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save Changes'}
              </Button>
            </div>
          </Card>
        </div>
      )}

      {studentsView && (
        <StudentsListModal
          endpoint={studentsView.endpoint}
          title={studentsView.title}
          subtitle={studentsView.subtitle}
          summary={studentsView.summary}
          onClose={() => setStudentsView(null)}
        />
      )}

      {emergencyTarget && (
        <EmergencyPasswordResetModal
          instructor={emergencyTarget}
          onClose={() => setEmergencyTarget(null)}
          onDone={(msg) => {
            setEmergencyTarget(null);
            showStatus('success', msg);
            load('Instructors');
          }}
        />
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// ── Admin: Receipts tab — verify-by-ID + full transaction table
// ─────────────────────────────────────────────────────────────────────────
function AdminReceiptsTab() {
  const navigate = useNavigate();
  const [lookup, setLookup]   = useState('');
  const [found,  setFound]    = useState(null);
  const [busy,   setBusy]     = useState(false);
  const [msg,    setMsg]      = useState(null);

  const [rows,    setRows]    = useState([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);
  const [receiptSearch, setReceiptSearch] = useState('');
  const [receiptStatus, setReceiptStatus] = useState('');
  const [receiptFrom, setReceiptFrom] = useState('');
  const [receiptTo, setReceiptTo] = useState('');
  const visibleReceiptRows = rows.filter(row => {
    const term = receiptSearch.trim().toLowerCase();
    const matchesText = !term || [row.receipt_id, row.provider_ref, row.user_name, row.user_email, row.course_title]
      .some(value => String(value || '').toLowerCase().includes(term));
    const day = String(row.created_at || '').slice(0, 10);
    return matchesText && (!receiptStatus || row.status === receiptStatus)
      && (!receiptFrom || day >= receiptFrom) && (!receiptTo || day <= receiptTo);
  });

  const deleteStatement = async (transaction) => {
    if (!transaction?.id || deletingId) return;
    const label = transaction.receipt_id || transaction.id;
    if (!(await window.LearnAfricaDialog.confirm(`Hide receipt ${label} from receipt views? The financial audit record will be retained.`))) return;
    setDeletingId(transaction.id);
    try {
      await API(`/api/transactions/${encodeURIComponent(transaction.id)}`, { method: 'DELETE' });
      setRows(current => current.filter(row => row.id !== transaction.id));
      if (found?.id === transaction.id) setFound(null);
      setMsg({ type: 'success', text: 'Receipt hidden from receipt views.' });
    } catch (e) {
      setMsg({ type: 'error', text: e.message || 'Could not hide this receipt.' });
    } finally { setDeletingId(null); }
  };

  useEffect(() => {
    setLoading(true);
    API('/api/transactions?').then(d => setRows(d.transactions || [])).catch(()=>{}).finally(()=>setLoading(false));
  }, []);

  const verify = async (markStatus = null) => {
    if (!lookup.trim()) return;
    setBusy(true); setMsg(null);
    try {
      const r = await API('/api/admin/transactions/verify', {
        method: 'POST',
        body: JSON.stringify({ receipt_id: lookup.trim(), ...(markStatus ? { mark_status: markStatus } : {}) })
      });
      if (!r.found) {
        setFound(null);
        setMsg({ type: 'error', text: r.message || 'No transaction found with that ID.' });
      } else {
        setFound(r.transaction);
        setMsg({ type: 'success', text: markStatus ? `Status updated to "${markStatus}".` : 'Transaction found.' });
        // Refresh table if status changed
        if (markStatus) {
          API('/api/transactions?').then(d => setRows(d.transactions || [])).catch(()=>{});
        }
      }
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold flex items-center gap-2">
          <Receipt className="h-5 w-5 text-primary" /> Receipts & Transaction Verification
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Look up any transaction by its receipt ID or reference, and update its status.
        </p>
      </div>

      {/* Verify-by-ID card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm flex items-center gap-2">
            <ScanLine className="h-4 w-4 text-primary" /> Verify by Receipt ID
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              placeholder="Paste receipt ID (e.g. LA-RCPT-XXXX-XXXX) or provider reference"
              value={lookup}
              onChange={e => setLookup(e.target.value)}
              className="flex-1 font-mono text-sm"
              onKeyDown={e => { if (e.key === 'Enter') verify(); }}
            />
            <Button onClick={() => verify()} disabled={busy || !lookup.trim()}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Verify'}
            </Button>
          </div>

          {msg && (
            <div className={cn('p-3 rounded-lg text-sm flex items-center gap-2',
              msg.type === 'success' ? 'bg-success/10 text-success border border-success/30'
                                     : 'bg-destructive/10 text-destructive border border-destructive/30')}>
              {msg.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
              {msg.text}
            </div>
          )}

          {found && (
            <div className="rounded-lg border border-border bg-muted/20 p-4 space-y-2 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border">
                <span className="font-mono text-xs">{found.receipt_id}</span>
                <span className={cn('text-3xs font-bold uppercase px-2 py-0.5 rounded',
                  found.status === 'success' ? 'bg-success/10 text-success' :
                  found.status === 'failed'  ? 'bg-destructive/10 text-destructive' :
                                                'bg-warning/10 text-warning')}>
                  {found.status}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                <div><span className="text-muted-foreground">Type:</span> <strong>{found.type}</strong></div>
                <div><span className="text-muted-foreground">Amount:</span> <strong>{found.currency === 'GHS' || !found.currency ? 'GH₵' : found.currency} {Number(found.amount || 0).toFixed(2)}</strong></div>
                <div><span className="text-muted-foreground">User:</span> {found.user_name || found.user_email || '—'}</div>
                <div><span className="text-muted-foreground">Course:</span> {found.course_title || '—'}</div>
                <div><span className="text-muted-foreground">Provider:</span> {found.provider}</div>
                <div><span className="text-muted-foreground">Ref:</span> <span className="font-mono">{found.provider_ref || '—'}</span></div>
                <div><span className="text-muted-foreground">Instructor share:</span> {Number(found.instructor_share || 0).toFixed(2)}</div>
                <div><span className="text-muted-foreground">Platform share:</span> {Number(found.platform_share || 0).toFixed(2)}</div>
                <div className="col-span-2"><span className="text-muted-foreground">Created:</span> {found.created_at}</div>
              </div>
              {/* Status update buttons */}
              <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
                <Button size="sm" variant="outline" disabled={busy || found.status === 'success'} onClick={() => verify('success')}
                  className="border-success/40 text-success hover:bg-success/10 text-xs">
                  Mark Success
                </Button>
                <Button size="sm" variant="outline" disabled={busy || found.status === 'failed'} onClick={() => verify('failed')}
                  className="border-destructive/40 text-destructive hover:bg-destructive/10 text-xs">
                  Mark Failed
                </Button>
                <Button size="sm" variant="outline" disabled={busy || found.status === 'pending'} onClick={() => verify('pending')}
                  className="text-xs">
                  Mark Pending
                </Button>
                <Button size="sm" variant="outline" disabled={busy || found.status === 'refunded'} onClick={() => verify('refunded')}
                  className="text-xs">
                  Mark Refunded
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* All transactions table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">All Receipts ({visibleReceiptRows.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mb-3 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2">
            <Input aria-label="Search receipts" placeholder="Search receipt, reference, student or course" value={receiptSearch} onChange={e=>setReceiptSearch(e.target.value)} />
            <BrandedSelect aria-label="Filter receipt status" className="h-10 rounded-md border border-border bg-background px-3 text-sm" value={receiptStatus} onChange={e=>setReceiptStatus(e.target.value)}><option value="">All statuses</option><option value="success">Successful</option><option value="pending">Pending</option><option value="failed">Failed</option><option value="refunded">Refunded</option></BrandedSelect>
            <Input aria-label="Receipts from date" type="date" value={receiptFrom} onChange={e=>setReceiptFrom(e.target.value)} />
            <Input aria-label="Receipts to date" type="date" value={receiptTo} onChange={e=>setReceiptTo(e.target.value)} min={receiptFrom || undefined} />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-3xs uppercase font-bold text-muted-foreground border-b border-border">
                <tr>
                  <th className="px-2 py-2 text-left">Receipt</th>
                  <th className="px-2 py-2 text-left">Date</th>
                  <th className="px-2 py-2 text-left">Type</th>
                  <th className="px-2 py-2 text-left">User</th>
                  <th className="px-2 py-2 text-left">Course</th>
                  <th className="px-2 py-2 text-right">Amount</th>
                  <th className="px-2 py-2 text-left">Status</th>
                  <th className="px-2 py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={8} className="text-center py-6 text-muted-foreground">Loading…</td></tr>
                ) : visibleReceiptRows.length === 0 ? (
                  <tr><td colSpan={8} className="text-center py-6 text-muted-foreground">No transactions yet.</td></tr>
                ) : visibleReceiptRows.map(t => (
                  <tr
                    key={t.id}
                    tabIndex={0}
                    aria-label={`Open receipt for ${t.receipt_id || t.id}`}
                    onClick={() => navigate(`/receipts/${encodeURIComponent(t.id)}`)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        navigate(`/receipts/${encodeURIComponent(t.id)}`);
                      }
                    }}
                    className="border-b border-border/50 hover:bg-muted/20 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                  >
                    <td className="px-2 py-2 font-mono text-2xs">{t.receipt_id}</td>
                    <td className="px-2 py-2 text-xs text-muted-foreground whitespace-nowrap">
                      {new Date(t.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-2 py-2 text-3xs uppercase font-bold">{t.type}</td>
                    <td className="px-2 py-2 text-xs">{t.user_name || t.user_email || '—'}</td>
                    <td className="px-2 py-2 text-xs">{t.course_title || '—'}</td>
                    <td className="px-2 py-2 text-right font-bold tabular-nums">{Number(t.amount || 0).toFixed(2)}</td>
                    <td className="px-2 py-2">
                      <span className={cn('text-3xs font-bold uppercase px-2 py-0.5 rounded',
                        t.status === 'success' ? 'bg-success/10 text-success' :
                        t.status === 'failed'  ? 'bg-destructive/10 text-destructive' :
                                                  'bg-warning/10 text-warning')}>
                        {t.status}
                      </span>
                    </td>
                    <td className="px-2 py-2 text-right whitespace-nowrap">
                      <Button type="button" size="sm" variant="ghost"
                        onClick={(event) => {
                          event.stopPropagation();
                          navigate(`/receipts/${encodeURIComponent(t.id)}`);
                        }}
                        aria-label={`View receipt ${t.receipt_id || t.id}`}>
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button type="button" size="sm" variant="ghost"
                        disabled={deletingId === t.id}
                        onClick={(event) => {
                          event.stopPropagation();
                          deleteStatement(t);
                        }}
                        aria-label={`Hide receipt ${t.receipt_id || t.id}`}>
                        {deletingId === t.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

        </CardContent>
      </Card>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// ── Admin: Footer tab — contact details, socials, platform/support links
// ─────────────────────────────────────────────────────────────────────────
function AdminFooterTab() {
  const [cfg, setCfg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    API('/api/admin/footer')
      .then((d) => setCfg({ ...mergeFooterConfig(d), _support_links_customized: !!d._support_links_customized }))
      .catch((e) => setMsg({ type: 'error', text: e.message }))
      .finally(() => setLoading(false));
  }, []);

  const patch = (fields) => setCfg((c) => ({ ...c, ...fields }));
  const patchSocial = (name, fields) =>
    setCfg((c) => ({ ...c, socials: { ...c.socials, [name]: { ...c.socials[name], ...fields } } }));

  const setLink = (key, i, fields) =>
    setCfg((c) => {
      const list = [...(c[key] || [])];
      list[i] = { ...list[i], ...fields };
      return { ...c, [key]: list, ...(key === 'support_links' ? { _support_links_customized: true } : {}) };
    });
  const addLink = (key, row) =>
    setCfg((c) => ({ ...c, [key]: [...(c[key] || []), row], ...(key === 'support_links' ? { _support_links_customized: true } : {}) }));
  const removeLink = (key, i) =>
    setCfg((c) => ({ ...c, [key]: (c[key] || []).filter((_, idx) => idx !== i), ...(key === 'support_links' ? { _support_links_customized: true } : {}) }));
  const moveLink = (key, i, dir) =>
    setCfg((c) => {
      const list = [...(c[key] || [])];
      const j = i + dir;
      if (j < 0 || j >= list.length) return c;
      [list[i], list[j]] = [list[j], list[i]];
      return { ...c, [key]: list };
    });

  const save = async () => {
    setSaving(true); setMsg(null);
    try {
      // When the Support rows are only the auto-derived email/phone, tell the
      // backend to regenerate them from the contact details instead of saving
      // the (possibly stale) values shown in the form.
      const payload = { ...cfg, _keep_support_links: !cfg._support_links_customized };
      await API('/api/admin/footer', { method: 'PUT', body: JSON.stringify(payload) });
      setMsg({ type: 'success', text: 'Footer saved. It updates on the public site within a page reload.' });
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
    } finally { setSaving(false); }
  };

  if (loading) {
    return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary/50" /></div>;
  }
  if (!cfg) {
    return <p className="text-sm text-destructive">{msg?.text || 'Could not load footer settings.'}</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold flex items-center gap-2">
          <Settings className="h-5 w-5 text-primary" /> Footer &amp; Contact
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Edit the public footer: contact details, social icons, and the Platform/Support link lists.
        </p>
      </div>

      {msg && (
        <div className={cn('flex items-center gap-3 p-3 rounded-xl border text-sm font-medium',
          msg.type === 'success' ? 'bg-success/5 text-success border-success/20'
                                 : 'bg-destructive/5 text-destructive border-destructive/20')}>
          {msg.text}
          <button onClick={() => setMsg(null)} className="ml-auto opacity-60 hover:opacity-100">×</button>
        </div>
      )}

      {/* Contact details */}
      <Card>
        <CardHeader><CardTitle className="text-sm">Contact details</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-muted-foreground">Support email</label>
              <Input value={cfg.email} onChange={(e) => patch({ email: e.target.value })}
                placeholder="support@example.com" className="mt-1" />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground">Phone / WhatsApp</label>
              <Input value={cfg.phone} onChange={(e) => patch({ phone: e.target.value })}
                placeholder="+233 ..." className="mt-1" />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground">Location</label>
              <Input value={cfg.location} onChange={(e) => patch({ location: e.target.value })}
                placeholder="City, Country" className="mt-1" />
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-muted-foreground">Tagline / blurb</label>
            <textarea value={cfg.tagline} onChange={(e) => patch({ tagline: e.target.value })}
              rows={3} maxLength={500}
              className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
          </div>
        </CardContent>
      </Card>

      {/* Socials */}
      <Card>
        <CardHeader><CardTitle className="text-sm">Social icons</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Enable a social, give its destination URL, and optionally an icon image URL
            (leave icon blank to use the built-in brand icon).
          </p>
          {SOCIAL_NAMES.map((name) => {
            const s = cfg.socials[name] || {};
            return (
              <div key={name} className="grid items-center gap-3 sm:grid-cols-[110px_1fr_1fr_auto] border border-border rounded-xl p-3">
                <label className="flex items-center gap-2 text-sm font-semibold capitalize">
                  <input type="checkbox" checked={!!s.enabled}
                    onChange={(e) => patchSocial(name, { enabled: e.target.checked })} />
                  {name}
                </label>
                <Input value={s.url || ''} placeholder="https://…"
                  onChange={(e) => patchSocial(name, { url: e.target.value })} />
                <Input value={s.icon_url || ''} placeholder="Icon image URL (optional)"
                  onChange={(e) => patchSocial(name, { icon_url: e.target.value })} />
                {s.icon_url
                  ? <img src={s.icon_url} alt="" className="h-7 w-7 object-contain rounded border border-border" />
                  : <span className="h-7 w-7" />}
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Link lists */}
      {[
        { key: 'platform_links', title: 'Platform links', withAudience: true },
        { key: 'support_links',  title: 'Support links',  withAudience: false },
      ].map(({ key, title, withAudience }) => (
        <Card key={key}>
          <CardHeader><CardTitle className="text-sm">{title}</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {key === 'support_links' && !cfg._support_links_customized && (
              <p className="text-xs text-muted-foreground">
                These stay in sync with the contact email and phone above. Edit a row to
                give it its own address.
              </p>
            )}
            {(cfg[key] || []).map((link, i) => (
              <div key={i} className={cn('grid items-center gap-2 border border-border rounded-xl p-3',
                withAudience ? 'sm:grid-cols-[1fr_1fr_150px_auto_auto]' : 'sm:grid-cols-[1fr_1fr_auto_auto]')}>
                <Input value={link.label || ''} placeholder="Label"
                  onChange={(e) => setLink(key, i, { label: e.target.value })} />
                <Input value={link.url || ''} placeholder="/path or https://…"
                  onChange={(e) => setLink(key, i, { url: e.target.value })} />
                {withAudience && (
                  <BrandedSelect value={link.audience || 'all'}
                    onChange={(e) => setLink(key, i, { audience: e.target.value })}
                    className="h-10 rounded-lg border border-input bg-background px-2 text-sm">
                    {AUDIENCES.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
                  </BrandedSelect>
                )}
                <label className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <input type="checkbox" checked={link.enabled !== false}
                    onChange={(e) => setLink(key, i, { enabled: e.target.checked })} /> On
                </label>
                <div className="flex items-center gap-1">
                  <button onClick={() => moveLink(key, i, -1)} disabled={i === 0}
                    className="p-1.5 rounded hover:bg-muted disabled:opacity-30" title="Move up">
                    <ChevronUp className="h-4 w-4" />
                  </button>
                  <button onClick={() => moveLink(key, i, 1)} disabled={i === (cfg[key] || []).length - 1}
                    className="p-1.5 rounded hover:bg-muted disabled:opacity-30" title="Move down">
                    <ChevronDown className="h-4 w-4" />
                  </button>
                  <button onClick={() => removeLink(key, i)}
                    className="p-1.5 rounded text-destructive hover:bg-destructive/10" title="Remove">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
            <Button size="sm" variant="outline"
              onClick={() => addLink(key, withAudience
                ? { label: '', url: '', enabled: true, audience: 'all' }
                : { label: '', url: '', enabled: true })}>
              <Plus className="h-4 w-4 mr-1" /> Add link
            </Button>
          </CardContent>
        </Card>
      ))}

      <div className="flex justify-end">
        <Button onClick={save} disabled={saving}>
          {saving ? <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Saving…</> : <><Save className="h-4 w-4 mr-2" /> Save footer</>}
        </Button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// ── Admin: Certificate Settings — the authorised signatory on certificates
// ─────────────────────────────────────────────────────────────────────────
// Three independent values are configured here and stored in platform_settings:
//   * the printed display name (beneath the signature),
//   * the handwritten-style signature text,
//   * an optional uploaded signature image that can replace the text.
// A mode chooses text vs image. The certificate preview below uses the SAME
// CertificateDocument component the student certificate, the PDF and the
// printed copy use, so what the admin previews is exactly what students get.
function AdminCertificateSignatureTab() {
  const [name, setName]       = useState('');
  const [role, setRole]       = useState('Authorized Signatory');
  const [text, setText]       = useState('');
  const [mode, setMode]       = useState('text');
  const [image, setImage]     = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving]   = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg]         = useState(null);

  useEffect(() => {
    API('/api/admin/certificate-signature')
      .then(d => {
        setName(d.name || '');
        setRole(d.role || 'Authorized Signatory');
        setText(d.text || '');
        setMode(d.mode === 'image' ? 'image' : 'text');
        setImage(d.image || '');
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const onPickImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 300 * 1024) {
      setMsg({ type: 'error', text: 'Signature image must be under 300KB.' });
      return;
    }
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) {
      setMsg({ type: 'error', text: 'Signature image must be a PNG, JPEG or WebP.' });
      return;
    }
    setUploading(true); setMsg(null);
    try {
      // Upload through the server so the image gets a durable storage URL.
      const token = sessionStorage.getItem('auth_token');
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(`${API_BASE}/api/admin/certificate-signature/image`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: fd,
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'Could not upload the image.');
      setImage(d.url);
      setMode('image');
      if (d.warning) setMsg({ type: 'info', text: d.warning });
    } catch (err) {
      setMsg({ type: 'error', text: err.message || 'Could not upload the image.' });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const removeImage = () => {
    setImage('');
    if (mode === 'image') setMode('text');
  };

  const save = async () => {
    if (name.trim().length < 2) {
      setMsg({ type: 'error', text: 'Please enter the signatory name (at least 2 characters).' });
      return;
    }
    if (mode === 'image' && !image) {
      setMsg({ type: 'error', text: 'Choose a signature image, or switch back to Text signature.' });
      return;
    }
    setSaving(true); setMsg(null);
    try {
      const d = await API('/api/admin/certificate-signature', {
        method: 'PUT',
        body: JSON.stringify({ name: name.trim(), role: role.trim(), text: text.trim(), mode, image }),
      });
      setName(d.name); setRole(d.role); setText(d.text || '');
      setMode(d.mode === 'image' ? 'image' : 'text'); setImage(d.image || '');
      setMsg({ type: 'success', text: 'Certificate settings saved. Every certificate now uses them.' });
    } catch (e) {
      setMsg({ type: 'error', text: e.message || 'Could not save the certificate settings.' });
    } finally { setSaving(false); }
  };

  const previewData = {
    courseName: 'Python for Data Science',
    certificateName: 'Ama Mensah',
    completionDate: '5 October 2026',
    certificateId: 'LA-CERT-PREVIEW',
    signatory: { name: name || '', role: role || 'Authorized Signatory', text: text || name || '',
                 mode, image, configured: !!name },
  };

  return (
    <div className="max-w-5xl space-y-6">
      <Card className="p-5">
        <div className="flex items-center gap-2 mb-1">
          <PenTool className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-bold">Certificate Settings</h2>
        </div>
        <p className="text-sm text-muted-foreground mb-5">
          The authorised signatory shown on every certificate. The display name and the
          signature are independent — you can sign with initials while printing the full
          name. The course instructor's name is never used here.
        </p>

        {loading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label className="text-xs font-bold uppercase">Signatory display name</Label>
                <Input value={name} onChange={e => setName(e.target.value)}
                  placeholder="e.g. Dr. Kwame Mensah" className="mt-1" maxLength={80} />
                <p className="text-xs text-muted-foreground mt-1">Printed beneath the signature.</p>
              </div>
              <div>
                <Label className="text-xs font-bold uppercase">Role / designation</Label>
                <Input value={role} onChange={e => setRole(e.target.value)}
                  placeholder="Authorized Signatory" className="mt-1" maxLength={80} />
                <p className="text-xs text-muted-foreground mt-1">Shown under the name.</p>
              </div>
            </div>

            <div>
              <Label className="text-xs font-bold uppercase">Signature text</Label>
              <Input value={text} onChange={e => setText(e.target.value)}
                placeholder={name || 'e.g. K. Mensah'} className="mt-1" maxLength={80} />
              <p className="text-xs text-muted-foreground mt-1">
                Rendered in a handwritten style. Leave blank to use the display name.
              </p>
            </div>

            <div>
              <Label className="text-xs font-bold uppercase">Signature type</Label>
              <div className="mt-2 flex flex-wrap gap-3">
                <button type="button" onClick={() => setMode('text')}
                  className={cn('rounded-xl border px-4 py-2 text-sm font-semibold transition-colors',
                    mode === 'text' ? 'border-primary bg-primary/10 text-primary' : 'border-input text-muted-foreground hover:bg-muted')}>
                  Text signature
                </button>
                <button type="button" onClick={() => setMode('image')}
                  className={cn('rounded-xl border px-4 py-2 text-sm font-semibold transition-colors',
                    mode === 'image' ? 'border-primary bg-primary/10 text-primary' : 'border-input text-muted-foreground hover:bg-muted')}>
                  Uploaded image
                </button>
              </div>
            </div>

            <div>
              <Label className="text-xs font-bold uppercase">Signature image (optional)</Label>
              <div className="mt-1 flex items-center gap-3 flex-wrap">
                <input type="file" accept="image/png,image/jpeg,image/webp"
                  onChange={onPickImage} disabled={uploading}
                  className="text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:py-2 file:text-xs file:font-semibold" />
                {uploading && <span className="text-xs text-muted-foreground flex items-center gap-1"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Uploading…</span>}
                {image && !uploading && (
                  <button type="button" onClick={removeImage}
                    className="text-xs text-destructive hover:underline">Remove image</button>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                PNG, JPEG or WebP under 300KB. Transparent PNG looks best. Used only when
                "Uploaded image" is selected.
              </p>
            </div>

            {msg && (
              <p className={cn('text-sm', msg.type === 'success' ? 'text-success'
                : msg.type === 'info' ? 'text-muted-foreground' : 'text-destructive')}>{msg.text}</p>
            )}

            <Button onClick={save} disabled={saving || uploading}>
              {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
              Save certificate settings
            </Button>
          </div>
        )}
      </Card>

      <Card className="p-5">
        <p className="text-3xs font-bold uppercase tracking-widest text-muted-foreground mb-3">
          Live preview — exactly what students see
        </p>
        <div className="rounded-xl overflow-hidden border">
          <ScaleToFit designWidth={CERT_DESIGN_WIDTH} designHeight={CERT_DESIGN_HEIGHT}>
            <CertificateDocument data={previewData} displayName="Ama Mensah" id="admin-cert-preview" />
          </ScaleToFit>
        </div>
      </Card>
    </div>
  );
}

function AdminUpdateNoticePreviewCard() {
  const [showPreview, setShowPreview] = useState(false);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm flex items-center gap-2">
          <RefreshCw className="h-4 w-4 text-primary" /> App update notification
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Preview the notification existing users see when a newer LearnAfrica version is deployed.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">The notification is detected automatically. There is no manual publishing switch.</p>
          <Button type="button" variant="outline" onClick={() => setShowPreview(value => !value)} className="gap-2">
            <Eye className="h-4 w-4" /> {showPreview ? 'Hide preview' : 'Preview notification'}
          </Button>
        </div>
        {showPreview && (
          <div className="rounded-xl border border-border bg-muted/30 p-3 sm:p-5">
            <p className="mb-3 text-center text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Student-facing preview</p>
            <UpdateNoticePreview />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// ── Admin: Settings tab — revenue split between instructor and platform
// ─────────────────────────────────────────────────────────────────────────
function AdminSettingsTab() {
  const [instructorPct, setInstructorPct] = useState(80);
  const [adminPct, setAdminPct]           = useState(20);
  const [splitConfigured, setSplitConfigured] = useState(null);
  const [requirePayoutCourses, setRequirePayoutCourses] = useState(true);
  const [requirePayoutApproval, setRequirePayoutApproval] = useState(false);
  const [homepageStats, setHomepageStats] = useState(true);
  const [statCourses, setStatCourses] = useState(50);
  const [statStudents, setStatStudents] = useState(2500);
  const [statInstructors, setStatInstructors] = useState(40);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving]   = useState(false);
  const [savingPayout, setSavingPayout] = useState(false);
  const [msg, setMsg]         = useState(null);
  const [payoutMsg, setPayoutMsg] = useState(null);
  const [providerStatus, setProviderStatus] = useState(null);
  // Instructor registration (free vs paid)
  const [regMode, setRegMode] = useState('free');
  const [regFee, setRegFee]   = useState(0);
  const [regMsg, setRegMsg]   = useState(null);
  const [savingReg, setSavingReg] = useState(false);
  const [christmasEnabled, setChristmasEnabled] = useState(false);
  const [christmasExpiry, setChristmasExpiry] = useState(null);
  const [christmasLoaded, setChristmasLoaded] = useState(false);
  const [christmasLoadError, setChristmasLoadError] = useState(null);
  const [savingChristmas, setSavingChristmas] = useState(false);
  const [christmasMsg, setChristmasMsg] = useState(null);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      API('/api/admin/platform-settings').then(d => {
        setInstructorPct(Number(d.instructor_share || 0));
        setAdminPct(Number(d.admin_share || 0));
        setSplitConfigured(d.split_configured === true);
        setRequirePayoutCourses(d.require_payout_before_courses !== false);
        setRequirePayoutApproval(!!d.require_payout_before_approval);
        setHomepageStats(d.homepage_stats_enabled !== false);
        const v = d.homepage_stats_values || {};
        setStatCourses(Number(v.courses ?? 50));
        setStatStudents(Number(v.students ?? 2500));
        setStatInstructors(Number(v.instructors ?? 40));
      }).catch(() => {}),
      API('/api/admin/payments/provider-status').then(setProviderStatus).catch(() => {}),
      API('/api/admin/instructor-registration').then(d => {
        setRegMode(d.mode === 'paid' ? 'paid' : 'free');
        setRegFee(Number(d.fee || 0));
      }).catch(() => {}),
      API('/api/admin/christmas-mode').then(d => {
        setChristmasEnabled(d.enabled === true);
        setChristmasExpiry(d.expires_at || null);
        setChristmasLoaded(true);
        setChristmasLoadError(null);
      }).catch(() => {
        setChristmasLoadError('Could not load the current global Christmas setting. Refresh the page before changing it.');
      }),
    ]).finally(() => setLoading(false));
  }, []);

  const saveInstructorRegistration = async () => {
    const fee = regMode === 'paid' ? Number(regFee) || 0 : 0;
    const description = regMode === 'paid'
      ? `Charge GH₵ ${fee.toFixed(2)} for new instructor registrations`
      : 'Make instructor registration free';
    if (!(await window.LearnAfricaDialog.confirm(`${description}? This affects new registrations.`))) return;
    setSavingReg(true); setRegMsg(null);
    try {
      const d = await API('/api/admin/instructor-registration', {
        method: 'PUT',
        body: JSON.stringify({ mode: regMode, fee: regMode === 'paid' ? Number(regFee) || 0 : 0 }),
      });
      setRegMode(d.mode === 'paid' ? 'paid' : 'free');
      setRegFee(Number(d.fee || 0));
      setRegMsg({ type: 'success', text: d.is_free
        ? 'Instructor registration is now free.'
        : `Instructor registration is now paid — GH₵ ${Number(d.fee).toFixed(2)}.` });
    } catch (e) {
      setRegMsg({ type: 'error', text: e.message });
    } finally { setSavingReg(false); }
  };


  const savePayoutSettings = async () => {
    if (!(await window.LearnAfricaDialog.confirm(
      `Save these platform payout and display settings?\n\nInstructor share: ${instructorPct}%\nLearnAfrica share: ${adminPct}%\nRequire payout before courses: ${requirePayoutCourses ? 'Yes' : 'No'}\nRequire payout before instructor approval: ${requirePayoutApproval ? 'Yes' : 'No'}`
    ))) return;
    setSavingPayout(true); setPayoutMsg(null);
    try {
      await API('/api/admin/platform-settings', {
        method: 'PUT',
        body: JSON.stringify({
          instructor_share: instructorPct, admin_share: adminPct,
          require_payout_before_courses: requirePayoutCourses,
          require_payout_before_approval: requirePayoutApproval,
          homepage_stats_enabled: homepageStats,
          homepage_stats_values: {
            courses: Number(statCourses) || 0,
            students: Number(statStudents) || 0,
            instructors: Number(statInstructors) || 0,
          },
        })
      });
      setSplitConfigured(true);
      setPayoutMsg({ type: 'success', text: 'Payout rules saved.' });
    } catch (e) {
      setPayoutMsg({ type: 'error', text: e.message });
    } finally { setSavingPayout(false); }
  };

  const saveChristmasMode = async () => {
    setSavingChristmas(true);
    setChristmasMsg(null);
    try {
      const result = await API('/api/admin/christmas-mode', {
        method: 'PUT',
        body: JSON.stringify({ enabled: christmasEnabled }),
      });
      setChristmasEnabled(result.enabled === true);
      setChristmasExpiry(result.expires_at || null);
      setChristmasMsg({
        type: 'success',
        text: result.enabled
          ? 'Christmas mode is enabled across LearnAfrica and will switch off automatically after the Christmas period.'
          : 'Christmas mode is now off across LearnAfrica.',
      });
      window.dispatchEvent(new Event('learnafrica:christmas-mode-changed'));
    } catch (e) {
      setChristmasMsg({ type: 'error', text: e.message || 'Could not save Christmas mode.' });
    } finally {
      setSavingChristmas(false);
    }
  };

  // Keep the two in sync (sliders should always sum to 100)
  const setInstr = (n) => {
    const clamped = Math.max(0, Math.min(100, Number(n) || 0));
    setInstructorPct(clamped);
    setAdminPct(100 - clamped);
  };

  const save = async () => {
    setSaving(true); setMsg(null);
    try {
      await API('/api/admin/platform-settings', {
        method: 'PUT',
        body: JSON.stringify({ instructor_share: instructorPct, admin_share: adminPct })
      });
      setSplitConfigured(true);
      setMsg({ type: 'success', text: 'Revenue split saved for future transactions. Historical allocations remain unchanged.' });
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
    } finally { setSaving(false); }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold flex items-center gap-2">
          <Settings className="h-5 w-5 text-primary" /> Platform Settings
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Set the default split for instructors without an individual override. Individual instructor settings take priority for their future course and paid quiz-attempt transactions.
        </p>
      </div>

      <AdminUpdateNoticePreviewCard />

      <Card>
        <CardHeader>
          <CardTitle className="text-sm flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" /> Christmas appearance
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-sm font-semibold">Global Christmas mode</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Off by default. When enabled, a subtle seasonal design appears for students, instructors and administrators on every device. Each person's light or dark preference is preserved.
              </p>
              {christmasExpiry && christmasEnabled && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Automatic end: {new Date(christmasExpiry).toLocaleString()}
                </p>
              )}
            </div>
            <label className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm font-semibold">
              <input
                type="checkbox"
                className="h-4 w-4 accent-primary"
                checked={christmasEnabled}
                onChange={e => setChristmasEnabled(e.target.checked)}
                disabled={savingChristmas || loading || !christmasLoaded}
                aria-label="Enable global Christmas mode"
              />
              {christmasEnabled ? 'Enabled' : 'Off'}
            </label>
          </div>
          {christmasLoadError && (
            <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
              {christmasLoadError}
            </div>
          )}
          {christmasMsg && (
            <div role="status" className={cn(
              'rounded-lg border px-3 py-2 text-xs',
              christmasMsg.type === 'success'
                ? 'border-success/30 bg-success/5 text-success'
                : 'border-destructive/30 bg-destructive/5 text-destructive'
            )}>
              {christmasMsg.text}
            </div>
          )}
          <Button onClick={saveChristmasMode} disabled={savingChristmas || loading || !christmasLoaded} className="w-full sm:w-auto">
            {savingChristmas ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {savingChristmas ? 'Saving…' : 'Save Christmas setting'}
          </Button>
        </CardContent>
      </Card>

      {/* Payment Provider status card */}
      {providerStatus && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-primary" /> Payment Provider
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold flex items-center gap-2">
                  {providerStatus.is_live ? (
                    <>
                      <span className="inline-block h-2 w-2 rounded-full bg-success animate-pulse" />
                      Live — Paystack
                    </>
                  ) : (
                    <>
                      <span className="inline-block h-2 w-2 rounded-full bg-warning" />
                      Demo Mode — Mock Provider
                    </>
                  )}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {providerStatus.is_live
                    ? 'Real payments are being processed through Paystack.'
                    : 'Payments are simulated. No real money is charged. Split rules and receipts still work correctly.'}
                </p>
              </div>
              <div className={cn(
                'text-3xs font-bold uppercase tracking-wider px-2.5 py-1 rounded',
                providerStatus.is_live
                  ? 'bg-success/10 text-success border border-success/30'
                  : 'bg-warning/10 text-warning border border-warning/30'
              )}>
                {providerStatus.provider}
              </div>
            </div>

            {!providerStatus.is_live && (
              <div className="p-3 rounded-lg bg-muted/30 border border-border text-xs space-y-2">
                <p className="font-bold text-foreground">To switch to real Paystack payments:</p>
                <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
                  <li>Sign up at <span className="text-primary">paystack.com</span> and complete KYC.</li>
                  <li>Get your secret key from Dashboard → Settings → API Keys.</li>
                  <li>Set env var: <code className="px-1 py-0.5 bg-background rounded text-2xs">PAYSTACK_SECRET_KEY=sk_live_…</code></li>
                  <li>Set env var: <code className="px-1 py-0.5 bg-background rounded text-2xs">PAYSTACK_CALLBACK_URL=https://your-site.com/payment/return</code></li>
                  <li>In Paystack Dashboard → Settings → Webhooks, add your backend webhook URL:
                    <code className="block mt-1 px-2 py-1 bg-background rounded text-2xs break-all">{(API_BASE || window.location.origin)}{providerStatus.webhook_url}</code>
                  </li>
                  <li>Enable Transfers in Paystack Dashboard → Settings.</li>
                </ol>
                <p className="text-2xs text-muted-foreground pt-1">
                  Once these are set, everything switches to live automatically — no code changes needed.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-sm flex items-center gap-2">
            <DollarSign className="h-4 w-4 text-primary" /> Revenue Split
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {loading ? (
            <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-primary/50" /></div>
          ) : (
            <>
              {splitConfigured === false && (
                <div role="status" className="rounded-lg border border-warning/30 bg-warning/5 px-3 py-2 text-xs text-muted-foreground">
                  The platform-wide revenue split has not been explicitly saved. The percentages below are the system fallback, not a confirmed admin choice. Saving a split applies it to future transactions only; historical payment allocations and payout balances are preserved.
                </div>
              )}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">Instructor receives</span>
                  <div className="flex items-center gap-2">
                    <Input type="number" min="0" max="100" step="1"
                      value={instructorPct}
                      onChange={e => setInstr(e.target.value)}
                      className="w-20 h-9 text-right tabular-nums" />
                    <span className="text-sm font-bold">%</span>
                  </div>
                </div>
                <input type="range" min="0" max="100" step="1"
                  value={instructorPct}
                  onChange={e => setInstr(e.target.value)}
                  className="w-full accent-primary" />
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div className="p-3 rounded-lg bg-success/10 border border-success/30 text-center">
                    <p className="text-3xs uppercase font-bold text-muted-foreground">Instructor</p>
                    <p className="text-2xl font-bold tabular-nums text-success">{instructorPct}%</p>
                  </div>
                  <div className="p-3 rounded-lg bg-primary/10 border border-primary/30 text-center">
                    <p className="text-3xs uppercase font-bold text-muted-foreground">Platform</p>
                    <p className="text-2xl font-bold tabular-nums text-primary">{adminPct}%</p>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Example: on a {''}<strong>GH₵ 100</strong>{''} course purchase, instructor gets {''}
                  <strong>GH₵ {(instructorPct).toFixed(2)}</strong>{''} and platform keeps {''}
                  <strong>GH₵ {(adminPct).toFixed(2)}</strong>.
                </p>
              </div>

              {msg && (
                <div className={cn('p-3 rounded-lg text-sm flex items-center gap-2',
                  msg.type === 'success' ? 'bg-success/10 text-success border border-success/30'
                                         : 'bg-destructive/10 text-destructive border border-destructive/30')}>
                  {msg.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
                  {msg.text}
                </div>
              )}

              <Button onClick={save} disabled={saving} className="w-full">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save Revenue Split'}
              </Button>
            </>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-sm flex items-center gap-2">
            <Wallet className="h-4 w-4 text-primary" /> Instructor payout requirements
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="flex items-start gap-3 cursor-pointer">
            <input type="checkbox" className="mt-1 h-4 w-4 accent-primary"
              checked={requirePayoutCourses}
              onChange={e => setRequirePayoutCourses(e.target.checked)} />
            <span>
              <span className="text-sm font-semibold block">Require a payout method before an instructor can create courses</span>
              <span className="text-xs text-muted-foreground">
                Instructors who have not added a mobile money number or bank account cannot create
                any course (free or paid) and see a “Set up your payout method” screen.
              </span>
            </span>
          </label>
          <label className="flex items-start gap-3 cursor-pointer">
            <input type="checkbox" className="mt-1 h-4 w-4 accent-primary"
              checked={requirePayoutApproval}
              onChange={e => setRequirePayoutApproval(e.target.checked)} />
            <span>
              <span className="text-sm font-semibold block">Also require it before you can approve an instructor</span>
              <span className="text-xs text-muted-foreground">
                Blocks the Approve button until the applicant has saved a payout method. Off by
                default, so you can approve first and they set it up after.
              </span>
            </span>
          </label>
          <div className="border-t border-border pt-4 space-y-3">
            <label className="flex items-start gap-3 cursor-pointer">
              <input type="checkbox" className="mt-1 h-4 w-4 accent-primary"
                checked={homepageStats}
                onChange={e => setHomepageStats(e.target.checked)} />
              <span>
                <span className="text-sm font-semibold block">Show stats on the homepage</span>
                <span className="text-xs text-muted-foreground">
                  Shows a stats strip on the landing page. Uncheck to hide the whole strip.
                </span>
              </span>
            </label>
            {homepageStats && (
              <div className="grid grid-cols-3 gap-3 pl-7">
                <div>
                  <label className="text-2xs font-semibold text-muted-foreground">Courses</label>
                  <Input type="number" min="0" step="1" value={statCourses}
                    onChange={e => setStatCourses(e.target.value)} className="h-9" />
                </div>
                <div>
                  <label className="text-2xs font-semibold text-muted-foreground">Students</label>
                  <Input type="number" min="0" step="1" value={statStudents}
                    onChange={e => setStatStudents(e.target.value)} className="h-9" />
                </div>
                <div>
                  <label className="text-2xs font-semibold text-muted-foreground">Instructors</label>
                  <Input type="number" min="0" step="1" value={statInstructors}
                    onChange={e => setStatInstructors(e.target.value)} className="h-9" />
                </div>
                <p className="col-span-3 text-2xs text-muted-foreground">
                  These are display numbers you choose for marketing — they are not counted from
                  real users. Preview: <strong>{Number(statCourses) || 0}+</strong> Courses ·{' '}
                  <strong>{Number(statStudents) || 0}+</strong> Students ·{' '}
                  <strong>{Number(statInstructors) || 0}+</strong> Instructors
                </p>
              </div>
            )}
          </div>

          {payoutMsg && (
            <div className={cn('p-3 rounded-lg text-sm flex items-center gap-2',
              payoutMsg.type === 'success' ? 'bg-success/10 text-success border border-success/30'
                                           : 'bg-destructive/10 text-destructive border border-destructive/30')}>
              {payoutMsg.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
              {payoutMsg.text}
            </div>
          )}

          <Button onClick={savePayoutSettings} disabled={savingPayout} className="w-full">
            {savingPayout ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save payout rules'}
          </Button>
        </CardContent>
      </Card>

      {/* Instructor Registration (free vs paid) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-primary" /> Instructor Registration
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <p className="text-xs text-muted-foreground">
            Student registration is always free. Choose whether instructors register for free or
            pay a one-time registration fee in Ghana cedis (GH₵). When paid, an instructor account
            is only activated after the fee is confirmed by the payment provider.
          </p>
          <div className="space-y-2">
            <label className="flex items-start gap-3 cursor-pointer">
              <input type="radio" name="regmode" className="mt-1 h-4 w-4 accent-primary"
                checked={regMode === 'free'} onChange={() => setRegMode('free')} />
              <span>
                <span className="text-sm font-semibold block">Free instructor registration</span>
                <span className="text-xs text-muted-foreground">Applicants pay nothing to register.</span>
              </span>
            </label>
            <label className="flex items-start gap-3 cursor-pointer">
              <input type="radio" name="regmode" className="mt-1 h-4 w-4 accent-primary"
                checked={regMode === 'paid'} onChange={() => setRegMode('paid')} />
              <span className="flex-1">
                <span className="text-sm font-semibold block">Paid instructor registration</span>
                <span className="text-xs text-muted-foreground">One-time fee, charged before activation.</span>
              </span>
            </label>
          </div>
          {regMode === 'paid' && (
            <div className="pl-7">
              <label className="text-2xs font-semibold text-muted-foreground">Registration fee (GH₵)</label>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold">GH₵</span>
                <Input type="number" min="1" step="0.01" value={regFee}
                  onChange={e => setRegFee(e.target.value)} className="h-9 w-40" />
              </div>
              <p className="text-2xs text-muted-foreground mt-1">
                Applicants will see: <strong>GH₵ {(Number(regFee) || 0).toFixed(2)}</strong> before they register.
              </p>
            </div>
          )}
          {regMsg && (
            <div className={cn('p-3 rounded-lg text-sm flex items-center gap-2',
              regMsg.type === 'success' ? 'bg-success/10 text-success border border-success/30'
                                        : 'bg-destructive/10 text-destructive border border-destructive/30')}>
              {regMsg.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
              {regMsg.text}
            </div>
          )}
          <Button onClick={saveInstructorRegistration} disabled={savingReg} className="w-full">
            {savingReg ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save registration settings'}
          </Button>
        </CardContent>
      </Card>

      <StudentTutorialSettingsCard />
      <EmailSendersCard />
      <EmailUsageCard />
      <DatabaseBackupCard />
    </div>
  );
}

// ── Universal student dashboard tutorial settings ──────────────────────────
function StudentTutorialSettingsCard() {
  const [form,setForm]=useState({enabled:true,title:'How LearnAfrica Works',description:'Listen to the guide or watch the steps to get started.',audio_items:[],video_items:[],default_audio_id:'',display_order:'audio'});
  const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[uploading,setUploading]=useState(''),[preview,setPreview]=useState(false),[message,setMessage]=useState(null);
  const [audioTitle,setAudioTitle]=useState(''),[audioUrl,setAudioUrl]=useState(''),[videoTitle,setVideoTitle]=useState(''),[videoUrl,setVideoUrl]=useState('');
  const makeId=()=> 'guide-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
  useEffect(()=>{
    let active=true;
    API('/api/admin/student-tutorial').then(data=>{
      if(!active)return;
      let aud=Array.isArray(data.audio_items)?data.audio_items:[];
      let vid=Array.isArray(data.video_items)?data.video_items:[];
      if(!aud.length&&data.format==='audio'&&data.media_url)aud=[{id:'legacy-audio',title:data.title||'Student audio guide',media_url:data.media_url}];
      if(!vid.length&&data.format==='video'&&data.media_url)vid=[{id:'legacy-video',title:data.title||'Student video guide',media_url:data.media_url}];
      setForm(p=>({...p,...data,audio_items:aud,video_items:vid,default_audio_id:data.default_audio_id||aud[0]?.id||'',display_order:data.display_order==='video'?'video':'audio'}));
    }).catch(e=>{if(active)setMessage({type:'error',text:e.message||'Could not load tutorial settings.'});}).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[]);
  const update=(k,v)=>setForm(p=>({...p,[k]:v}));
  const uploadMedia=async(event,kind)=>{
    const file=event.target.files?.[0];if(!file)return;setUploading(kind);setMessage(null);
    try{
      const body=new FormData();body.append('file',file);const token=sessionStorage.getItem('auth_token');
      const response=await fetch(API_BASE+'/api/admin/student-tutorial/upload',{method:'POST',headers:token?{Authorization:'Bearer '+token}:{},body});
      const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||'Media upload failed.');
      const item={id:makeId(),title:kind==='audio'?'Audio guide':'Video guide',description:'',media_url:data.media_url};
      if(kind==='audio')setForm(p=>({...p,audio_items:[...(p.audio_items||[]),item],default_audio_id:p.default_audio_id||item.id}));
      else setForm(p=>({...p,video_items:[...(p.video_items||[]),item]}));
      setMessage({type:'success',text:(kind==='audio'?'Audio':'Video')+' uploaded. Save the guide to publish it.'});
    }catch(e){setMessage({type:'error',text:e.message||'Media upload failed.'});}
    finally{setUploading('');event.target.value='';}
  };
  const addLink=kind=>{
    const title=(kind==='audio'?audioTitle:videoTitle).trim(),url=(kind==='audio'?audioUrl:videoUrl).trim();
    if(!url){setMessage({type:'error',text:'Enter a media link first.'});return;}
    const item={id:makeId(),title:title||(kind==='audio'?'Additional audio guide':'Student video guide'),description:'',media_url:url};
    if(kind==='audio'){setForm(p=>({...p,audio_items:[...(p.audio_items||[]),item],default_audio_id:p.default_audio_id||item.id}));setAudioTitle('');setAudioUrl('');}
    else{setForm(p=>({...p,video_items:[...(p.video_items||[]),item]}));setVideoTitle('');setVideoUrl('');}
    setMessage(null);
  };
  const removeItem=(kind,id)=>setForm(p=>{
    const key=kind==='audio'?'audio_items':'video_items',items=(p[key]||[]).filter(x=>x.id!==id);
    return {...p,[key]:items,...(kind==='audio'&&p.default_audio_id===id?{default_audio_id:items[0]?.id||''}:{})};
  });
  const save=async()=>{
    setSaving(true);setMessage(null);
    try{const payload={enabled:!!form.enabled,title:form.title,description:form.description,audio_items:form.audio_items||[],video_items:form.video_items||[],default_audio_id:form.default_audio_id||'',display_order:form.display_order==='video'?'video':'audio'};
      const data=await API('/api/admin/student-tutorial',{method:'PUT',body:JSON.stringify(payload)});
      setForm(p=>({...p,...(data.tutorial||payload)}));setMessage({type:'success',text:'Student audio and video guides saved.'});
    }catch(e){setMessage({type:'error',text:e.message||'Could not save the tutorial.'});}finally{setSaving(false);}
  };
  const youtube=value=>{try{const u=new URL(value),id=u.hostname.includes('youtu.be')?u.pathname.slice(1):(u.hostname.includes('youtube.com')?(u.searchParams.get('v')||u.pathname.split('/').filter(Boolean).pop()):'');return id?'https://www.youtube-nocookie.com/embed/'+id:'';}catch{return '';}};
  const videoPreview=item=>{const src=youtube(item.media_url);return src?<div className="aspect-video overflow-hidden rounded-xl"><iframe title="Student video preview" src={src} className="h-full w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen /></div>:<video className="aspect-video w-full rounded-xl bg-black object-contain" controls preload="metadata" src={item.media_url}/>;};
  return <Card>
    <CardHeader><CardTitle className="text-sm flex items-center gap-2"><BookOpen className="h-4 w-4 text-primary"/> Student Audio &amp; Video Guide</CardTitle><p className="text-xs text-muted-foreground">Choose which guide section students see first. You can change this anytime without re-uploading media.</p></CardHeader>
    <CardContent className="space-y-5">
      {loading?<div className="flex items-center justify-center py-6 text-muted-foreground"><Loader2 className="mr-2 h-4 w-4 animate-spin"/> Loading tutorial settings…</div>:<>
        <label className="flex items-center gap-3 rounded-xl border border-border bg-muted/20 p-3"><input type="checkbox" className="h-4 w-4 accent-primary" checked={!!form.enabled} onChange={e=>update('enabled',e.target.checked)}/><span><span className="block text-sm font-semibold">Show guide to students</span><span className="block text-xs text-muted-foreground">Turn it off without deleting saved media.</span></span></label>
        <div className="grid gap-3 sm:grid-cols-2"><label className="space-y-1.5"><span className="text-xs font-semibold">Guide title</span><Input value={form.title||''} onChange={e=>update('title',e.target.value)} placeholder="How LearnAfrica Works"/></label><label className="space-y-1.5"><span className="text-xs font-semibold">Short introduction</span><Input value={form.description||''} onChange={e=>update('description',e.target.value)} placeholder="Listen or watch to get started."/></label></div>
        <section className="space-y-3 rounded-2xl border border-border bg-muted/20 p-3 sm:p-4">
          <div><h4 className="text-sm font-bold">Display order</h4><p className="text-xs text-muted-foreground">Choose which section appears first on the student dashboard.</p></div>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className={cn('flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors',form.display_order!=='video'?'border-primary bg-primary/10':'border-border bg-background')}>
              <input type="radio" name="student-guide-display-order" value="audio" checked={form.display_order!=='video'} onChange={()=>update('display_order','audio')} className="accent-primary"/>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">♫</span>
              <span><span className="block text-sm font-semibold">Audio first</span><span className="block text-xs text-muted-foreground">Video appears underneath</span></span>
            </label>
            <label className={cn('flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors',form.display_order==='video'?'border-primary bg-primary/10':'border-border bg-background')}>
              <input type="radio" name="student-guide-display-order" value="video" checked={form.display_order==='video'} onChange={()=>update('display_order','video')} className="accent-primary"/>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><Video className="h-4 w-4"/></span>
              <span><span className="block text-sm font-semibold">Video first</span><span className="block text-xs text-muted-foreground">Audio appears underneath</span></span>
            </label>
          </div>
        </section>
        <section className="space-y-3 rounded-2xl border border-primary/20 bg-primary/[0.035] p-3 sm:p-4">
          <div className="flex items-center justify-between"><div className="flex items-center gap-2"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">♫</span><div><h4 className="text-sm font-bold">Audio guides</h4><p className="text-xs text-muted-foreground">Choose which recording plays first for students.</p></div></div><span className="rounded-full bg-background px-2 py-1 text-[10px]">{(form.audio_items||[]).length} saved</span></div>
          {(form.audio_items||[]).map((item,i)=><div key={item.id} className="rounded-xl border border-border bg-background p-3"><div className="flex items-start gap-2"><input type="radio" name="default-student-audio" checked={form.default_audio_id===item.id} onChange={()=>update('default_audio_id',item.id)} aria-label={'Choose audio guide '+(i+1)+' to play first'} className="mt-1 accent-primary"/><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="text-sm font-semibold">{'Audio guide '+(i+1)}</p></div><audio className="mt-2 w-full" controls preload="none" src={item.media_url}/></div><button type="button" onClick={()=>removeItem('audio',item.id)} className="rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive" aria-label="Remove audio"><Trash2 className="h-4 w-4"/></button></div></div>)}
          <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]"><Input value={audioTitle} onChange={e=>setAudioTitle(e.target.value)} placeholder="Audio title"/><Input value={audioUrl} onChange={e=>setAudioUrl(e.target.value)} placeholder="Direct audio URL"/><Button type="button" variant="outline" onClick={()=>addLink('audio')} className="gap-1"><Plus className="h-4 w-4"/> Add link</Button></div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-primary/30 bg-background px-3 py-2.5 text-xs font-semibold text-primary">{uploading==='audio'?<Loader2 className="h-4 w-4 animate-spin"/>:<Plus className="h-4 w-4"/>} Upload audio file<input type="file" accept="audio/*,.mp3,.m4a,.wav,.ogg,.aac" className="hidden" onChange={e=>uploadMedia(e,'audio')} disabled={!!uploading}/></label>
        </section>
        <section className="space-y-3 rounded-2xl border border-border bg-card p-3 sm:p-4">
          <div className="flex items-center justify-between"><div className="flex items-center gap-2"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary"><Video className="h-4 w-4"/></span><div><h4 className="text-sm font-bold">Video guides</h4><p className="text-xs text-muted-foreground">Add YouTube links or upload videos.</p></div></div><span className="rounded-full bg-muted px-2 py-1 text-[10px]">{(form.video_items||[]).length} saved</span></div>
          {(form.video_items||[]).map((item,i)=><div key={item.id} className="flex items-start gap-2 rounded-xl border border-border bg-background p-3"><div className="min-w-0 flex-1"><p className="mb-2 text-sm font-semibold">{'Video guide '+(i+1)}</p>{videoPreview(item)}</div><button type="button" onClick={()=>removeItem('video',item.id)} className="rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive" aria-label="Remove video"><Trash2 className="h-4 w-4"/></button></div>)}
          <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]"><Input value={videoTitle} onChange={e=>setVideoTitle(e.target.value)} placeholder="Video title"/><Input value={videoUrl} onChange={e=>setVideoUrl(e.target.value)} placeholder="YouTube or video URL"/><Button type="button" variant="outline" onClick={()=>addLink('video')} className="gap-1"><Plus className="h-4 w-4"/> Add link</Button></div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-border bg-background px-3 py-2.5 text-xs font-semibold">{uploading==='video'?<Loader2 className="h-4 w-4 animate-spin"/>:<Plus className="h-4 w-4"/>} Upload video file<input type="file" accept="video/*,.mp4,.webm,.mov,.m4v" className="hidden" onChange={e=>uploadMedia(e,'video')} disabled={!!uploading}/></label>
        </section>
        <div className="flex flex-wrap items-center gap-2"><Button variant="outline" onClick={()=>setPreview(v=>!v)} className="gap-2"><Eye className="h-4 w-4"/>{preview?'Hide preview':'Preview student view'}</Button><Button onClick={save} disabled={saving||!!uploading} className="gap-2">{saving?<Loader2 className="h-4 w-4 animate-spin"/>:<Save className="h-4 w-4"/>} Save guide</Button></div>
        {preview&&<div className="space-y-3 rounded-2xl border border-primary/20 bg-primary/[0.035] p-4"><div><p className="text-xs font-bold uppercase tracking-wide text-primary">Student preview</p><h3 className="mt-1 text-lg font-bold">{form.title}</h3><p className="text-sm text-muted-foreground">{form.description}</p></div>{form.display_order==='video'?<>{(form.video_items||[]).map(item=><div key={item.id} className="rounded-xl border bg-background p-3"><p className="mb-2 text-sm font-semibold">Video guide</p>{videoPreview(item)}</div>)}{(form.audio_items||[]).length>0&&<div className="rounded-xl border bg-background p-3"><p className="mb-2 text-sm font-semibold">♫ Listen to the student guide</p>{(()=>{const item=form.audio_items.find(x=>x.id===form.default_audio_id)||form.audio_items[0];return <><p className="mb-2 text-xs">Audio guide</p><audio className="w-full" controls src={item.media_url}/></>;})()}</div>}</>:<>{(form.audio_items||[]).length>0&&<div className="rounded-xl border bg-background p-3"><p className="mb-2 text-sm font-semibold">♫ Listen to the student guide</p>{(()=>{const item=form.audio_items.find(x=>x.id===form.default_audio_id)||form.audio_items[0];return <><p className="mb-2 text-xs">{'Video guide'}</p><audio className="w-full" controls src={item.media_url}/></>;})()}</div>}{(form.video_items||[]).map(item=><div key={item.id} className="rounded-xl border bg-background p-3"><p className="mb-2 text-sm font-semibold">{'Video guide'}</p>{videoPreview(item)}</div>)}</>}</div>}
        {message&&<div role="status" className={cn('rounded-xl border p-3 text-sm',message.type==='success'?'border-success/30 bg-success/10 text-success':'border-destructive/30 bg-destructive/10 text-destructive')}>{message.text}</div>}
      </>}
    </CardContent>
  </Card>;
}

// ─── Database backup / restore ────────────────────────────────────────────
function DatabaseBackupCard() {
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importResult, setImportResult] = useState(null);
  const [confirmText, setConfirmText] = useState('');
  const [password, setPassword] = useState('');
  const [showConfirm, setShowConfirm] = useState(false);

  const download = async () => {
    setExporting(true);
    try {
      const token = sessionStorage.getItem('auth_token');
      const base = (API_BASE || '').replace(/\/+$/, '');
      const r = await fetch(`${base}/api/admin/database/export`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!r.ok) {
        const details = await r.json().catch(() => ({}));
        const failed = Array.isArray(details.failed_tables)
          ? ` Failed tables: ${details.failed_tables.map(item => item.table).join(', ')}.`
          : '';
        throw new Error((details.error || details.detail || `Export failed (${r.status})`) + failed);
      }
      const contentType = r.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) throw new Error('The server did not return a JSON backup file.');
      const blob = await r.blob();
      if (!blob.size) throw new Error('The backup file is empty.');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const disposition = r.headers.get('content-disposition') || '';
      const serverName = disposition.match(/filename="?([^";]+)"?/i)?.[1];
      a.href = url;
      a.download = serverName || `learnafrica-backup-${new Date().toISOString().slice(0,10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      // Keep the object URL alive long enough for the browser to begin saving it.
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (e) {
      window.LearnAfricaDialog.alert('Backup download failed: ' + e.message);
    } finally { setExporting(false); }
  };

  const runImport = async () => {
    if (!importFile) { window.LearnAfricaDialog.alert('Choose a backup file first.'); return; }
    if (confirmText !== 'CONFIRM') { window.LearnAfricaDialog.alert('Type CONFIRM to proceed.'); return; }
    if (!password) { window.LearnAfricaDialog.alert('Enter your admin password.'); return; }
    setImporting(true); setImportResult(null);
    try {
      const text = await importFile.text();
      const backup = JSON.parse(text);
      const r = await API('/api/admin/database/import', {
        method: 'POST',
        body: JSON.stringify({ backup, password, confirm: 'CONFIRM' }),
      });
      setImportResult({ type: 'success', ...r });
      setShowConfirm(false);
      setConfirmText(''); setPassword('');
    } catch (e) {
      setImportResult({ type: 'error', message: e.message });
    } finally { setImporting(false); }
  };

  return (
    <Card>
      <CardHeader>
        <h3 className="text-base font-bold">Database Backup</h3>
        <p className="text-xs text-muted-foreground">
          Export everything as a JSON file, or restore from a previous backup.
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Export */}
        <div>
          <h4 className="text-sm font-bold mb-2">Export</h4>
          <p className="text-xs text-muted-foreground mb-3">
            Downloads every database table, including quiz questions and attempt history, student progress, certificates, payment records, community messages, discussions, notifications, and platform settings. Uploaded media and files stored in Supabase are not part of the database export and must be backed up separately.
          </p>
          <Button onClick={download} disabled={exporting}>
            {exporting ? 'Preparing download…' : 'Download full backup'}
          </Button>
        </div>

        {/* Import */}
        <div className="pt-4 border-t border-border">
          <h4 className="text-sm font-bold mb-2 text-red-500">Restore from backup</h4>
          <div className="rounded-lg border border-red-500/30 bg-red-500/5 p-3 mb-3">
            <p className="text-xs text-red-500 font-semibold mb-1">⚠ Destructive action</p>
            <p className="text-xs text-foreground/80">
              Restoring OVERWRITES your current database entirely. Users who signed up after the backup will lose their accounts. Course changes made since the backup will be lost. A pre-restore snapshot of your current data is saved on the server as a rollback file — but you should also download a fresh backup right now before proceeding.
            </p>
          </div>

          <input
            type="file"
            accept="application/json,.json"
            onChange={e => { setImportFile(e.target.files?.[0] || null); setImportResult(null); }}
            className="text-xs mb-3"
          />

          {importFile && !showConfirm && (
            <Button variant="outline" onClick={() => setShowConfirm(true)} className="border-red-500/40 text-red-500">
              Continue with restore…
            </Button>
          )}

          {showConfirm && (
            <div className="space-y-3 mt-2 p-4 rounded-lg border border-red-500/30 bg-red-500/5">
              <div>
                <label className="text-xs font-semibold text-red-500">
                  Type CONFIRM to enable the restore button:
                </label>
                <input
                  type="text"
                  value={confirmText}
                  onChange={e => setConfirmText(e.target.value)}
                  placeholder="CONFIRM"
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-input bg-background text-sm font-mono"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-red-500">
                  Re-enter your admin password:
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-input bg-background text-sm"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={runImport}
                  disabled={importing || confirmText !== 'CONFIRM' || !password}
                  className="bg-red-500 hover:bg-red-600 text-white"
                >
                  {importing ? 'Restoring…' : 'Restore now (destructive)'}
                </Button>
                <Button variant="outline" onClick={() => { setShowConfirm(false); setConfirmText(''); setPassword(''); }}>
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {importResult && (
            <div className={`mt-3 p-3 rounded-lg text-xs ${importResult.type === 'error' ? 'bg-red-500/10 text-red-500 border border-red-500/30' : 'bg-green-500/10 text-green-500 border border-green-500/30'}`}>
              {importResult.type === 'error'
                ? <>❌ {importResult.message}</>
                : <>
                    ✓ Restore complete: {importResult.rows_inserted} rows inserted.
                    {!!importResult.skipped_invalid_rows?.length && (
                      <p className="mt-1 text-amber-600">
                        {importResult.skipped_invalid_rows.length} invalid backup row(s) were skipped. Review the warnings before relying on this restored data.
                      </p>
                    )}
                    {!!importResult.unavailable_tables?.length && (
                      <p className="mt-1 text-amber-600">
                        Tables unavailable in this database: {importResult.unavailable_tables.join(', ')}.
                      </p>
                    )}
                    {importResult.pre_restore_snapshot_path && (
                      <p className="mt-1 opacity-80">Rollback snapshot saved on server at: {importResult.pre_restore_snapshot_path}</p>
                    )}
                  </>
              }
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// ── Admin: Payouts tab — see pending balances + pay instructors
// ─────────────────────────────────────────────────────────────────────────
function AdminPayoutsTab() {
  const [data,    setData]    = useState({ instructors: [], total_pending: 0, currency: 'GHS' });
  const [requests, setRequests] = useState({ requests: [], total_requested: 0 });
  const [history, setHistory] = useState(null);
  const [showHistory, setShowHistory] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy,    setBusy]    = useState(false);
  const [busyId,  setBusyId]  = useState(null);
  const [reqBusy, setReqBusy] = useState(null);
  const [msg,     setMsg]     = useState(null);

  const load = () => {
    setLoading(true);
    API('/api/admin/payouts/pending')
      .then(d => setData(d))
      .catch(() => {})
      .finally(() => setLoading(false));
    API('/api/admin/payouts/requests?status=requested')
      .then(d => setRequests(d))
      .catch(() => {});
  };

  useEffect(() => { load(); }, []);

  const toggleHistory = async () => {
    const shouldShow = !showHistory;
    setShowHistory(shouldShow);
    if (!shouldShow || history !== null) return;
    setHistoryLoading(true);
    try {
      const result = await API('/api/admin/payouts/requests?status=all');
      setHistory(result.requests || []);
    } catch (e) {
      setMsg({ type: 'error', text: e.message || 'Could not load payout history' });
      setHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const markSent = async (req) => {
    const ref = await window.LearnAfricaDialog.prompt(
      `Mark ${req.instructor_name || 'instructor'}'s request of GH₵ ${Number(req.amount).toFixed(2)} as sent?\n\n` +
      `Only do this AFTER you have paid them from your own account.\n\n` +
      `Optional: enter a payment reference (e.g. MoMo transaction ID):`,
      ''
    );
    if (ref === null) return;
    setReqBusy(req.id); setMsg(null);
    try {
      const r = await API(`/api/admin/payouts/requests/${req.id}/mark-sent`, {
        method: 'POST', body: JSON.stringify({ reference: ref }),
      });
      setMsg({ type: 'success', text: r.message });
      load();
    } catch (e) {
      setMsg({ type: 'error', text: e.message || 'Could not mark as sent' });
    } finally { setReqBusy(null); }
  };

  const rejectReq = async (req) => {
    const note = await window.LearnAfricaDialog.prompt(`Reject ${req.instructor_name || 'instructor'}'s payout request? Optional reason:`, '');
    if (note === null) return;
    setReqBusy(req.id); setMsg(null);
    try {
      await API(`/api/admin/payouts/requests/${req.id}/reject`, {
        method: 'POST', body: JSON.stringify({ note }),
      });
      setMsg({ type: 'success', text: 'Request rejected.' });
      load();
    } catch (e) {
      setMsg({ type: 'error', text: e.message || 'Could not reject' });
    } finally { setReqBusy(null); }
  };

  const payOne = async (inst) => {
    if (!(await window.LearnAfricaDialog.confirm(`Pay ${inst.name} GH₵ ${Number(inst.pending).toFixed(2)} to ${inst.method_label}?`))) return;
    setBusyId(inst.instructor_id); setMsg(null);
    try {
      const r = await API(`/api/admin/payouts/pay/${inst.instructor_id}`, { method: 'POST' });
      setMsg({ type: 'success', text: `Paid ${inst.name} GH₵ ${Number(r.amount).toFixed(2)}. Receipt: ${r.receipt_id}` });
      load();
    } catch (e) {
      setMsg({ type: 'error', text: e.message || 'Payout failed' });
    } finally { setBusyId(null); }
  };

  // Admin pays the instructor from their own account — no request needed.
  const payManualOne = async (inst) => {
    const ref = await window.LearnAfricaDialog.prompt(
      `Mark ${inst.name}'s GH₵ ${Number(inst.pending).toFixed(2)} as paid manually?\n\n` +
      `Only do this AFTER you have paid them from your own account.\n\n` +
      `Optional: enter a payment reference (e.g. MoMo transaction ID):`,
      ''
    );
    if (ref === null) return;
    setBusyId(inst.instructor_id); setMsg(null);
    try {
      const r = await API(`/api/admin/payouts/pay-manual/${inst.instructor_id}`, {
        method: 'POST', body: JSON.stringify({ reference: ref }),
      });
      setMsg({ type: 'success', text: r.message });
      load();
    } catch (e) {
      setMsg({ type: 'error', text: e.message || 'Manual payout failed' });
    } finally { setBusyId(null); }
  };

  const payAllManual = async () => {
    if (data.instructors.length === 0) {
      setMsg({ type: 'error', text: 'No instructors with a pending balance.' });
      return;
    }
    const total = data.instructors.reduce((s, i) => s + Number(i.pending || 0), 0);
    const ref = await window.LearnAfricaDialog.prompt(
      `Mark all ${data.instructors.length} instructor(s) paid, total GH₵ ${total.toFixed(2)}?\n\n` +
      `Only do this AFTER you have paid them from your own account.\n\n` +
      `Optional: enter a payment reference to attach to all:`,
      ''
    );
    if (ref === null) return;
    setBusy(true); setMsg(null);
    try {
      const r = await API('/api/admin/payouts/pay-all-manual', {
        method: 'POST', body: JSON.stringify({ reference: ref }),
      });
      setMsg({ type: 'success', text: r.message });
      load();
    } catch (e) {
      setMsg({ type: 'error', text: e.message || 'Bulk manual payout failed' });
    } finally { setBusy(false); }
  };

  const payAll = async () => {
    const eligible = data.instructors.filter(i => i.has_payment_method);
    if (eligible.length === 0) {
      setMsg({ type: 'error', text: 'No eligible instructors. None have set up a payment method.' });
      return;
    }
    const total = eligible.reduce((s, i) => s + Number(i.pending || 0), 0);
    if (!(await window.LearnAfricaDialog.confirm(`Pay all ${eligible.length} instructor(s) a total of GH₵ ${total.toFixed(2)}?`))) return;
    setBusy(true); setMsg(null);
    try {
      const r = await API('/api/admin/payouts/pay-all', { method: 'POST' });
      setMsg({
        type: 'success',
        text: `Paid ${r.paid_count} instructor(s). Skipped ${r.skipped_count} (no payment method). Failed ${r.failed_count}.`,
      });
      load();
    } catch (e) {
      setMsg({ type: 'error', text: e.message || 'Bulk payout failed' });
    } finally { setBusy(false); }
  };

  if (loading) {
    return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary/50" /></div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold flex items-center gap-2">
          <Wallet className="h-5 w-5 text-primary" /> Pay Instructors
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Send pending earnings to instructors' mobile money or bank accounts.
        </p>
        <p className="text-xs text-muted-foreground mt-2 p-2.5 rounded-lg bg-warning/10 border border-warning/30">
          <span className="font-bold">Starter Business:</span> Paystack Transfers are unavailable, so use the
          <span className="font-bold"> payment requests</span> below — pay the instructor yourself, then press
          <span className="font-bold"> Mark sent</span>. That resets their balance and notifies them.
        </p>
      </div>

      {/* ── Manual payout requests (Starter Business flow) ─────────────── */}
      <Card className="border-primary/30">
        <CardHeader>
          <CardTitle className="text-sm flex items-center justify-between">
            <span>Payment requests</span>
            <span className="flex items-center gap-2">
              <span className="text-xs font-normal text-muted-foreground">
                GH₵ {Number(requests.total_requested || 0).toFixed(2)} requested
              </span>
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={toggleHistory}>
                {showHistory ? 'Hide history' : 'View history'}
              </Button>
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {(requests.requests || []).length === 0 ? (
            <div className="py-6 text-center text-muted-foreground text-sm">
              No open payment requests.
            </div>
          ) : (
            <div className="space-y-2">
              {requests.requests.map(req => (
                <div key={req.id} className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-lg border border-border">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm">{req.instructor_name || 'Instructor'}</p>
                    <p className="text-2xs text-muted-foreground">{req.instructor_email}</p>
                    <p className="text-2xs text-muted-foreground mt-1">
                      Requested {String(req.requested_at || '').slice(0, 10)} · send to{' '}
                      {req.current_method === 'momo'
                        ? `${(req.current_details || {}).provider || 'MoMo'} · ${(req.current_details || {}).phone || ''}`
                        : `${(req.current_details || {}).bank_name || 'Bank'} · ${(req.current_details || {}).account_number || ''}`}
                    </p>
                    {req.details_changed && (
                      <p className="text-2xs text-warning mt-1 flex items-start gap-1">
                        <AlertTriangle className="h-3 w-3 mt-0.5 shrink-0" />
                        Payout number changed since this request — the number above is the current one. Double-check before sending.
                      </p>
                    )}
                  </div>
                  <p className="font-bold tabular-nums text-sm">GH₵ {Number(req.amount).toFixed(2)}</p>
                  <div className="flex gap-2">
                    <Button size="sm" className="text-xs h-8 bg-success hover:bg-success/90 text-success-foreground"
                      onClick={() => markSent(req)} disabled={reqBusy === req.id}>
                      {reqBusy === req.id ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Mark sent'}
                    </Button>
                    <Button size="sm" variant="outline" className="text-xs h-8"
                      onClick={() => rejectReq(req)} disabled={reqBusy === req.id}>
                      Reject
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {showHistory && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Payout request history</CardTitle>
          </CardHeader>
          <CardContent>
            {historyLoading ? (
              <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-primary/50" /></div>
            ) : (history || []).length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No payout request history found.</p>
            ) : (
              <div className="space-y-2">
                {history.map(item => (
                  <div key={item.id} className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 rounded-lg border border-border p-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{item.instructor_name || 'Instructor'}</p>
                      <p className="text-xs text-muted-foreground break-all">{item.instructor_email || 'No email available'}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Requested {String(item.requested_at || '').slice(0, 10) || 'Date unavailable'}
                        {item.processed_at && <> · Processed {String(item.processed_at).slice(0, 10)}</>}
                      </p>
                      {item.reference && <p className="mt-1 text-xs text-muted-foreground break-all">Reference: {item.reference}</p>}
                      {item.admin_note && <p className="mt-1 text-xs text-muted-foreground">Admin note: {item.admin_note}</p>}
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="text-sm font-bold tabular-nums">GH₵ {Number(item.amount || 0).toFixed(2)}</span>
                      <span className={cn('rounded-full px-2.5 py-1 text-[10px] font-bold uppercase',
                        item.status === 'sent' ? 'bg-success/10 text-success' :
                        item.status === 'rejected' ? 'bg-destructive/10 text-destructive' :
                        'bg-warning/10 text-warning')}>
                        {item.status || 'unknown'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-wider font-bold text-muted-foreground">
                Total pending across all instructors
              </p>
              <p className="text-3xl sm:text-4xl font-bold mt-1 tabular-nums">
                GH₵ {Number(data.total_pending).toFixed(2)}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {data.instructors.length} instructor{data.instructors.length === 1 ? '' : 's'} with pending balance
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <Button
                onClick={payAllManual}
                disabled={busy || data.total_pending <= 0}
                variant="outline"
                className="h-11 px-6"
                title="I already paid everyone myself — mark them all paid"
              >
                <CheckCircle2 className="h-4 w-4 mr-2" /> Mark All Paid
              </Button>
              <Button
                onClick={payAll}
                disabled={busy || data.total_pending <= 0}
                className="bg-success hover:bg-success/90 text-success-foreground h-11 px-6"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Banknote className="h-4 w-4 mr-2" /> Pay All Instructors</>}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {msg && (
        <div className={cn('p-3 rounded-lg text-sm flex items-center gap-2',
          msg.type === 'success' ? 'bg-success/10 text-success border border-success/30'
                                 : 'bg-destructive/10 text-destructive border border-destructive/30')}>
          {msg.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
          <span>{msg.text}</span>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Instructors with pending balances</CardTitle>
        </CardHeader>
        <CardContent>
          {data.instructors.length === 0 ? (
            <div className="py-10 text-center text-muted-foreground text-sm">
              <Wallet className="h-10 w-10 mx-auto mb-2 opacity-30" />
              All caught up — no pending payouts.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-3xs uppercase font-bold text-muted-foreground border-b border-border">
                  <tr>
                    <th className="px-2 py-2.5 text-left">Instructor</th>
                    <th className="px-2 py-2.5 text-right">Pending</th>
                    <th className="px-2 py-2.5 text-left">Payout Method</th>
                    <th className="px-2 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {data.instructors.map(inst => (
                    <tr key={inst.instructor_id} className="border-b border-border/50 hover:bg-muted/20">
                      <td className="px-2 py-3">
                        <div className="font-medium">{inst.name}</div>
                        <div className="text-2xs text-muted-foreground">{inst.email}</div>
                      </td>
                      <td className="px-2 py-3 text-right font-bold tabular-nums">
                        GH₵ {Number(inst.pending).toFixed(2)}
                      </td>
                      <td className="px-2 py-3 text-xs">
                        {inst.has_payment_method ? (
                          <span className="inline-flex items-center gap-1.5 text-foreground">
                            <CheckCircle2 className="h-3 w-3 text-success" />
                            {inst.method_label}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-warning">
                            <AlertTriangle className="h-3 w-3" />
                            Not set up
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => payManualOne(inst)}
                            disabled={busyId === inst.instructor_id}
                            className="text-xs h-8"
                            title="I already paid them myself — mark it paid"
                          >
                            {busyId === inst.instructor_id
                              ? <Loader2 className="h-3 w-3 animate-spin" />
                              : 'Mark paid'}
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => payOne(inst)}
                            disabled={!inst.has_payment_method || busyId === inst.instructor_id}
                            className="text-xs h-8"
                            title="Send via Paystack Transfer (needs a Registered Business)"
                          >
                            {busyId === inst.instructor_id
                              ? <Loader2 className="h-3 w-3 animate-spin" />
                              : 'Pay Out'}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        <span className="font-bold">Mark paid / Mark All Paid</span> work on a Starter Business — pay the
        instructor yourself, then press them to record it and reset their balance.
        <span className="font-bold"> Pay Out / Pay All Instructors</span> send real Paystack Transfers, which
        need a Registered Business.
      </p>
    </div>
  );
}

// ── Admin: Blog ───────────────────────────────────────────────────────────────
function AdminBlogTab() {
  const empty = { title: '', slug: '', excerpt: '', cover: '', cover_alt: '', body: '', category: '', tags: '', author_name: '', seo_title: '', seo_description: '', og_image: '', is_published: true };
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(empty);
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [coverCandidateState, setCoverCandidateState] = useState({ source: '', index: 0 });
  const coverCandidateIndex = coverCandidateState.source === form.cover ? coverCandidateState.index : 0;
  const field = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const coverCandidates = getBlogImageCandidates(form.cover);
  const load = useCallback(async () => {
    setLoading(true);
    try { const data = await API('/api/admin/blog'); setPosts(data.posts || []); }
    catch (error) { setStatus({ type: 'error', msg: error.message || 'Could not load posts.' }); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const startCreate = () => { setEditingId(null); setForm(empty); setShowForm(true); setPreviewOpen(false); setStatus(null); };
  const startEdit = post => {
    let tags = post.tags || [];
    if (typeof tags === 'string') { try { const parsed = JSON.parse(tags); tags = Array.isArray(parsed) ? parsed : tags.split(','); } catch { tags = tags.split(','); } }
    setEditingId(post.id);
    setForm({ ...empty, ...post, tags: Array.isArray(tags) ? tags.join(', ') : String(tags || ''), is_published: !!post.is_published });
    setShowForm(true); setPreviewOpen(false); setStatus(null);
  };
  const uploadCover = async event => {
    const file = event.target.files && event.target.files[0]; event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { setStatus({ type: 'error', msg: 'Choose a valid image file.' }); return; }
    if (file.size > 5 * 1024 * 1024) { setStatus({ type: 'error', msg: 'Image is too large. Maximum size is 5 MB.' }); return; }
    setUploading(true); setStatus(null);
    try {
      const body = new FormData(); body.append('file', file);
      const token = sessionStorage.getItem('auth_token');
      const response = await fetch(API_BASE + '/api/admin/blog/upload-image', { method: 'POST', headers: token ? { Authorization: 'Bearer ' + token } : {}, body });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || result.detail || 'Image upload failed.');
      field('cover', result.url); setStatus({ type: 'success', msg: 'Image uploaded. Add descriptive alt text before publishing.' });
    } catch (error) { setStatus({ type: 'error', msg: error.message }); }
    finally { setUploading(false); }
  };
  const save = async () => {
    if (!form.title.trim()) { setStatus({ type: 'error', msg: 'Title is required.' }); return; }
    if (form.cover && !/^https?:\/\//i.test(normalizeBlogImageUrl(form.cover)) && !form.cover.startsWith('/')) { setStatus({ type: 'error', msg: 'Use a valid image URL.' }); return; }
    if (form.cover && !form.cover_alt.trim()) { setStatus({ type: 'error', msg: 'Add alt text describing the cover image.' }); return; }
    setBusy(true); setStatus(null);
    try {
      // contentEditable is not a controlled input. Read the live editor DOM
      // immediately before saving so React state timing cannot submit old HTML.
      const liveEditor = document.querySelector('[aria-label="Article body editor"]');
      const latestBody = liveEditor ? liveEditor.innerHTML : form.body;
      const payload = { ...form, body: sanitizeHtml(latestBody || ''), cover: normalizeBlogImageUrl(form.cover), og_image: normalizeBlogImageUrl(form.og_image), tags: form.tags.split(',').map(tag => tag.trim()).filter(Boolean) };
      const result = await API(editingId ? '/api/admin/blog/' + editingId : '/api/admin/blog', { method: editingId ? 'PUT' : 'POST', body: JSON.stringify(payload) });
      setStatus({ type: 'success', msg: editingId ? 'Post updated.' : 'Post created' + (result.slug ? ' at /blog/' + result.slug : '') + '.' });
      setShowForm(false); setForm(empty); setEditingId(null); await load();
    } catch (error) { setStatus({ type: 'error', msg: error.message }); }
    finally { setBusy(false); }
  };
  const remove = async id => {
    if (!(await window.LearnAfricaDialog.confirm('Delete this post? This cannot be undone.'))) return;
    try { await API('/api/admin/blog/' + id, { method: 'DELETE' }); setStatus({ type: 'success', msg: 'Post deleted.' }); await load(); }
    catch (error) { setStatus({ type: 'error', msg: error.message }); }
  };
  return (
    <div className="w-full min-w-0 max-w-full space-y-4 overflow-x-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold flex items-center gap-2"><FileText className="h-5 w-5" /> Blog</h2><p className="text-sm text-muted-foreground">Create articles with formatting, images, categories, tags and SEO details.</p></div><Button onClick={startCreate} className="gap-2"><Plus className="h-4 w-4" /> New post</Button></div>
      {status && <div role="status" className={cn('rounded-lg px-3 py-2 text-sm', status.type === 'error' ? 'bg-destructive/10 text-destructive' : 'bg-success/10 text-success')}>{status.msg}</div>}
      {showForm && <Card data-update-protected className="min-w-0 max-w-full overflow-hidden"><CardHeader className="px-4 sm:px-6"><CardTitle>{editingId ? 'Edit article' : 'Create article'}</CardTitle></CardHeader><CardContent className="min-w-0 space-y-4 p-3 pt-0 sm:p-4 sm:pt-0">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <label className="space-y-1 text-sm font-medium">Article title<Input value={form.title} onChange={e => field('title', e.target.value)} placeholder="Article title" /></label>
          <label className="space-y-1 text-sm font-medium">URL slug<Input value={form.slug} onChange={e => field('slug', e.target.value)} placeholder="article-url-slug" /></label>
          <label className="space-y-1 text-sm font-medium md:col-span-2">Short summary<textarea value={form.excerpt} onChange={e => field('excerpt', e.target.value)} rows={2} maxLength={320} className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" placeholder="Short summary for the listing and search results." /></label>
          <label className="space-y-1 text-sm font-medium">Category<Input value={form.category} onChange={e => field('category', e.target.value)} placeholder="Technology, Study Tips…" /></label>
          <label className="space-y-1 text-sm font-medium">Tags<Input value={form.tags} onChange={e => field('tags', e.target.value)} placeholder="technology, learning, careers" /><span className="text-xs text-muted-foreground">Separate tags with commas.</span></label>
          <label className="space-y-1 text-sm font-medium">Author name<Input value={form.author_name} onChange={e => field('author_name', e.target.value)} placeholder="Author display name" /></label>
        </div>
        <section className="min-w-0 space-y-2 rounded-xl border border-border p-3"><h3 className="text-sm font-semibold">Cover image</h3>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted">{uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}{uploading ? 'Uploading…' : 'Upload image'}<input type="file" accept="image/png,image/jpeg,image/gif,image/webp" className="sr-only" disabled={uploading} onChange={uploadCover} /></label>
          <span className="mt-2 block text-xs text-muted-foreground">PNG, JPG, GIF or WebP, up to 5 MB.</span>
          <label className="block space-y-1 text-sm font-medium">Or paste image URL<Input value={form.cover} onChange={e => field('cover', e.target.value)} placeholder="https://…" /></label>
          <label className="block space-y-1 text-sm font-medium">Image alt text<Input value={form.cover_alt} onChange={e => field('cover_alt', e.target.value)} placeholder="Describe what the image shows" /></label>
          {form.cover && <div className="min-w-0 max-w-full overflow-hidden rounded-lg border border-border p-2"><img src={coverCandidates[coverCandidateIndex] || form.cover} alt={form.cover_alt || 'Cover preview'} className="max-h-64 w-full rounded bg-muted object-contain"
              onError={() => coverCandidateIndex < coverCandidates.length - 1 ? setCoverCandidateState({ source: form.cover, index: coverCandidateIndex + 1 }) : setStatus({ type: 'error', msg: 'This image could not be loaded. Check its sharing permissions or try another URL.' })} /><p className="mt-2 break-all text-xs text-muted-foreground [overflow-wrap:anywhere]">{form.cover}</p></div>}
        </section>
        <section className="min-w-0 space-y-2"><h3 className="text-sm font-semibold">Article body</h3><BlogRichTextEditor value={form.body} onChange={value => field('body', value)} /></section>
        <section className="min-w-0 space-y-3 rounded-xl border border-border p-3"><h3 className="text-sm font-semibold">Search and social preview</h3>
          <label className="block space-y-1 text-sm font-medium">SEO title<Input value={form.seo_title} onChange={e => field('seo_title', e.target.value)} maxLength={70} placeholder="Leave blank to use article title" /></label>
          <label className="block space-y-1 text-sm font-medium">SEO description<textarea value={form.seo_description} onChange={e => field('seo_description', e.target.value)} rows={2} maxLength={180} className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" placeholder="Search result description." /></label>
          <label className="block space-y-1 text-sm font-medium">Social sharing image URL<Input value={form.og_image} onChange={e => field('og_image', e.target.value)} placeholder="Leave blank to use cover image" /></label>
        </section>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" onClick={() => setPreviewOpen(open => !open)}>{previewOpen ? 'Hide preview' : 'Preview article'}</Button>
        </div>
        {previewOpen && <section aria-label="Article preview" className="min-w-0 max-w-full overflow-hidden rounded-xl border border-border bg-background p-3 sm:p-6">
          <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-primary">Preview · Not published yet</p>
          <article className="mx-auto w-full min-w-0 max-w-3xl break-words [overflow-wrap:anywhere]">
            {form.category && <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-primary">{form.category}</p>}
            <h1 className="text-2xl font-bold leading-tight sm:text-3xl">{form.title || 'Untitled article'}</h1>
            {form.excerpt && <p className="mt-3 text-base leading-7 text-muted-foreground">{form.excerpt}</p>}
            {form.author_name && <p className="mt-3 text-xs text-muted-foreground">{form.author_name}</p>}
            {form.cover && <img src={coverCandidates[coverCandidateIndex] || form.cover} alt={form.cover_alt || ''} className="my-6 max-h-80 w-full rounded-xl bg-muted object-contain"
              onError={() => coverCandidateIndex < coverCandidates.length - 1 ? setCoverCandidateState({ source: form.cover, index: coverCandidateIndex + 1 }) : setStatus({ type: 'error', msg: 'This image could not be loaded. Check its sharing permissions or try another URL.' })} />}
            {form.body && /<[a-z][\s\S]*>/i.test(form.body)
              ? <div className="blog-article-content" dangerouslySetInnerHTML={{ __html: sanitizeHtml(form.body) }} />
              : <div className="blog-article-content whitespace-pre-wrap">{form.body || 'Your article content will appear here.'}</div>}
          </article>
        </section>}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_published} onChange={e => field('is_published', e.target.checked)} /> Published (visible publicly)</label>
        <div className="flex flex-wrap gap-2"><Button onClick={save} disabled={busy || uploading}>{busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}{editingId ? 'Save changes' : 'Create post'}</Button><Button variant="outline" onClick={() => { setShowForm(false); setEditingId(null); }}>Cancel</Button></div>
      </CardContent></Card>}
      {loading ? <div className="py-10 text-center text-muted-foreground"><Loader2 className="mr-2 inline h-5 w-5 animate-spin" /> Loading…</div> : posts.length === 0 ? <p className="py-6 text-sm text-muted-foreground">No posts yet.</p> : <Card className="min-w-0 max-w-full overflow-hidden"><CardContent className="min-w-0 divide-y divide-border p-0">{posts.map(post => <div key={post.id} className="flex min-w-0 flex-col justify-between gap-3 p-3 sm:flex-row sm:items-center sm:p-4"><div className="min-w-0"><p className="truncate font-medium">{post.title}</p><p className="break-all text-xs text-muted-foreground">/blog/{post.slug} · {post.category || 'Uncategorised'} · {post.is_published ? 'Published' : 'Draft'}</p></div><div className="flex shrink-0 self-end gap-1 sm:self-auto"><button type="button" aria-label={'Edit ' + post.title} onClick={() => startEdit(post)} className="rounded p-2 text-muted-foreground hover:bg-muted hover:text-primary"><Edit2 className="h-4 w-4" /></button><button type="button" aria-label={'Delete ' + post.title} onClick={() => remove(post.id)} className="rounded p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><Trash2 className="h-4 w-4" /></button></div></div>)}</CardContent></Card>}
    </div>
  );
}

// ── Admin: Audit Log ──────────────────────────────────────────────────────────
function AdminCredentialsTab({ canManage }) {
  const [creds, setCreds]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const [type, setType]     = useState('all');
  const [busyId, setBusyId] = useState(null);
  const [reason, setReason] = useState('');
  const [target, setTarget] = useState(null); // credential pending revocation
  const [msg, setMsg]       = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ type, limit: '200' });
      if (filter) qs.set('q', filter);
      const j = await API(`/api/admin/credentials?${qs.toString()}`);
      setCreds(j.credentials || []);
    } finally {
      setLoading(false);
    }
  }, [type, filter]);
  useEffect(() => { load(); }, [load]);

  const doRevoke = async () => {
    if (!target) return;
    setBusyId(target.cred_id);
    setMsg(null);
    try {
      await API('/api/admin/credentials/revoke', {
        method: 'POST',
        body: JSON.stringify({ id: target.cred_id, type: target.type, reason }),
      });
      setTarget(null); setReason('');
      setMsg({ ok: true, text: 'Credential revoked.' });
      load();
    } catch (e) {
      setMsg({ ok: false, text: e.message || 'Failed to revoke.' });
    } finally {
      setBusyId(null);
    }
  };

  const doRestore = async (c) => {
    setBusyId(c.cred_id);
    setMsg(null);
    try {
      await API('/api/admin/credentials/restore', {
        method: 'POST',
        body: JSON.stringify({ id: c.cred_id, type: c.type }),
      });
      setMsg({ ok: true, text: 'Credential restored.' });
      load();
    } catch (e) {
      setMsg({ ok: false, text: e.message || 'Failed to restore.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2"><Award className="h-5 w-5" /> Credentials</h2>
          <p className="text-sm text-muted-foreground">
            Every issued certificate and badge. Revoking keeps the ID on record but marks it invalid when verified.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <BrandedSelect value={type} onChange={e => setType(e.target.value)}
            className="h-9 rounded-lg border border-input bg-background px-3 text-sm">
            <option value="all">All</option>
            <option value="certificate">Certificates</option>
            <option value="badge">Badges</option>
          </BrandedSelect>
          <Input placeholder="Search ID, holder, course…" value={filter}
            onChange={e => setFilter(e.target.value)} className="w-64" />
          <Button variant="outline" onClick={load} className="gap-2"><RefreshCw className="h-4 w-4" /> Refresh</Button>
        </div>
      </div>

      {msg && (
        <div className={cn('rounded-xl border px-4 py-2 text-sm',
          msg.ok ? 'bg-success/5 border-success/30 text-success' : 'bg-destructive/5 border-destructive/30 text-destructive')}>
          {msg.text}
        </div>
      )}

      {!canManage && (
        <div className="rounded-xl border border-warning/30 bg-warning/5 px-4 py-2 text-sm text-warning">
          Only the Admin can revoke or restore a credential.
        </div>
      )}

      {target && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <p className="text-sm">
              Revoke <span className="font-semibold">{target.cred_id}</span> ({target.type}) for{' '}
              <span className="font-semibold">{target.user_name || 'unknown'}</span>? Type a reason (optional).
            </p>
            <Input placeholder="Reason (shown in the audit log)" value={reason}
              onChange={e => setReason(e.target.value)} />
            <div className="flex gap-2">
              <Button variant="destructive" onClick={doRevoke} disabled={busyId === target.cred_id} className="gap-2">
                {busyId === target.cred_id ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />}
                Confirm revoke
              </Button>
              <Button variant="outline" onClick={() => { setTarget(null); setReason(''); }}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <div className="py-10 text-center text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin inline mr-2" /> Loading…</div>
      ) : creds.length === 0 ? (
        <p className="text-sm text-muted-foreground py-6">No credentials found.</p>
      ) : (
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="text-left p-3">ID</th>
                  <th className="text-left p-3">Type</th>
                  <th className="text-left p-3">Holder</th>
                  <th className="text-left p-3">Course / Badge</th>
                  <th className="text-left p-3">Issued</th>
                  <th className="text-left p-3">Status</th>
                  <th className="text-right p-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {creds.map(c => (
                  <tr key={c.type + c.cred_id} className="hover:bg-muted/30">
                    <td className="p-3 font-mono text-xs">{c.cred_id}</td>
                    <td className="p-3 capitalize">{c.type}</td>
                    <td className="p-3">{c.user_name || '—'}</td>
                    <td className="p-3 text-muted-foreground">{c.label || '—'}</td>
                    <td className="p-3 text-muted-foreground whitespace-nowrap">
                      {c.issued_at ? new Date(c.issued_at).toLocaleDateString() : '—'}
                    </td>
                    <td className="p-3">
                      {c.revoked_at
                        ? <span className="text-destructive font-semibold">Revoked</span>
                        : <span className="text-success font-semibold">Active</span>}
                    </td>
                    <td className="p-3 text-right">
                      {canManage && (c.revoked_at ? (
                        <Button size="sm" variant="outline" disabled={busyId === c.cred_id}
                          onClick={() => doRestore(c)}>Restore</Button>
                      ) : (
                        <Button size="sm" variant="outline" disabled={busyId === c.cred_id}
                          onClick={() => { setTarget(c); setReason(''); }}>Revoke</Button>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function AdminAuditLogTab() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter]   = useState('');
  const [total, setTotal]     = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ limit: '200' });
      if (filter) qs.set('action', filter);
      const data = await API(`/api/admin/audit-log?${qs.toString()}`);
      setEntries(data.log || []);
      setTotal(data.total || 0);
    } finally {
      setLoading(false);
    }
  }, [filter]);
  useEffect(() => { load(); }, [load]);

  const ACTION_LABEL = {
    suspend_user: 'Suspended user', activate_user: 'Activated user',
    delete_user: 'Deleted user', delete_course: 'Deleted course',
    course_status: 'Changed course status', instructor_approved: 'Approved instructor',
    instructor_rejected: 'Rejected instructor', broadcast: 'Sent broadcast',
    blog_create: 'Created blog post', blog_update: 'Updated blog post',
    blog_delete: 'Deleted blog post',
    role_change: 'Changed user role',
    certificate_issue: 'Issued certificate',
    badge_issue: 'Issued badge',
    credential_revoke: 'Revoked credential',
    credential_restore: 'Restored credential',
    instructor_revenue_split_updated: 'Changed instructor revenue split',
    instructor_revenue_split_reset: 'Reset instructor revenue split',
    coupon_create: 'Created coupon', coupon_update: 'Updated coupon',
    coupon_delete: 'Deleted coupon',
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2"><History className="h-5 w-5" /> Audit Log</h2>
          <p className="text-sm text-muted-foreground">
            Every admin action, newest first. {total} recorded.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Input placeholder="Filter by action…" value={filter}
            onChange={e => setFilter(e.target.value)} className="w-56" />
          <Button variant="outline" onClick={load} className="gap-2"><RefreshCw className="h-4 w-4" /> Refresh</Button>
        </div>
      </div>

      {loading ? (
        <div className="py-10 text-center text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin inline mr-2" /> Loading…</div>
      ) : entries.length === 0 ? (
        <p className="text-sm text-muted-foreground py-6">No audit entries yet.</p>
      ) : (
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="text-left p-3">When</th>
                  <th className="text-left p-3">Actor</th>
                  <th className="text-left p-3">Action</th>
                  <th className="text-left p-3">Target</th>
                  <th className="text-left p-3">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {entries.map(e => (
                  <tr key={e.id} className="hover:bg-muted/30">
                    <td className="p-3 whitespace-nowrap text-muted-foreground">
                      {e.created_at ? new Date(e.created_at).toLocaleString() : ''}
                    </td>
                    <td className="p-3">
                      <span className="font-medium">{e.actor_name || '—'}</span>
                      <span className="text-xs text-muted-foreground block">{e.actor_role}</span>
                    </td>
                    <td className="p-3">{ACTION_LABEL[e.action] || e.action}</td>
                    <td className="p-3 text-muted-foreground">{e.target_label || e.target_id || '—'}</td>
                    <td className="p-3 text-xs text-muted-foreground">{e.ip}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

    </div>
  );
}

