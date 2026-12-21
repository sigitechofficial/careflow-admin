import { apiJson, type ApiEnvelope } from '@/shared/api/api-client'

/** M-2: a best-interests decision to give one medicine covertly. A review is a new decision. */
export type CovertAgreement = {
  id: string
  serviceUserMedicationId: string
  decisionDate: string
  reviewDate: string
  bestInterestsReason: string
  peopleInvolved: string
  prescriberName: string
  pharmacistName: string | null
  howGiven: string
  endedAt: string | null
  endedReason: string | null
  medication: { medicationName: string; strength: string | null }
}
export type CovertAgreementPayload = {
  medicationId: string
  decisionDate: string
  reviewDate: string
  bestInterestsReason: string
  peopleInvolved: string
  prescriberName: string
  pharmacistName?: string
  howGiven: string
}

/** M-2: medicines ordered from the pharmacy. */
export type MedicationOrder = {
  id: string
  medicationIds: string[]
  pharmacyName: string
  orderedOn: string
  dueOn: string
  notes: string | null
  receivedOn: string | null
  receivedNotes: string | null
  cancelledAt: string | null
  cancelReason: string | null
}
export type MedicationOrderPayload = {
  medicationIds: string[]
  pharmacyName: string
  orderedOn: string
  dueOn: string
  notes?: string
}

const get = async <T>(path: string): Promise<T> => (await apiJson<ApiEnvelope<T>>(path)).data
const post = async <T>(path: string, body: object): Promise<T> =>
  (await apiJson<ApiEnvelope<T>>(path, { method: 'POST', body: JSON.stringify(body) })).data

const covert = (su: string) => `/service-users/${su}/medication-covert-agreements`
export const listCovertAgreements = (su: string) => get<CovertAgreement[]>(covert(su))
export const createCovertAgreement = (su: string, body: CovertAgreementPayload) => post<CovertAgreement>(covert(su), body)
export const endCovertAgreement = (su: string, id: string, reason: string) =>
  post<CovertAgreement>(`${covert(su)}/${id}/end`, { reason })

const orders = (su: string) => `/service-users/${su}/medication-orders`
export const listMedicationOrders = (su: string) => get<MedicationOrder[]>(orders(su))
export const createMedicationOrder = (su: string, body: MedicationOrderPayload) => post<MedicationOrder>(orders(su), body)
export const receiveMedicationOrder = (su: string, id: string, body: { receivedOn: string; notes?: string }) =>
  post<MedicationOrder>(`${orders(su)}/${id}/receive`, body)
export const cancelMedicationOrder = (su: string, id: string, reason: string) =>
  post<MedicationOrder>(`${orders(su)}/${id}/cancel`, { reason })

/** A physical count of one medicine's stock, with the person who witnessed it. */
export const recordStockCount = (
  su: string,
  medicationId: string,
  body: { countedQuantity: number; reason: string; witnessName?: string },
) =>
  post<unknown>(`/service-users/${su}/medication-supply/${medicationId}/stock-movements`, {
    movement: 'COUNT_CORRECTION',
    ...body,
  })
