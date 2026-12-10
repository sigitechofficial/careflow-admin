import { toastApiError, toastSuccess } from '@/shared/lib/toast'

/**
 * L5-M6-001/002: every invoice run action tells the user what happened: a success message, or the
 * server's refusal reason (e.g. why a run cannot be locked).
 */
export async function withRunFeedback<T>(action: Promise<T>, success: string, failure: string): Promise<T | undefined> {
  try {
    const result = await action
    toastSuccess(success)
    return result
  } catch (e) {
    toastApiError(e, failure)
    return undefined
  }
}
