import type { InvoiceRunDetail } from '@/features/billing/api/invoice-runs.api'
import { formatOrganisationIsoDate } from '@/shared/lib/organisation-display-format.store'

export function formatUkDate(iso: string): string {
  const [year, month, day] = iso.split('-')
  if (!year || !month || !day) return iso
  return formatOrganisationIsoDate(iso)
}

export function invoiceRunRef(
  invoiceRun: Pick<InvoiceRunDetail, 'periodEnd' | 'id'>,
  funderCode?: string | null,
): string {
  const end = invoiceRun.periodEnd.replace(/-/g, '')
  const suffix = funderCode?.trim() || invoiceRun.id.slice(0, 4).toUpperCase()
  return `INV-${end}-${suffix}`
}
