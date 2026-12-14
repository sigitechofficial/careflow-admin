/** SU-1: future visits of a person who has stopped receiving care (Deceased, Discharged, Inactive). */
export type LeftCareImpact = {
  leftCare: boolean
  statusCode: string | null
  statusName: string | null
  /** First day whose visits would be cancelled (YYYY-MM-DD). */
  fromDate: string
  futureVisits: number
  truncated: boolean
  openPlans: number
  /** Settings › Care policies › "When a person stops receiving care". */
  rule: 'AUTO' | 'ASK' | 'LEAVE'
}

export type LeftCareResult = { fromDate: string; visitsCancelled: number; plansEnded: number }

/** What a status change did about the rota (only when it moved the person out of care). */
export type LeftCareOutcome = { applied: LeftCareResult | null; impact: LeftCareImpact | null }

function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`
}

/** Whether the office should be asked about the rota. */
export function leftCareNeedsAction(impact: LeftCareImpact | undefined | null): boolean {
  return Boolean(
    impact && impact.leftCare && impact.rule !== 'LEAVE' && (impact.futureVisits > 0 || impact.openPlans > 0),
  )
}

/** "3 future visits and 1 visit plan" (what is still on the rota). */
export function leftCareWhatRemains(impact: Pick<LeftCareImpact, 'futureVisits' | 'truncated' | 'openPlans'>): string {
  const visits = impact.futureVisits
    ? `${impact.truncated ? 'more than ' : ''}${plural(impact.futureVisits, 'future visit')}`
    : null
  const plans = impact.openPlans ? plural(impact.openPlans, 'visit plan') : null
  return [visits, plans].filter(Boolean).join(' and ')
}

/** Toast detail after a status change that cancelled visits automatically. */
export function leftCareAppliedMessage(result: LeftCareResult): string {
  if (!result.visitsCancelled && !result.plansEnded) return 'There were no future visits to cancel.'
  return `${plural(result.visitsCancelled, 'future visit')} cancelled (carers told) and ${plural(result.plansEnded, 'visit plan')} ended, from ${result.fromDate}.`
}
