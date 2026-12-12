import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Input, Label } from '@/components/common/Input';
import { PhoneField } from '@/components/common/PhoneField';
import { useAuth } from '@/context/AuthContext';
import { GoogleAuthButton } from '@/components/common/GoogleAuthButton';
import { PaymentMethodForm } from '@/components/common/PaymentMethodForm';
import { AuthCard } from '@/components/auth/AuthCard';
import { API_BASE } from '@/lib/api';
import { normalizeGhPhone, validatePayoutDetails } from '@/lib/payoutDetails';

export default function InstructorOnboarding() {
  const locationState = useLocation().state;
  const navigate      = useNavigate();
  const { signup, user, updateUser, refreshProfile } = useAuth();

  // Country chosen at signup (defaults to Ghana for the classic flow).
  const payoutCountry = String(locationState?.country || 'GH').toUpperCase();
  const isGhana = payoutCountry === 'GH';

  const [formData, setFormData] = useState({
    bio: '', title: '', location: [locationState?.city, locationState?.region].filter(Boolean).join(', ') || user?.location || '', website: '',
    // Signup collects the contact number once. Google applicants add it here.
    phone: locationState?.phone || user?.phone || '',
  });
  // REQUIRED payment method for instructor onboarding. International applicants
  // provide bank-transfer details for manual payout; Ghana keeps momo/bank.
  const [paymentMethod, setPaymentMethod] = useState({
    method: isGhana ? 'momo' : 'bank', country: payoutCountry, details: {},
  });
  const [errors,    setErrors]   = useState({});
  const [isLoading, setLoading]  = useState(false);
  const [done,      setDone]     = useState(false);
  const BIO_MIN_WORDS = 20;
  const bioWordCount = formData.bio.trim() ? formData.bio.trim().split(/\s+/).filter(Boolean).length : 0;
  const bioIsValid = bioWordCount >= BIO_MIN_WORDS;

  if (!locationState && !user) { navigate('/signup'); return null; }

  // Reached two ways: the classic form (locationState carries the typed
  // signup details) or Google (the account already exists; we only need the
  // onboarding profile).
  const viaGoogle = !!locationState?.viaGoogle || (!locationState && !!user);

  const set = (key, val) => setFormData(p => ({ ...p, [key]: val }));

  // Payment validity — shared with PaymentMethodForm so both agree.
  const isPaymentValid = () =>
    validatePayoutDetails(paymentMethod?.method, paymentMethod?.details || {}, payoutCountry).valid;

  const validate = () => {
    const e = {};
    if (!bioIsValid)
      e.bio = `Your professional bio needs at least ${BIO_MIN_WORDS} words. You currently have ${bioWordCount}.`;
    if (!formData.title)
      e.title = 'Your field / specialisation is required.';
    if (viaGoogle && !String(formData.phone || '').trim())
      e.phone = 'Phone number is required.';
    if (!isPaymentValid())
      e.payment = 'Please complete your payment method — this is required.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      // Google path: the account already exists from /api/auth/google; we just
      // save the applicant's profile and payout method onto it.
      if (viaGoogle) {
        await updateUser({
          bio: formData.bio, instructor_title: formData.title,
          location: formData.location, website: formData.website,
          phone: formData.phone,
        });
        try {
          const token = sessionStorage.getItem('auth_token');
          if (token) {
            const payload = {
              ...paymentMethod,
              details: (isGhana && paymentMethod.method === 'momo')
                ? { ...paymentMethod.details, phone: normalizeGhPhone(paymentMethod.details?.phone) }
                : paymentMethod.details,
            };
            const saved = await fetch(`${API_BASE}/api/users/me/payment-method`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
              body: JSON.stringify(payload),
            });
            const savedData = await saved.json().catch(() => ({}));
            if (!saved.ok) throw new Error(savedData.error || 'Could not save your payout details.');
          } else {
            throw new Error('Your session is not ready. Please sign in again to save your payout details.');
          }
        } catch (saveError) {
          setErrors({ submit: saveError.message || 'Could not save your payout details. Please try again.' });
          return;
        }
        try { await refreshProfile(); } catch (_) {}
        // Paid instructor registration: route to checkout before the pending screen.
        try {
          const token = sessionStorage.getItem('auth_token');
          if (token) {
            const r = await fetch(`${API_BASE}/api/instructor/registration/status`, {
              headers: { Authorization: `Bearer ${token}` },
            });
            const st = await r.json();
            if (st && st.requires_payment) { navigate('/instructor/registration-payment'); return; }
          }
        } catch (_) { /* non-fatal */ }
        setDone(true);
        return;
      }

      // Step 1: create the account (signup)
      const result = await signup({
        ...locationState, ...formData, role: 'instructor',
        payment_method: paymentMethod.method,
        payment_details: paymentMethod.details,
        payment_country: payoutCountry,
      });
      // Payout details have already been validated and stored by the signup
      // endpoint, even if the applicant must verify their email first.
      if (result && result.needs_verification) {
        navigate('/verify-email', { state: { email: result.email || locationState.email } });
        return;
      }
      // The backend validates and stores payout details atomically with signup.
      // Paid instructor registration: send them to checkout before the pending screen.
      if (result && result.requires_registration_payment) {
        navigate('/instructor/registration-payment');
        return;
      }
      setDone(true);
    } catch (err) {
      setErrors({ submit: err.message || 'Registration failed. Please try again.' });
    } finally { setLoading(false); }
  };

  /* ── Success / pending screen ── */
  if (done) {
    return (
      <AuthCard view="instructor" onSwitch={() => navigate('/login')}>
        <div className="mx-auto flex w-full max-w-md flex-col items-center space-y-4 py-6 text-center">
          <div className="mb-1 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#16A34A] text-white shadow-lg shadow-[#16A34A]/25">
            <CheckCircle2 className="h-8 w-8" strokeWidth={2.5} />
          </div>
          <span className="rounded-full bg-amber-500/15 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-400">
            Pending Faculty Review
          </span>
          <h1 className="text-[21px] font-extrabold tracking-tight">Application Submitted!</h1>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Your instructor application has been received and is now under review. Please <strong className="text-foreground">allow up to 5 working days</strong> while our team reviews your professional profile and payout details.
            LearnAfrica may contact you using the phone number or email address you provided if more information is needed.
          </p>
          <div className="w-full space-y-2 rounded-2xl border border-border bg-card p-4 text-left">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-muted-foreground">Review Window</span>
              <strong>Up to 5 working days</strong>
            </div>
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-muted-foreground">Specialisation</span>
              <strong className="max-w-[60%] truncate text-right">{formData.title || 'Submitted'}</strong>
            </div>
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-muted-foreground">Payout Method</span>
              <strong>{paymentMethod.method === 'momo' ? 'Mobile Money' : 'Bank Transfer'}</strong>
            </div>
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-muted-foreground">Application Status</span>
              <strong className="text-[#16A34A] dark:text-[#22C55E]">Under review</strong>
            </div>
          </div>
          <Button onClick={() => navigate('/login')} className="h-12 w-full rounded-xl">Return to Sign In</Button>
        </div>
      </AuthCard>
    );
  }

  /* ── Form ── */
  return (
    <AuthCard view="instructor" onSwitch={() => navigate('/login')}>
      <div className="mx-auto w-full max-w-xl space-y-5">
        <div className="la-auth-sticky-nav space-y-3 border-b border-border/70 pb-3">
          <div className="flex items-center justify-between gap-2">
            <button type="button" onClick={() => window.history.state?.idx > 0 ? navigate(-1) : navigate('/signup?type=instructor')} aria-label="Back to identity and KYC"
              className="inline-flex h-8 w-8 -ml-1 items-center justify-center rounded-full text-foreground transition hover:bg-muted">
              <ArrowLeft className="h-5 w-5" />
            </button>
            <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-extrabold text-primary">
              STEP 2 OF 2 • PAYOUTS
            </span>
          </div>
          <div className="flex gap-1.5" aria-label="Step 2 of 2">
            <span className="h-1.5 flex-1 rounded-full bg-[#16A34A]" />
            <span className="h-1.5 flex-1 rounded-full bg-[#F59E0B]" />
          </div>
        </div>

        <div className="space-y-1">
          <h1 className="text-[18px] font-extrabold tracking-tight text-foreground">Instructor Profile &amp; Payouts</h1>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Configure your teaching specialisation and the account where your course earnings will be paid.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="title" required className="text-[11px] font-bold">Field / Specialisation</Label>
            <Input id="title" required value={formData.title}
              onChange={e => set('title', e.target.value)}
              placeholder="e.g. Professional Computing & Ethics"
              className="h-11 rounded-xl text-sm" />
            <p className="text-[10px] text-muted-foreground">This appears on your instructor profile and course pages.</p>
            {errors.title && <p className="text-xs font-medium text-destructive">{errors.title}</p>}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="bio" required className="text-[11px] font-bold">Professional Bio</Label>
              <span className={`shrink-0 text-[10px] font-bold tabular-nums ${bioIsValid ? 'text-[#16A34A] dark:text-[#22C55E]' : 'text-rose-500'}`}>
                {bioWordCount} / {BIO_MIN_WORDS} words min {bioIsValid ? '✓' : ''}
              </span>
            </div>
            <textarea id="bio" required rows={3} value={formData.bio}
              aria-invalid={!!errors.bio || (formData.bio.length > 0 && !bioIsValid)}
              aria-describedby="bio-guidance bio-counter bio-error"
              onChange={e => { set('bio', e.target.value); if (errors.bio) setErrors(p => ({ ...p, bio: '' })); }}
              placeholder="Write at least 20 words describing your teaching background..."
              className={`min-h-[88px] w-full rounded-xl border bg-background px-3 py-2 text-xs leading-relaxed outline-none focus:border-primary ${errors.bio || (formData.bio.length > 0 && !bioIsValid) ? 'border-destructive' : 'border-input'}`} />
            <p id="bio-guidance" className="text-[10px] leading-relaxed text-muted-foreground">
              Write about your experience, expertise, and teaching approach. A strong bio helps learners understand your background.
            </p>
            <span id="bio-counter" className="sr-only">{bioWordCount} of {BIO_MIN_WORDS} words</span>
            {errors.bio && <p id="bio-error" role="alert" className="text-xs font-medium text-destructive">{errors.bio}</p>}
            {!errors.bio && formData.bio.length > 0 && !bioIsValid && <p className="text-xs text-destructive">Add {BIO_MIN_WORDS - bioWordCount} more word(s) to meet the requirement.</p>}
          </div>

          {viaGoogle && (
            <div className="space-y-1.5">
              <Label htmlFor="phone" required className="text-[11px] font-bold">Phone Number</Label>
              <PhoneField id="phone" required value={formData.phone}
                onChange={e => set('phone', e.target.value)}
                error={errors.phone} placeholder="Enter your phone number" />
              {errors.phone && <p className="text-xs text-destructive">{errors.phone}</p>}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="website" className="text-[11px] font-bold">
              Portfolio / Website <span className="font-normal text-muted-foreground">(Optional)</span>
            </Label>
            <Input id="website" type="url" value={formData.website}
              onChange={e => set('website', e.target.value)}
              placeholder="https://yourportfolio.com" className="h-11 rounded-xl text-sm" />
          </div>

          <div className="space-y-2 rounded-2xl border border-border bg-card p-3.5">
            <p className="text-xs font-extrabold text-foreground">Payout Setup (Enrollment Earnings)</p>
            <p className="text-[10px] leading-relaxed text-muted-foreground">
              Required — this is where your course earnings will be sent. You can update it later from your profile.
            </p>
            <PaymentMethodForm
              value={paymentMethod}
              onChange={setPaymentMethod}
              showSaveButton={false}
              country={payoutCountry}
            />
            {errors.payment && <p className="text-xs font-bold text-destructive">{errors.payment}</p>}
          </div>

          {errors.submit && (
            <div role="alert" className="rounded-xl bg-destructive/10 p-3 text-center text-xs font-bold text-destructive">
              {errors.submit}
            </div>
          )}

          <Button type="submit" className="h-12 w-full rounded-xl" disabled={isLoading}>
            {isLoading
              ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Submitting application…</>
              : 'Submit Instructor Application'}
          </Button>
        </form>

        <p className="px-4 text-center text-[10px] italic leading-relaxed text-muted-foreground">
          By completing this registration, you agree to our Instructor Guidelines and Content Quality Standards.
        </p>
      </div>
    </AuthCard>
  );
}
