import { ApiError } from '@/shared/api/api-client'

/**
 * RP-12 / A4: a likely duplicate the server found when making a person (Add service user, or an
 * enquiry's initial assessment, pre-admission or conversion). Matches in the user's branches are
 * listed; matches in other branches are only counted.
 */
export type DuplicatePersonMatch = {
  id: string
  name: string
  /** yyyy-mm-dd */
  dateOfBirth: string | null
  postcode: string | null
  status: string | null
  /** A4: why it matched. NHS_NUMBER is a strong match even when the name or date of birth differs. */
  reasons?: Array<'NHS_NUMBER' | 'DATE_OF_BIRTH' | 'POSTCODE'>
  strong?: boolean
}

const REASON_LABEL = {
  NHS_NUMBER: 'Same NHS number',
  DATE_OF_BIRTH: 'Same name and date of birth',
  POSTCODE: 'Same name and postcode',
} as const

/** A4: "Same NHS number · Same name and date of birth", strongest first. */
export function duplicateMatchReason(m: DuplicatePersonMatch): string | null {
  const labels = (m.reasons ?? []).map(r => REASON_LABEL[r]).filter(Boolean)
  return labels.length ? labels.join(' · ') : null
}

export type DuplicatePersonRefusal = {
  matches: DuplicatePersonMatch[]
  otherBranchMatches: number
  message: string
  /**
   * SU-2: false when the NHS number matches and Care policies › Duplicate NHS numbers is "refuse":
   * there is no "create anyway" / "save anyway".
   */
  canConfirm: boolean
}

/** The server's DUPLICATE_SERVICE_USER refusal (409), or null for any other error. */
export function duplicatePersonRefusal(e: unknown): DuplicatePersonRefusal | null {
  if (!(e instanceof ApiError) || e.status !== 409 || !e.body || typeof e.body !== 'object') return null
  const b = e.body as { code?: unknown; matches?: unknown; otherBranchMatches?: unknown; message?: unknown; canConfirm?: unknown }
  if (b.code !== 'DUPLICATE_SERVICE_USER') return null
  return {
    matches: Array.isArray(b.matches) ? (b.matches as DuplicatePersonMatch[]) : [],
    otherBranchMatches: typeof b.otherBranchMatches === 'number' ? b.otherBranchMatches : 0,
    message: typeof b.message === 'string' ? b.message : 'A person with these details already exists.',
    canConfirm: b.canConfirm !== false,
  }
}
