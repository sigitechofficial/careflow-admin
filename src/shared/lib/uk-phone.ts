/**
 * B6: the one UK phone rule for the admin forms (enquiry, referral, payer, service user, funding
 * contact). The API checks the same rule (careflow-api src/common/validators/uk-phone.validator.ts);
 * keep the two in step.
 *
 * Accepted: 10 or 11 digits starting 0 (01/02/03 landlines, 07 mobiles, 08/09 service numbers),
 * with or without spaces, dashes, dots or brackets, or +44 / 0044 instead of the leading 0
 * ("+44 (0) …" too). Empty means "no number".
 */
export const UK_PHONE_MESSAGE =
  'Enter a UK phone number, such as 01632 960123, 07700 900123 or +44 7700 900123'

/** Digits in UK national form (leading 0), or null when it is not a UK number. */
export function normaliseUkPhone(raw: string | null | undefined): string | null {
  if (raw == null) return null
  let s = String(raw).trim().replace(/[\s\-.()]/g, '')
  if (!s) return null
  if (s.startsWith('+44')) s = `0${s.slice(3)}`
  else if (s.startsWith('0044')) s = `0${s.slice(4)}`
  if (s.startsWith('00')) s = s.slice(1)
  return /^0[1-9]\d{8,9}$/.test(s) ? s : null
}

export function isUkPhone(raw: string | null | undefined): boolean {
  if (raw == null || !raw.trim()) return true
  return normaliseUkPhone(raw) !== null
}

/** The message to show under a phone field, or undefined when it is fine (or empty). */
export function ukPhoneError(raw: string | null | undefined): string | undefined {
  return isUkPhone(raw) ? undefined : UK_PHONE_MESSAGE
}

/** For a stored number shown on a record: says it needs correcting (B6: existing data is flagged, not changed). */
export function storedPhoneFlag(raw: string | null | undefined): string | null {
  return isUkPhone(raw) ? null : 'Not a valid UK phone number. Please correct it.'
}
