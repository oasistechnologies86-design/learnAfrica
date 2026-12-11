/**
 * InstructorProfileFields — the country-aware identity + location form.
 *
 * Shared by instructor signup and the "Complete Your Instructor Profile" page
 * so both collect exactly the same fields and enforce the same rules. Field
 * visibility follows the selected country (e.g. postal code only where it is
 * used, GhanaPost GPS only for Ghana). Where we have reliable subdivision data
 * we show a dropdown; otherwise a clearly-labelled free-text box — never an
 * invented list.
 */
import { BrandedSelect } from '@/components/common/BrandedSelect';
import { useEffect, useMemo, useState } from 'react'
import { IdCard, MapPin, Globe, Building2, AlertTriangle, Check } from 'lucide-react'
import { Input, Label } from '@/components/common/Input'
import { PhoneField } from '@/components/common/PhoneField'
import { cn } from '@/lib/utils'
import {
  idTypesFor, usesPostalCode, digitalAddressField, normalizeIdNumber,
} from '@/lib/countries'

const selectClass =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ' +
  'ring-offset-background focus-visible:outline-none focus-visible:ring-2 ' +
  'focus-visible:ring-ring focus-visible:ring-offset-2'

function FieldError({ children }) {
  if (!children) return null
  return <p className="text-sm text-destructive">{children}</p>
}

function Hint({ children }) {
  if (!children) return null
  return <p className="text-2xs text-muted-foreground">{children}</p>
}

