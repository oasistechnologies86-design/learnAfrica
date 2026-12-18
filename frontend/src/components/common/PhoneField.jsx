import { useEffect, useMemo, useRef, useState } from 'react'
import { BrandedSelect } from '@/components/common/BrandedSelect';
import { Phone } from 'lucide-react'
import { Input } from '@/components/common/Input'
import { cn } from '@/lib/utils'
import { API_BASE } from '@/lib/api'
import { COUNTRIES, DEFAULT_COUNTRY, countryByCode, sanitizePhoneInput } from '@/lib/payoutDetails'
import { fetchCountryConfig } from '@/lib/countries'

function countryFlag(code) {
  return String.fromCodePoint(...String(code || '').toUpperCase().split('').map(char => 127397 + char.charCodeAt(0)))
}

function parseForOptions(raw, options) {
  const value = sanitizePhoneInput(raw)
  if (!value) return { country: DEFAULT_COUNTRY, national: '' }
  if (value.startsWith('+')) {
    const digits = value.slice(1)
    const match = options
      .filter(option => digits.startsWith(String(option.dial || '').replace('+', '')))
      .sort((a, b) => b.dial.length - a.dial.length)[0]
    if (match) {
      let national = digits.slice(match.dial.length - 1)
      if (match.code === 'GH') national = national.replace(/^0+/, '')
      return { country: match.code, national }
    }
    return { country: DEFAULT_COUNTRY, national: digits }
  }
  return {
    country: DEFAULT_COUNTRY,
    national: value.replace(/^0+/, ''),
  }
}

/**
 * Country-aware phone input. Loads the full ISO country/dial-code list from
 * the backend's maintained phone dataset, with the original compact list as a
 * fallback when the country-config endpoint is unavailable.
 */
export function PhoneField({
  id,
  name = 'phone',
  value = '',
  onChange,
  disabled = false,
  required = false,
  className,
  selectClassName,
  inputClassName,
  controlHeightClass = 'h-10',
  stackOnMobile = false,
  joined = false,
  showPhoneIcon = true,
  placeholder = '244 123 456',
  error,
  helperText,
}) {
  const [countryOptions, setCountryOptions] = useState(COUNTRIES)
  const initial = useMemo(() => parseForOptions(value, countryOptions), [value, countryOptions])
  const [country, setCountry] = useState(initial.country)
  const [national, setNational] = useState(initial.national)
  const userCountry = useRef(null)
  const validationRequest = useRef(0)
  const [validationError, setValidationError] = useState('')

  useEffect(() => {
    let alive = true
    fetchCountryConfig()
      .then(config => {
        if (!alive || !Array.isArray(config?.countries)) return
        const full = config.countries
          .filter(item => item.code && item.dial)
          .map(item => ({
            code: item.code,
            name: item.name,
            dial: item.dial,
            flag: countryFlag(item.code),
          }))
        if (full.length) setCountryOptions(full)
      })
      .catch(() => {})
    return () => { alive = false }
  }, [])

  useEffect(() => {
    const parsed = parseForOptions(value, countryOptions)
    setNational(parsed.national)
    if (!parsed.national) {
      userCountry.current = null
      setCountry(parsed.country)
    } else if (userCountry.current) {
      setCountry(userCountry.current)
    } else {
      setCountry(parsed.country)
    }
  }, [value, countryOptions])

  const emit = (nextCountry, nextNational) => {
    const option = countryOptions.find(item => item.code === nextCountry) || countryByCode(nextCountry)
    let digits = String(nextNational || '').replace(/\D/g, '')
    // Ghana's trunk zero is omitted from the international E.164 value.
    if (nextCountry === 'GH') digits = digits.replace(/^0+/, '')
    onChange?.({ target: { name, value: digits ? option.dial + digits : '' } })
  }

  const onNationalChange = (event) => {
    validationRequest.current += 1
    setValidationError('')
    let digits = sanitizePhoneInput(event.target.value).replace(/^\+/, '').replace(/\D/g, '').slice(0, 15)
    if (country === 'GH') digits = digits.replace(/^0+/, '')
    setNational(digits)
    emit(country, digits)
  }

  const onCountryChange = (event) => {
    validationRequest.current += 1
    setValidationError('')
    const next = event.target.value
    userCountry.current = next
    setCountry(next)
    emit(next, national)
  }

  const validateNational = async () => {
    const digits = String(national || '').replace(/\D/g, '')
    if (!digits) { setValidationError(''); return }
    const requestId = ++validationRequest.current
    try {
      const response = await fetch(`${API_BASE}/api/validate-phone`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: digits, country }),
      })
      const result = await response.json().catch(() => ({}))
      if (requestId !== validationRequest.current) return
      setValidationError(response.ok && result.valid
        ? ''
        : (result.error || 'Enter a valid phone number for the selected country.'))
      if (response.ok && result.valid && result.e164) {
        onChange?.({ target: { name, value: result.e164 } })
      }
    } catch (_) {
      // The signup/profile API remains the authoritative validator if this
      // optional blur-time check is temporarily unreachable.
      if (requestId === validationRequest.current) setValidationError('')
    }
  }

  const inputError = (error || validationError) && 'border-destructive focus:ring-destructive'
  // Apply the same measured border-box height directly to both interactive controls.
  const controlHeightPx = controlHeightClass === 'h-11' ? 44 : 40
  const controlStyle = {
    height: `${controlHeightPx}px`,
    minHeight: `${controlHeightPx}px`,
    maxHeight: `${controlHeightPx}px`,
    boxSizing: 'border-box',
  }

  return (
    <div className={cn('space-y-2', className)}>
      <div className={cn("flex w-full min-w-0 items-stretch", joined ? "gap-0" : "gap-2", stackOnMobile && "flex-col sm:flex-row")}>
        <BrandedSelect
          aria-label="Country code"
          containerClassName={cn(controlHeightClass, stackOnMobile ? "w-full sm:w-1/3 sm:min-w-0 sm:max-w-none sm:flex-none" : "w-[42%] min-w-[7.25rem] max-w-44 flex-none", joined && "min-w-[6.5rem] max-w-36")}
          value={country}
          onChange={onCountryChange}
          disabled={disabled}
          triggerStyle={controlStyle}
          className={cn(
            cn('box-border h-10 w-full self-stretch rounded-lg border border-input bg-background px-2 text-sm leading-5 outline-none', controlHeightClass),
            'focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
            (error || validationError) && 'border-destructive focus-visible:ring-destructive',
            joined && 'rounded-r-none border-r-0',
            selectClassName
          )}
        >
          {countryOptions.map(option => (
            <option key={option.code} value={option.code}>{option.flag || countryFlag(option.code)} {option.dial} · {option.name}</option>
          ))}
        </BrandedSelect>
        <div className={cn("relative min-w-0 flex-1", controlHeightClass, stackOnMobile && "w-full sm:w-auto")}>
          {showPhoneIcon && <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />}
          <Input
            id={id}
            name={name}
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            value={national}
            onChange={onNationalChange}
            onBlur={validateNational}
            disabled={disabled}
            required={required}
            placeholder={country === 'GH' ? placeholder : 'Enter national number'}
            style={controlStyle}
            className={cn('box-border h-10 w-full min-w-0 self-stretch rounded-lg pl-10 leading-5', controlHeightClass, !showPhoneIcon && 'pl-3', joined && 'rounded-l-none', inputError, inputClassName)}
          />
        </div>
      </div>
      {(error || validationError)
        ? <p className="text-sm text-destructive">{error || validationError}</p>
        : helperText
          ? <p className="text-xs text-muted-foreground">{helperText}</p>
          : null}
    </div>
  )
}
