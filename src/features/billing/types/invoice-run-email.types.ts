/** RP-26: one bill-to recipient of a run's invoices (a service user and one payer). */
export type InvoiceRunEmailRecipient = {
  serviceUserId: string
  serviceUserName: string
  serviceUserNumber: string | null
  funderId: string | null
  funderName: string
  subtotal: string
  subtotalValue: number
  toEmail: string | null
  /** When this recipient was last emailed (from the EMAIL_SENT audit entries). */
  lastSentAt: string | null
  lastSentTo: string | null
}

export type InvoiceRunEmailRecipients = {
  runId: string
  status: string
  /** Invoices can be emailed once the run is locked. */
  canEmail: boolean
  /** A Locked run can be recorded as sent after the emails. */
  canMarkSent: boolean
  recipients: InvoiceRunEmailRecipient[]
}

export type EmailInvoiceRunResult = {
  sent: number
  skipped: number
  failed: number
  markedSent: boolean
  results: Array<{
    serviceUserId: string
    serviceUserName: string
    funderId: string | null
    funderName: string
    status: 'SENT' | 'SKIPPED' | 'FAILED'
    to: string | null
    message: string | null
  }>
}
