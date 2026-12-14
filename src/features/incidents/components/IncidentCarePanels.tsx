import * as React from 'react'
import { Link } from '@tanstack/react-router'
import { Download, ExternalLink, ImageIcon, Trash2, Upload, X } from 'lucide-react'
import { useAuthStore } from '@/features/auth/store'
import { recordTypeLabel, type BodyMapRecordTypeCode } from '@/features/service-users/body-map/catalog/record-types'
import { useServiceUserBodyMap } from '@/features/service-users/body-map/hooks/useBodyMap'
import { useCarePlanInstances } from '@/features/service-users/care-plans/hooks/useServiceUserCarePlanInstances'
import { useServiceUserMedications } from '@/features/service-users/hooks/useServiceUserMedications'
import { useServiceUsers } from '@/features/service-users/hooks/useServiceUsers'
import { useServiceUserVisitPlans } from '@/features/service-users/visit-plan/hooks'
import { Button } from '@/shared/ui/button'
import { Combobox, type ComboboxOption } from '@/shared/ui/combobox'
import { Input } from '@/shared/ui/input'
import { Textarea } from '@/shared/ui/form-field'
import { Badge } from '@/shared/ui/badge'
import { formatOrganisationDate, formatOrganisationDateTime } from '@/shared/lib/organisation-display-format.store'
import {
  useAddRelatedCareRecord,
  useDeleteIncidentAttachment,
  useDeleteRelatedCareRecord,
  useIncidentAttachments,
  useLinkRelatedIncident,
  useRelatedIncidents,
  useUnlinkRelatedIncident,
  useUpdateRelatedCareRecord,
  useUploadIncidentAttachment,
} from '@/features/incidents/hooks/useIncidentCare'
import {
  downloadIncidentAttachment,
  fetchIncidentAttachmentObjectUrl,
} from '@/features/incidents/api/incidents-care.api'
import {
  INCIDENT_RELATED_RECORD_TYPE_OPTIONS,
  INCIDENT_SEVERITY_BADGE,
  type IncidentAttachmentItem,
  type IncidentRelatedCareRecord,
  type IncidentRelatedRecordType,
} from '@/features/incidents/types'
import { toastApiError } from '@/shared/lib/toast'
import { createPortal } from 'react-dom'

const selectClass =
  'h-9 rounded-md border border-border bg-background px-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring'

/* ---------------- Related care records ---------------- */

const PICKABLE_RECORD_TYPES = new Set<IncidentRelatedRecordType>([
  'CARE_PLAN',
  'RISK_ASSESSMENT',
  'MEDICATION',
  'BODY_MAP',
  'VISIT',
])

type CareRecordOption = ComboboxOption & { formId?: string }

function recordTypeDisplayLabel(type: IncidentRelatedRecordType): string {
  return INCIDENT_RELATED_RECORD_TYPE_OPTIONS.find((o) => o.value === type)?.label ?? type
}

