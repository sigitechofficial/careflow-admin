import type { InvoiceRunDetail } from '@/features/billing/api/invoice-runs.api'
import { toastApiError, toastSuccess, toastWarning } from '@/shared/lib/toast'

type CalculatedRun = Pick<InvoiceRunDetail, 'serviceUsers' | 'netTotal' | 'visitsNotOnRun' | 'cadenceExclusions'>

/** Shown instead of an invoice number until the run is approved (BL-4). */
export const DRAFT_INVOICE_NUMBER = 'Given on approval'

const visits = (n: number) => `${n} visit${n === 1 ? '' : 's'}`

/** Why visits in the period are not on the run (BL-3). Empty when nothing was left out. */
export function invoiceRunLeftOutReasons(run: CalculatedRun): string[] {
  const { waitingForApproval = 0, waitingOtherCadence = 0, onAnotherRun = 0 } = run.visitsNotOnRun ?? {}
  const otherCadence = run.cadenceExclusions?.count ?? 0
  const runKind = run.cadenceExclusions?.runCadence === 'MONTHLY' ? 'monthly' : 'weekly'
  const reasons: string[] = []
  if (waitingForApproval) {
    reasons.push(`${visits(waitingForApproval)} in this period still ${waitingForApproval === 1 ? 'needs' : 'need'} approving for invoice.`)
  }
  if (onAnotherRun) reasons.push(`${visits(onAnotherRun)} in this period ${onAnotherRun === 1 ? 'is' : 'are'} already on another invoice run.`)
  if (waitingOtherCadence) {
    reasons.push(
      `${visits(waitingOtherCadence)} waiting for approval ${waitingOtherCadence === 1 ? 'is' : 'are'} for people who are not invoiced ${runKind}, so ${waitingOtherCadence === 1 ? 'it goes' : 'they go'} on another run.`,
    )
  }
  if (otherCadence) {
    reasons.push(
      `${otherCadence} ${otherCadence === 1 ? 'person' : 'people'} with approved visits ${otherCadence === 1 ? 'is' : 'are'} not invoiced ${runKind}, so ${otherCadence === 1 ? 'is' : 'are'} not on this run.`,
    )
  }
  return reasons
}

/** What a finished calculation did, in words. */
export function describeInvoiceRunCalculation(run: CalculatedRun): { empty: boolean; title: string; description?: string } {
  const reasons = invoiceRunLeftOutReasons(run)
  if (run.serviceUsers === 0) {
    return {
      empty: true,
      title: 'Calculated: nothing to invoice for this period',
      description: reasons.length ? reasons.join(' ') : 'There are no approved visit times or agreed charges in this period.',
    }
  }
  return {
    empty: false,
    title: `Calculated: ${run.serviceUsers} service user${run.serviceUsers === 1 ? '' : 's'}, ${run.netTotal}`,
    description: reasons.join(' ') || undefined,
  }
}

/** Calculate always says what happened: who is on the run, or why it is empty, or why it failed. */
export async function withCalculationFeedback(action: Promise<CalculatedRun>): Promise<void> {
  try {
    const { empty, title, description } = describeInvoiceRunCalculation(await action)
    if (empty || description) toastWarning(title, description)
    else toastSuccess(title)
  } catch (e) {
    toastApiError(e, 'Could not calculate the run')
  }
}