export function InstructorProfileFields({
  value = {},
  onChange,
  config,
  requirements,
  errors = {},
  /** When true the identity block is read-only (country / ID already frozen). */
  lockIdentity = false,
  /** Show the address block (signup collects it on the completion page). */
  showAddress = true,
  showPhone = true,
  /** Optional controlled "re-enter ID" value so the parent can validate on submit. */
  idConfirm: idConfirmProp,
  onIdConfirmChange,
  authTemplate = false,
}) {
  const country = value.country || ''
  const idType = value.id_type || ''
  const [localConfirm, setLocalConfirm] = useState('')
  const idConfirm = idConfirmProp !== undefined ? idConfirmProp : localConfirm
  const setIdConfirm = onIdConfirmChange || setLocalConfirm

  const fieldGap = authTemplate ? 'space-y-1.5' : 'space-y-2'
  const iconPad = authTemplate ? '' : 'pl-10'

  const idTypes = useMemo(() => idTypesFor(config, country), [config, country])
  const postalRequired = usesPostalCode(config, country)
  const digital = digitalAddressField(config, country)
  const subdivisions = (requirements && requirements.subdivisions) || []
  const hasSubdivisions = subdivisions.length > 0

  // Keep the ID type valid for the country. When the country changes, clear the
  // identity fields so a Ghana Card number can never be carried into, say, a
  // passport field.
  useEffect(() => {
    if (!country) return
    if (idType && !idTypes.some((t) => t.value === idType)) {
      onChange({ id_type: idTypes[0]?.value || '', id_number: '' })
    }
  }, [country, idType, idTypes, onChange])

  const idNumber = value.id_number || ''
  const idMismatch = idConfirm.length > 0 &&
    normalizeIdNumber(country, idType, idConfirm) !== normalizeIdNumber(country, idType, idNumber)

  return (
    <div className={authTemplate ? "space-y-4" : "space-y-5"}>
      {/* ── Country ── */}
      <div className={fieldGap}>
        <Label htmlFor="country" required className={authTemplate ? "text-[11px] font-bold" : undefined}>Country</Label>
        <div className="relative">
          {!authTemplate && <Globe className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />}
          <BrandedSelect
            id="country"
            required
            value={country}
            disabled={lockIdentity}
            onChange={(e) => onChange({ country: e.target.value, id_type: '', id_number: '',
                                         region: '', city: '', postal_code: '', digital_address: '' })}
            aria-invalid={errors.country ? true : undefined}
            className={cn(selectClass, authTemplate && 'h-11 rounded-xl text-xs', iconPad, lockIdentity && 'opacity-70 cursor-not-allowed',
              errors.country && 'border-destructive focus-visible:ring-destructive')}
          >
            <option value="">Select your country…</option>
            {(config?.countries || []).map((c) => (
              <option key={c.code} value={c.code}>{c.name}</option>
            ))}
          </BrandedSelect>
        </div>
        {!authTemplate && (lockIdentity
          ? <Hint>Country is locked after you submit. Contact support if it needs changing.</Hint>
          : <Hint>Pick the country on your identity document.</Hint>)}
        <FieldError>{errors.country}</FieldError>
      </div>

      {/* ── Identification ── */}
      {country && (
        <>
          <div className={fieldGap}>
            <Label htmlFor="id_type" required className={authTemplate ? "text-[11px] font-bold" : undefined}>Identification type</Label>
            <div className="relative">
              {!authTemplate && <IdCard className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />}
              <BrandedSelect
                id="id_type"
                required
                value={idType}
                disabled={lockIdentity}
                onChange={(e) => onChange({ id_type: e.target.value, id_number: '' })}
                aria-invalid={errors.id_type ? true : undefined}
                className={cn(selectClass, authTemplate && 'h-11 rounded-xl text-xs', iconPad, lockIdentity && 'opacity-70 cursor-not-allowed',
                  errors.id_type && 'border-destructive focus-visible:ring-destructive')}
              >
                <option value="">Choose a document…</option>
                {idTypes.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </BrandedSelect>
            </div>
            <FieldError>{errors.id_type}</FieldError>
          </div>

          {idType && (
            <>
              <div className={fieldGap}>
                <Label htmlFor="id_number" required className={authTemplate ? "text-[11px] font-bold" : undefined}>Identification number</Label>
                <div className="relative">
                  {!authTemplate && <IdCard className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />}
                  <Input
                    id="id_number"
                    required
                    value={idNumber}
                    disabled={lockIdentity}
                    onChange={(e) => onChange({ id_number: e.target.value })}
                    onBlur={() => {
                      const n = normalizeIdNumber(country, idType, idNumber)
                      if (n && n !== idNumber) onChange({ id_number: n })
                    }}
                    placeholder={country === 'GH' && idType === 'ghana_card' ? 'GHA-123456789-0' : 'Enter the number on the document'}
                    invalid={!!errors.id_number}
                    className={cn(iconPad, authTemplate && 'h-11 rounded-xl text-xs', lockIdentity && 'opacity-70 cursor-not-allowed')}
                  />
                </div>
                <FieldError>{errors.id_number}</FieldError>
              </div>

              {!lockIdentity && (
                <div className={fieldGap}>
                  <Label htmlFor="id_confirm" required className={authTemplate ? "text-[11px] font-bold" : undefined}>Re-enter identification number</Label>
                  <div className="relative">
                    {!authTemplate && <Check className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />}
                    <Input
                      id="id_confirm"
                      required
                      value={idConfirm}
                      onChange={(e) => setIdConfirm(e.target.value)}
                      placeholder="Type it again to confirm"
                      className={cn(iconPad, authTemplate && 'h-11 rounded-xl text-xs', idMismatch && 'border-destructive focus-visible:ring-destructive')}
                    />
                  </div>
                  {idMismatch
                    ? <p className="text-sm text-destructive">The two numbers do not match. Please check and re-enter.</p>
                    : (!authTemplate && <Hint>Please double-check this number. It is locked after you submit and cannot be edited by you.</Hint>)}
                </div>
              )}

              {!authTemplate && (
              <div className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/10 p-3">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                <p className="text-2xs text-muted-foreground">
                  Your identity details are stored securely, shown only to authorised LearnAfrica
                  staff, and are never displayed on your public profile or course pages. Entering a
                  number here is not the same as it being independently verified.
                </p>
              </div>
              )}
            </>
          )}
        </>
      )}

      {showAddress && country && (
        <>
          {/* ── Location ── */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className={fieldGap}>
              <Label htmlFor="region" className={authTemplate ? "text-[11px] font-bold" : undefined}>{hasSubdivisions ? 'State / region' : 'Region (optional)'}</Label>
              {hasSubdivisions ? (
                <BrandedSelect
                  id="region"
                  value={value.region || ''}
                  onChange={(e) => onChange({ region: e.target.value })}
                  aria-invalid={errors.region ? true : undefined}
                  className={cn(selectClass, errors.region && 'border-destructive focus-visible:ring-destructive')}
                >
                  <option value="">Select…</option>
                  {subdivisions.map((s) => <option key={s.code} value={s.name}>{s.name}</option>)}
                </BrandedSelect>
              ) : (
                <Input id="region" value={value.region || ''}
                  onChange={(e) => onChange({ region: e.target.value })}
                  invalid={!!errors.region}
                  placeholder="Type your region" />
              )}
              {!authTemplate && !hasSubdivisions && <Hint>We do not have a verified list for this country, so please type it.</Hint>}
            </div>
            <div className={fieldGap}>
              <Label htmlFor="city" required className={authTemplate ? "text-[11px] font-bold" : undefined}>City / locality</Label>
              <div className="relative">
                {!authTemplate && <Building2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />}
                <Input id="city" required value={value.city || ''}
                  onChange={(e) => onChange({ city: e.target.value })}
                  invalid={!!errors.city}
                  placeholder="Type your city or town" className={cn(iconPad, authTemplate && 'h-11 rounded-xl text-xs')} />
              </div>
              <FieldError>{errors.city}</FieldError>
            </div>
            <div className={fieldGap}>
              <Label htmlFor="postal_code" required={postalRequired} className={authTemplate ? "text-[11px] font-bold" : undefined}>
                Postal code{postalRequired ? '' : ' (optional)'}
              </Label>
              <Input id="postal_code" value={value.postal_code || ''}
                onChange={(e) => onChange({ postal_code: e.target.value.toUpperCase() })}
                invalid={!!errors.postal_code}
                placeholder={postalRequired ? 'Required for this country' : 'If your country uses one'} />
              <FieldError>{errors.postal_code}</FieldError>
            </div>
          </div>

          {digital && (
            <div className={fieldGap}>
              <Label htmlFor="digital_address" required className={authTemplate ? "text-[11px] font-bold" : undefined}>{digital.label}</Label>
              <div className="relative">
                {!authTemplate && <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />}
                <Input id="digital_address" required={country === 'GH'} value={value.digital_address || ''}
                  onChange={(e) => onChange({ digital_address: e.target.value })}
                  invalid={!!errors.digital_address}
                  placeholder={digital.placeholder} className={cn(iconPad, authTemplate && 'h-11 rounded-xl text-xs')} />
              </div>
              {!authTemplate && <Hint>Enter your own digital address for this location.</Hint>}
            </div>
          )}

          {showPhone && (
            <div className={fieldGap}>
              <Label htmlFor="phone" required className={authTemplate ? "text-[11px] font-bold" : undefined}>Phone number</Label>
              <PhoneField id="phone" required value={value.phone || ''}
                onChange={(e) => onChange({ phone: e.target.value })}
                error={errors.phone}
                placeholder="Enter your phone number" />
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default InstructorProfileFields