function CareRecordOpenLink({
  record,
  serviceUserId,
  carePlanFormId,
}: {
  record: IncidentRelatedCareRecord
  serviceUserId: string | null | undefined
  carePlanFormId?: string | null
}) {
  if (!record.externalId || !serviceUserId) return null

  if (record.recordType === 'CARE_PLAN' || record.recordType === 'RISK_ASSESSMENT') {
    if (carePlanFormId) {
      return (
        <Button size="sm" variant="outline" asChild>
          <Link
            to="/service-users/$serviceUserId/care-plan/forms/$formId"
            params={{ serviceUserId, formId: carePlanFormId }}
          >
            <ExternalLink className="mr-1 h-4 w-4" /> Open
          </Link>
        </Button>
      )
    }
    return (
      <Button size="sm" variant="outline" asChild>
        <Link to="/service-users/$serviceUserId/care-plan" params={{ serviceUserId }}>
          <ExternalLink className="mr-1 h-4 w-4" /> Open
        </Link>
      </Button>
    )
  }

  if (record.recordType === 'BODY_MAP') {
    return (
      <Button size="sm" variant="outline" asChild>
        <Link
          to="/service-users/$serviceUserId/body-map"
          params={{ serviceUserId }}
          search={{ recordId: record.externalId }}
        >
          <ExternalLink className="mr-1 h-4 w-4" /> Open
        </Link>
      </Button>
    )
  }

  if (record.recordType === 'MEDICATION') {
    return (
      <Button size="sm" variant="outline" asChild>
        <Link to="/service-users/$serviceUserId/medication" params={{ serviceUserId }}>
          <ExternalLink className="mr-1 h-4 w-4" /> Open
        </Link>
      </Button>
    )
  }

  if (record.recordType === 'VISIT') {
    return (
      <Button size="sm" variant="outline" asChild>
        <Link to="/service-users/$serviceUserId/visit-plan" params={{ serviceUserId }}>
          <ExternalLink className="mr-1 h-4 w-4" /> Open
        </Link>
      </Button>
    )
  }

  return null
}

