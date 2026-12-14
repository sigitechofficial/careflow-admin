import { apiJson, type ApiEnvelope } from '@/shared/api/api-client'

/** One quoted visit priced two ways: as the quote did, and as billing does with the card's rules. */
export type QuoteBillingParityRow = {
  patternIndex: number
  label: string
  date: string
  weekday: string
  isBankHoliday: boolean
  carers: number
  minutes: number
  quoteAmount: string
  quoteRateReference: string
  billedAmount: string | null
  billedRule: string | null
  difference: string | null
  matches: boolean
}

export type QuoteBillingCard = {
  chargeCardId: string | null
  source: string
  payer: string | null
  name: string | null
  code: string | null
  fromThisQuote: boolean
  matches: boolean
  rows: QuoteBillingParityRow[]
}

export type QuoteBillingPayer = {
  payerKey: string
  payer: string
  quotedSplitPercent: string | null
  fundingId: string | null
  fundingStatus: string | null
  splitPercent: string | null
  matches: boolean
}

export type QuoteBillingAgreedCharge = {
  id: string
  kind: 'SETUP_FEE' | 'MILEAGE' | 'DISCOUNT' | 'OTHER'
  description: string
  frequency: 'ONE_OFF' | 'WEEKLY' | 'MONTHLY'
  amount: string | null
  percent: string | null
  status: string
  effectiveFrom: string | null
  effectiveTo?: string | null
  /** When a one-off was put on an approved invoice run (status INVOICED). */
  invoicedAt?: string | null
}

export type QuoteBillingSplitViolation = {
  from: string | null
  to: string | null
  fundingIds: string[]
  totalPercent: string
  linesWithoutSplit: string[]
  message: string
}

export type QuoteBillingCheck =
  | { status: 'NO_ACCEPTED_QUOTE' }
  | {
      status: 'NOT_CARRIED' | 'MATCHES' | 'DIFFERS'
      quotation: {
        enquiryId: string
        quotationId: string
        versionId: string
        quotationNumber: string
        versionNumber: number
        acceptedAt: string | null
        weeklyTotal: string
      }
      carriedOver: {
        id: string
        at: string
        invoiceBillingFrequency: string
        summary: {
          invoiceBillingFrequency?: { value: string; source: string }
          fundingNotCarried?: string | null
        } | null
      } | null
      multiCarerMode: 'COMBINED' | 'FIXED'
      ratesMatch: boolean
      payersMatch: boolean
      cards: QuoteBillingCard[]
      payers: QuoteBillingPayer[]
      agreedCharges: QuoteBillingAgreedCharge[]
      splitViolations: QuoteBillingSplitViolation[]
      issues: string[]
    }

/** "Billing matches quote": the accepted quote's prices and payers against what billing would use. */
export async function getQuoteBillingCheck(serviceUserId: string): Promise<QuoteBillingCheck> {
  const res = await apiJson<ApiEnvelope<QuoteBillingCheck>>(`/service-users/${serviceUserId}/quote-billing-check`)
  return res.data
}

/** Carry the accepted quote into billing; only what is missing is created. */
export async function applyAcceptedQuoteToBilling(serviceUserId: string): Promise<{ message: string }> {
  return apiJson<{ message: string }>(`/service-users/${serviceUserId}/quote-billing/apply`, {
    method: 'POST',
    body: JSON.stringify({}),
  })
}
