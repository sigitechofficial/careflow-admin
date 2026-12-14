import { ApiError } from '@/shared/api/api-client'

/**
 * M-6: a dose the server refused under the dose rules the carer app also follows: a time later
 * than now, outside the medicine's dates or after it was stopped, or a PRN dose too soon / over
 * its 24-hour maximum. `needsReason`: Settings › Care policies › "PRN minimum gap and daily
 * maximum" is "Allow with a reason", so it can be saved with a reason (marked for review).
 */
export type DoseRuleRefusal = { code: string; message: string; needsReason: boolean; minLength: number }

const DOSE_RULE_CODES = new Set([
  'DOSE_TIME_IN_FUTURE',
  'DOSE_BEFORE_MEDICINE_START',
  'DOSE_AFTER_MEDICINE_END',
  'MEDICATION_NOT_ACTIVE',
  'PRN_MAX_REACHED',
  'PRN_TOO_SOON',
  'PRN_OVERRIDE_REASON_REQUIRED',
])

export function doseRuleRefusal(e: unknown): DoseRuleRefusal | null {
  if (!(e instanceof ApiError) || !e.body || typeof e.body !== 'object') return null
  const body = e.body as Record<string, unknown>
  const code = typeof body.code === 'string' ? body.code : null
  if (!code || !DOSE_RULE_CODES.has(code)) return null
  return {
    code,
    message: typeof body.message === 'string' ? body.message : e.message,
    needsReason: code === 'PRN_OVERRIDE_REASON_REQUIRED',
    minLength: typeof body.minLength === 'number' ? body.minLength : 10,
  }
}