export function IncidentCareRecordsPanel({
  incidentId,
  records,
  canManage,
  serviceUserId: incidentServiceUserId,
}: {
  incidentId: string
  records: IncidentRelatedCareRecord[]
  canManage: boolean
  serviceUserId?: string | null
}) {
  const add = useAddRelatedCareRecord(incidentId)
  const update = useUpdateRelatedCareRecord()
  const del = useDeleteRelatedCareRecord()
  const currentUser = useAuthStore((s) => s.user)
  const reviewerLabel =
    currentUser?.displayName ||
    [currentUser?.firstName, currentUser?.lastName].filter(Boolean).join(' ') ||
    currentUser?.email ||
    'Staff'

  const [open, setOpen] = React.useState(false)
  const [recordType, setRecordType] = React.useState<IncidentRelatedRecordType>('CARE_PLAN')
  const [pickedServiceUserId, setPickedServiceUserId] = React.useState('')
  const [suSearch, setSuSearch] = React.useState('')
  const [selectedRecordId, setSelectedRecordId] = React.useState('')
  const [freeTextLabel, setFreeTextLabel] = React.useState('')
  const [note, setNote] = React.useState('')

  const serviceUserId = incidentServiceUserId || pickedServiceUserId || ''
  const needsServiceUserPicker = !incidentServiceUserId
  const usesRecordPicker = PICKABLE_RECORD_TYPES.has(recordType)

  const linkedExternalIds = React.useMemo(
    () => new Set(records.map((r) => r.externalId).filter((id): id is string => Boolean(id))),
    [records],
  )

  const serviceUsersQuery = useServiceUsers(
    {
      limit: 50,
      search: suSearch || undefined,
    },
    needsServiceUserPicker && open && usesRecordPicker,
  )
  const carePlansQuery = useCarePlanInstances(
    serviceUserId,
    Boolean(serviceUserId) &&
      (recordType === 'CARE_PLAN' ||
        recordType === 'RISK_ASSESSMENT' ||
        records.some((r) => r.recordType === 'CARE_PLAN' || r.recordType === 'RISK_ASSESSMENT')),
  )
  const medicationsQuery = useServiceUserMedications(serviceUserId)
  const bodyMapQuery = useServiceUserBodyMap(serviceUserId, true, {
    enabled:
      Boolean(serviceUserId) &&
      (recordType === 'BODY_MAP' || records.some((r) => r.recordType === 'BODY_MAP')),
  })
  const visitPlansQuery = useServiceUserVisitPlans(serviceUserId)

  const carePlanFormByInstanceId = React.useMemo(() => {
    const map = new Map<string, string>()
    for (const row of carePlansQuery.data ?? []) {
      map.set(row.id, row.carePathwayFormId)
    }
    return map
  }, [carePlansQuery.data])

  const serviceUserOptions: ComboboxOption[] = React.useMemo(
    () =>
      (serviceUsersQuery.data?.rows ?? []).map((row) => ({
        value: row.id,
        label: [row.preferredName || row.firstName, row.lastName].filter(Boolean).join(' ') || 'Service user',
      })),
    [serviceUsersQuery.data],
  )

  const recordOptions: CareRecordOption[] = React.useMemo(() => {
    if (!serviceUserId || !usesRecordPicker) return []

    if (recordType === 'CARE_PLAN' || recordType === 'RISK_ASSESSMENT') {
      return (carePlansQuery.data ?? [])
        .filter((row) => !linkedExternalIds.has(row.id))
        .map((row) => ({
          value: row.id,
          label: row.formName?.trim() || 'Care Plan',
          description: row.displayStatus?.replace(/_/g, ' ').toLowerCase(),
          formId: row.carePathwayFormId,
        }))
    }

    if (recordType === 'MEDICATION') {
      return (medicationsQuery.data?.rows ?? [])
        .filter((row) => !linkedExternalIds.has(row.id))
        .map((row) => ({
          value: row.id,
          label: row.medicationName,
          description: row.medicationKind ?? undefined,
        }))
    }

    if (recordType === 'BODY_MAP') {
      return (bodyMapQuery.data?.records ?? [])
        .filter((row) => !linkedExternalIds.has(row.id))
        .map((row) => ({
          value: row.id,
          label:
            row.title?.trim() ||
            recordTypeLabel(row.recordType as BodyMapRecordTypeCode) ||
            'Body map record',
          description: row.status?.replace(/_/g, ' ').toLowerCase(),
        }))
    }

    if (recordType === 'VISIT') {
      return (visitPlansQuery.data ?? [])
        .filter((row) => !linkedExternalIds.has(row.id))
        .map((row) => ({
          value: row.id,
          label: `Visit plan (${row.status.toLowerCase()})`,
          description: row.effectiveFrom
            ? `From ${formatOrganisationDate(row.effectiveFrom)}`
            : undefined,
        }))
    }

    return []
  }, [
    serviceUserId,
    usesRecordPicker,
    recordType,
    carePlansQuery.data,
    medicationsQuery.data,
    bodyMapQuery.data,
    visitPlansQuery.data,
    linkedExternalIds,
  ])

  const recordsLoading =
    usesRecordPicker &&
    Boolean(serviceUserId) &&
    (((recordType === 'CARE_PLAN' || recordType === 'RISK_ASSESSMENT') && carePlansQuery.isFetching) ||
      (recordType === 'MEDICATION' && medicationsQuery.isFetching) ||
      (recordType === 'BODY_MAP' && bodyMapQuery.isFetching) ||
      (recordType === 'VISIT' && visitPlansQuery.isFetching))

  function resetForm() {
    setSelectedRecordId('')
    setFreeTextLabel('')
    setNote('')
    setSuSearch('')
  }

  function onRecordTypeChange(next: IncidentRelatedRecordType) {
    setRecordType(next)
    setSelectedRecordId('')
    setFreeTextLabel('')
  }

  function linkRecord() {
    if (usesRecordPicker) {
      if (!serviceUserId || !selectedRecordId) return
      const option = recordOptions.find((o) => o.value === selectedRecordId)
      if (!option) return
      add.mutate(
        {
          recordType,
          referenceLabel: option.label,
          externalId: selectedRecordId,
          note: note.trim() || undefined,
        },
        {
          onSuccess: () => {
            setOpen(false)
            resetForm()
          },
        },
      )
      return
    }

    if (!freeTextLabel.trim()) return
    add.mutate(
      {
        recordType,
        referenceLabel: freeTextLabel.trim(),
        note: note.trim() || undefined,
      },
      {
        onSuccess: () => {
          setOpen(false)
          resetForm()
        },
      },
    )
  }

  const canSubmit = usesRecordPicker
    ? Boolean(serviceUserId && selectedRecordId)
    : freeTextLabel.trim().length > 0

  return (
    <div className="space-y-3">
      {records.length === 0 ? (
        <p className="text-sm text-muted-foreground">No care records linked.</p>
      ) : (
        <ul className="space-y-2">
          {records.map((r) => (
            <li key={r.id} className="flex items-start justify-between gap-3 rounded-lg border border-border p-3">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-foreground">
                  {r.referenceLabel}
                  <Badge variant="muted" size="sm">{recordTypeDisplayLabel(r.recordType)}</Badge>
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <Badge variant={r.status === 'UPDATED' ? 'success' : 'warning'} size="sm">
                    {r.status === 'UPDATED' ? 'Updated' : 'Review required'}
                  </Badge>
                  {r.status === 'UPDATED' && r.updatedByLabel && (
                    <span className="text-xs text-muted-foreground">
                      by {r.updatedByLabel}
                      {r.resolvedAt ? ` · ${formatOrganisationDateTime(r.resolvedAt)}` : ''}
                    </span>
                  )}
                </div>
                {r.note && <p className="mt-1 text-xs text-muted-foreground">{r.note}</p>}
              </div>
              <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                <CareRecordOpenLink
                  record={r}
                  serviceUserId={serviceUserId || incidentServiceUserId}
                  carePlanFormId={
                    r.externalId ? carePlanFormByInstanceId.get(r.externalId) ?? null : null
                  }
                />
                {canManage && r.status !== 'UPDATED' && (
                  <Button
                    size="sm"
                    variant="outline"
                    loading={update.isPending}
                    onClick={() =>
                      update.mutate({
                        recordId: r.id,
                        input: { status: 'UPDATED', updatedByLabel: reviewerLabel },
                      })
                    }
                  >
                    Mark reviewed
                  </Button>
                )}
                {canManage && (
                  <Button size="sm" variant="ghost" aria-label="Remove link" onClick={() => del.mutate(r.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {canManage &&
        (open ? (
          <div className="space-y-2 rounded-lg border border-dashed border-border p-3">
            <div>
              <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">Record type</p>
              <select
                className={`${selectClass} w-full`}
                value={recordType}
                onChange={(e) => onRecordTypeChange(e.target.value as IncidentRelatedRecordType)}
                aria-label="Care record type"
              >
                {INCIDENT_RELATED_RECORD_TYPE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>

            {needsServiceUserPicker && usesRecordPicker && (
              <div>
                <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">Service user</p>
                <Combobox
                  value={pickedServiceUserId}
                  onChange={(id) => {
                    setPickedServiceUserId(id)
                    setSelectedRecordId('')
                  }}
                  options={serviceUserOptions}
                  onSearchChange={setSuSearch}
                  loading={serviceUsersQuery.isLoading}
                  placeholder="Select service user"
                  searchPlaceholder="Search service users…"
                  emptyText="No service users match."
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  This incident has no primary service user. Choose whose records to link.
                </p>
              </div>
            )}

            {usesRecordPicker ? (
              <div>
                <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">Record</p>
                <Combobox
                  value={selectedRecordId}
                  onChange={setSelectedRecordId}
                  options={recordOptions}
                  loading={Boolean(recordsLoading)}
                  placeholder={
                    serviceUserId ? 'Select a care record' : 'Select a service user first'
                  }
                  emptyText={
                    serviceUserId
                      ? 'No matching records found (or all already linked).'
                      : 'Select a service user first.'
                  }
                  disabled={!serviceUserId}
                />
              </div>
            ) : (
              <div>
                <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">Reference</p>
                <Input
                  placeholder="e.g. Behaviour support plan — review after fall"
                  value={freeTextLabel}
                  onChange={(e) => setFreeTextLabel(e.target.value)}
                />
              </div>
            )}

            <div>
              <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">Note (optional)</p>
              <Textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Why does this record need review?"
              />
            </div>

            <div className="flex gap-2">
              <Button size="sm" loading={add.isPending} disabled={!canSubmit} onClick={linkRecord}>
                Link record
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setOpen(false)
                  resetForm()
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
            Link care record
          </Button>
        ))}
    </div>
  )
}

/* ---------------- Related incidents ---------------- */
export function IncidentRelatedPanel({ incidentId, canManage }: { incidentId: string; canManage: boolean }) {
  const { data: links, isLoading } = useRelatedIncidents(incidentId)
  const link = useLinkRelatedIncident(incidentId)
  const unlink = useUnlinkRelatedIncident()
  const [open, setOpen] = React.useState(false)
  const [relatedId, setRelatedId] = React.useState('')

  return (
    <div className="space-y-3">
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : (links?.length ?? 0) === 0 ? (
        <p className="text-sm text-muted-foreground">No related incidents linked.</p>
      ) : (
        <ul className="space-y-2">
          {links!.map((l) => (
            <li key={l.linkId} className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
              <div>
                {l.restricted ? (
                  <p className="text-sm text-muted-foreground">Restricted incident (no access)</p>
                ) : (
                  <p className="flex items-center gap-1.5 text-sm">
                    <Link to="/incidents/$incidentId" params={{ incidentId: l.relatedIncidentId }} className="font-medium text-primary hover:underline">
                      {l.referenceNumber}
                    </Link>
                    <span className="text-muted-foreground">{l.categoryLabel}</span>
                    {l.severity && <Badge variant={INCIDENT_SEVERITY_BADGE[l.severity]} size="sm">{l.severity}</Badge>}
                  </p>
                )}
                {l.note && <p className="mt-0.5 text-xs text-muted-foreground">{l.note}</p>}
              </div>
              {canManage && (
                <Button size="sm" variant="ghost" aria-label="Unlink" onClick={() => unlink.mutate(l.linkId)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {canManage &&
        (open ? (
          <div className="space-y-2 rounded-lg border border-dashed border-border p-3">
            <Input placeholder="Related incident id (UUID)" value={relatedId} onChange={(e) => setRelatedId(e.target.value)} />
            <div className="flex gap-2">
              <Button size="sm" loading={link.isPending} disabled={!relatedId.trim()} onClick={() => link.mutate({ relatedIncidentId: relatedId.trim() }, { onSuccess: () => { setOpen(false); setRelatedId('') } })}>
                Link incident
              </Button>
              <Button size="sm" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            </div>
            <p className="text-xs text-muted-foreground">Paste the incident id from its detail page URL.</p>
          </div>
        ) : (
          <Button size="sm" variant="outline" onClick={() => setOpen(true)}>Link related incident</Button>
        ))}
    </div>
  )
}

/* ---------------- Attachments ---------------- */
function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}

function isImageAttachment(mimeType: string): boolean {
  return typeof mimeType === 'string' && mimeType.toLowerCase().startsWith('image/')
}

/**
 * Auth-fetched image thumbnail for an incident attachment. Loads the bytes with
 * the bearer token (the download endpoint is permission-checked, so a plain
 * <img src> would 401), shows a small preview, and calls onOpen when clicked.
 */
function AttachmentThumbnail({
  attachment,
  onOpen,
}: {
  attachment: IncidentAttachmentItem
  onOpen: (url: string) => void
}) {
  const [url, setUrl] = React.useState<string | null>(null)
  const [failed, setFailed] = React.useState(false)

  React.useEffect(() => {
    let active = true
    let objectUrl: string | null = null
    fetchIncidentAttachmentObjectUrl(attachment)
      .then((u) => {
        if (!active) {
          URL.revokeObjectURL(u)
          return
        }
        objectUrl = u
        setUrl(u)
      })
      .catch(() => active && setFailed(true))
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [attachment])

  if (failed) {
    return (
      <div className="flex h-14 w-14 flex-none items-center justify-center rounded-md border border-border bg-muted text-muted-foreground">
        <ImageIcon className="h-5 w-5" />
      </div>
    )
  }
  if (!url) {
    return <div className="h-14 w-14 flex-none animate-pulse rounded-md border border-border bg-muted" />
  }
  return (
    <button
      type="button"
      onClick={() => onOpen(url)}
      className="h-14 w-14 flex-none overflow-hidden rounded-md border border-border transition hover:opacity-80"
      title="Click to enlarge"
    >
      <img src={url} alt={attachment.originalName} className="h-full w-full object-cover" />
    </button>
  )
}

/** Full-screen preview overlay for an image attachment. */
function AttachmentLightbox({
  url,
  name,
  onClose,
}: {
  url: string
  name: string
  onClose: () => void
}) {
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // A7: rendered in the overlay layer (body), above the app's top bar, like the other dialogs.
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Preview of ${name}`}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close preview"
        className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
      >
        <X className="h-5 w-5" />
      </button>
      <img
        src={url}
        alt={name}
        className="max-h-[90vh] max-w-[90vw] rounded-lg object-contain shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      />
    </div>,
    document.body,
  )
}

export function IncidentAttachmentsPanel({ incidentId, canManage }: { incidentId: string; canManage: boolean }) {
  const { data: attachments, isLoading } = useIncidentAttachments(incidentId)
  const upload = useUploadIncidentAttachment(incidentId)
  const del = useDeleteIncidentAttachment()
  const fileRef = React.useRef<HTMLInputElement>(null)
  const [downloading, setDownloading] = React.useState<string | null>(null)
  const [preview, setPreview] = React.useState<{ url: string; name: string } | null>(null)

  async function handleDownload(a: IncidentAttachmentItem) {
    setDownloading(a.id)
    try {
      await downloadIncidentAttachment(a)
    } catch (e) {
      toastApiError(e)
    } finally {
      setDownloading(null)
    }
  }

  return (
    <div className="space-y-3">
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : (attachments?.length ?? 0) === 0 ? (
        <p className="text-sm text-muted-foreground">No attachments.</p>
      ) : (
        <ul className="space-y-2">
          {attachments!.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
              <div className="flex min-w-0 items-center gap-3">
                {isImageAttachment(a.mimeType) && (
                  <AttachmentThumbnail
                    attachment={a}
                    onOpen={(url) => setPreview({ url, name: a.originalName })}
                  />
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">{a.originalName}</p>
                  <p className="text-xs text-muted-foreground">
                    {a.category.replace(/_/g, ' ').toLowerCase()} · {formatBytes(a.fileSize)}
                  </p>
                  {a.caption && (
                    <p className="mt-0.5 text-xs italic text-muted-foreground">{a.caption}</p>
                  )}
                </div>
              </div>
              <div className="flex gap-1">
                <Button size="sm" variant="outline" loading={downloading === a.id} onClick={() => handleDownload(a)}>
                  <Download className="mr-1 h-4 w-4" /> Download
                </Button>
                {canManage && (
                  <Button size="sm" variant="ghost" aria-label="Remove attachment" onClick={() => del.mutate(a.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {canManage && (
        <>
          <input
            ref={fileRef}
            type="file"
            className="hidden"
            accept="image/jpeg,image/png,image/webp,image/heic,application/pdf"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) upload.mutate({ file, category: 'OTHER' })
              if (fileRef.current) fileRef.current.value = ''
            }}
          />
          <Button size="sm" variant="outline" loading={upload.isPending} onClick={() => fileRef.current?.click()}>
            <Upload className="mr-1 h-4 w-4" /> Upload attachment
          </Button>
        </>
      )}
      {preview && (
        <AttachmentLightbox
          url={preview.url}
          name={preview.name}
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  )
}
