import type { SafeguardingRaiseRequirements } from '@/features/safeguarding/types/safeguarding.types'

/** Used until the setting has loaded, and if it can't be read: the strictest choice. */
export const DEFAULT_RAISE_REQUIREMENTS: SafeguardingRaiseRequirements = {
  rule: 'PERSON_CATEGORY_RISK',
  person: true,
  category: true,
  riskLevel: true,
}

/**
 * SG-2: what is still missing before a concern can be raised, in office wording
 * (Settings › Care policies › "Required fields when raising a safeguarding concern").
 * What the concern is is always required.
 */
export function missingRaiseFields(
  req: SafeguardingRaiseRequirements,
  form: { hasPerson: boolean; category: string; riskLevel: string; description: string },
): string[] {
  return [
    req.person && !form.hasPerson ? 'who the concern is about' : null,
    req.category && !form.category ? 'the category' : null,
    req.riskLevel && !form.riskLevel ? 'the risk level' : null,
    !form.description.trim() ? 'what the concern is' : null,
  ].filter((x): x is string => Boolean(x))
}
