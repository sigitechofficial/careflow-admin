import { ApiError } from '@/shared/api/api-client'
import {
  warningsFromAllocateError,
  type AllocationWarning,
} from '@/features/scheduling/utils/allocate-job-warnings.util'

/**
 * SV-1: what the rota's allocation checks said about the carer at the special visit's time
 * (nothing was saved). `canForce`: every warning may be overridden with "Add anyway"; a rule set
 * to "Don't allow", a double booking, a blocked carer or a compliance block can't be.
 */
export type SpecialVisitCheckResult = {
  message: string
  warnings: AllocationWarning[]
  canForce: boolean
}

export function checkResultFromError(e: unknown): SpecialVisitCheckResult | null {
  const warnings = warningsFromAllocateError(e)
  if (!warnings.length || !(e instanceof ApiError)) return null
  const body = (e.body ?? {}) as Record<string, unknown>
  return {
    message: typeof body.message === 'string' ? body.message : e.message,
    warnings,
    canForce: body.requiresConfirmation === true && !warnings.some(w => w.hardBlock),
  }
}
