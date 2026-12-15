import * as React from 'react'
import { useAuthStore } from '@/features/auth/store'
import { Button } from '@/shared/ui/button'
import { Combobox } from '@/shared/ui/combobox'
import { FormField, Textarea } from '@/shared/ui/form-field'
import { Input } from '@/shared/ui/input'
import { Checkbox } from '@/shared/ui/toggle-controls'
import { RichTextEditor } from '@/shared/ui/rich-text-editor'
import {
  PolicyApplicabilityEditor,
  validateApplicability,
} from '@/features/policies/components/PolicyApplicabilityEditor'
import { PolicyAudienceEditor } from '@/features/policies/components/PolicyAudienceEditor'
import { PolicyDocumentUploader } from '@/features/policies/components/PolicyDocumentUploader'
import { PolicyLinksEditor } from '@/features/policies/components/PolicyLinksEditor'
import { PolicyTagPicker } from '@/features/policies/components/PolicyTagPicker'
import { PolicyKeyPointsEditor, keyPointsPayload } from '@/features/policies/components/PolicyKeyPointsEditor'
import { usePolicyCategories, usePolicyTags } from '@/features/policies/hooks/usePolicies'
import { usePolicyLookups } from '@/features/policies/hooks/usePolicyLookups'
import {
  buildPolicyContent,
  editorHtmlFromVersion,
  isBlankPolicyHtml,
  isPolicyTiptapDoc,
} from '@/features/policies/policy-content'
import { cn } from '@/shared/lib/utils'
import type {
  PolicyApplicabilityInput,
  PolicyAudienceInput,
  PolicyDocument,
  PolicyDocumentType,
  PolicyLinkInput,
  PolicyVersion,
  PolicyWriteInput,
} from '@/features/policies/types/policy.types'
import { POLICY_DOCUMENT_TYPE_OPTIONS } from '@/features/policies/types/policy.types'
import { POLICY_PATHS } from '@/features/policies/policy-routes'
import { PolicySectionNav, type PolicySectionLink } from '@/features/policies/components/PolicySectionNav'

import { DateInput } from '@/shared/ui/date-time-input'
export type PolicyContentMode = 'EDITOR' | 'UPLOAD'

export type PolicyFormValues = {
  title: string
  reference: string
  documentType: PolicyDocumentType
  primaryCategoryId: string
  description: string
  ownerId: string
  reviewerId: string
  approverId: string
  effectiveDate: string
  reviewDate: string
  /** Staff must read and acknowledge this policy (within 14 days of each new version). */
  acknowledgementRequired: boolean
  contentMode: PolicyContentMode
  contentHtml: string
  contentJson: Record<string, unknown> | null
  /** Key points for staff (shown first in the carer app). */
  keyPointsIntro: string
  keyPoints: string[]
  uploadedFile: { fileName: string; mimeType: string; fileSize: number } | null
  pendingFileName: string
  tagIds: string[]
  applicability: PolicyApplicabilityInput[]
  audiences: PolicyAudienceInput[]
  /** "All employees" is unticked: at least one role, job title, work area or location must be chosen. Not saved. */
  audienceSpecific?: boolean
  links: PolicyLinkInput[]
}

export function emptyPolicyForm(userId: string, organisationWide: boolean): PolicyFormValues {
  return {
    title: '',
    reference: '',
    documentType: 'POLICY',
    primaryCategoryId: '',
    description: '',
    ownerId: userId,
    reviewerId: '',
    approverId: '',
    effectiveDate: '',
    reviewDate: '',
    acknowledgementRequired: false,
    contentMode: 'EDITOR',
    contentHtml: '',
    contentJson: null,
    keyPointsIntro: '',
    keyPoints: [],
    uploadedFile: null,
    pendingFileName: '',
    tagIds: [],
    applicability: organisationWide ? [{ organisationWide: true }] : [{ organisationWide: false }],
    audiences: [],
    links: [],
  }
}

export function formFromPolicy(document: PolicyDocument, version: PolicyVersion | null, userId: string): PolicyFormValues {
  const current = version ?? document.currentVersion
  const uploaded =
    current?.hasDocument && current.fileName
      ? { fileName: current.fileName, mimeType: current.mimeType ?? '', fileSize: current.fileSize ?? 0 }
      : null
  return {
    title: document.title,
    reference: document.reference,
    documentType: document.documentType,
    primaryCategoryId: document.primaryCategoryId,
    description: document.description ?? '',
    ownerId: document.ownerId ?? userId,
    reviewerId: document.reviewerId ?? '',
    approverId: document.approverId ?? '',
    effectiveDate: current?.effectiveDate ?? '',
    reviewDate: current?.reviewDate ?? '',
    acknowledgementRequired: current?.acknowledgementRequired ?? false,
    contentMode: uploaded ? 'UPLOAD' : 'EDITOR',
    contentHtml: editorHtmlFromVersion(current?.contentJson, current?.contentHtml),
    contentJson: isPolicyTiptapDoc(current?.contentJson) ? current.contentJson.doc : null,
    keyPointsIntro: current?.keyPoints?.intro ?? '',
    keyPoints: current?.keyPoints?.points ?? [],
    uploadedFile: uploaded,
    pendingFileName: '',
    tagIds: document.tags.map(tag => tag.id),
    applicability: (current?.applicability ?? []).map(row => ({
      organisationWide: row.organisationWide,
      ...(row.locationId ? { locationId: row.locationId } : {}),
      ...(row.serviceTypeCode ? { serviceTypeCode: row.serviceTypeCode } : {}),
    })),
    audiences: (current?.audiences ?? []).map(row => ({
      targetType: row.targetType,
      ...(row.roleId ? { roleId: row.roleId } : {}),
      ...(row.jobTitleId ? { jobTitleId: row.jobTitleId } : {}),
      ...(row.workAreaId ? { workAreaId: row.workAreaId } : {}),
      ...(row.locationId ? { locationId: row.locationId } : {}),
    })),
    links: (current?.links ?? []).map(row => ({
      moduleType: row.moduleType,
      scope: row.scope,
      ...(row.recordId ? { recordId: row.recordId } : {}),
      ...(row.sectionKey ? { sectionKey: row.sectionKey } : {}),
      ...(row.label ? { label: row.label } : {}),
    })),
  }
}

export function policyFormToWriteInput(values: PolicyFormValues): PolicyWriteInput {
  const content = buildPolicyContent(values.contentHtml, values.contentJson)
  const applicability = values.applicability.filter(
    row => row.organisationWide || Boolean(row.locationId) || Boolean(row.serviceTypeCode),
  )
  const audiences = values.audiences.filter(row => {
    if (row.targetType === 'ALL_EMPLOYEES') return true
    if (row.targetType === 'ROLE') return Boolean(row.roleId)
    if (row.targetType === 'JOB_TITLE') return Boolean(row.jobTitleId)
    if (row.targetType === 'WORK_AREA') return Boolean(row.workAreaId)
    if (row.targetType === 'LOCATION') return Boolean(row.locationId)
    return false
  })
  const links = values.links.filter(row => {
    if (row.scope === 'MODULE') return true
    if (row.scope === 'SECTION') return Boolean(row.sectionKey?.trim())
    return Boolean(row.recordId)
  })
  const payload: PolicyWriteInput = {
    title: values.title.trim(),
    reference: values.reference.trim(),
    documentType: values.documentType,
    primaryCategoryId: values.primaryCategoryId,
    source: values.contentMode,
    acknowledgementRequired: values.acknowledgementRequired,
    keyPoints: keyPointsPayload(values.keyPointsIntro, values.keyPoints),
  }
  if (values.description.trim()) payload.description = values.description.trim()
  if (values.ownerId) payload.ownerId = values.ownerId
  if (values.reviewerId) payload.reviewerId = values.reviewerId
  if (values.approverId) payload.approverId = values.approverId
  if (values.effectiveDate) payload.effectiveDate = values.effectiveDate
  if (values.reviewDate) payload.reviewDate = values.reviewDate
  if (values.tagIds.length) payload.tagIds = values.tagIds
  if (applicability.length) payload.applicability = applicability
  if (audiences.length) payload.audiences = audiences
  if (links.length) payload.links = links
  if (values.contentMode === 'EDITOR' && !isBlankPolicyHtml(content.contentHtml)) {
    payload.contentJson = content.contentJson
    payload.contentHtml = content.contentHtml
  }
  return payload
}

type Props = {
  values: PolicyFormValues
  onChange: (values: PolicyFormValues) => void
  onSubmit: () => void
  submitLabel: string
  pending?: boolean
  readOnly?: boolean
  errors?: Partial<Record<keyof PolicyFormValues, string>>
  /** When false, Save draft stays disabled (no change to persist). Defaults to true. */
  hasChanges?: boolean
  pendingFile?: File | null
  onPendingFileChange?: (file: File | null) => void
  uploadStatus?: 'idle' | 'uploading' | 'success' | 'error'
  uploadProgress?: number
  uploadError?: string | null
  onRemoveUploaded?: () => void
  removingDocument?: boolean
}

/** The parts of the policy form, in page order, for the tabs at the top. */
const POLICY_FORM_SECTIONS: PolicySectionLink[] = [
  { id: 'policy-form-summary', label: 'Summary' },
  { id: 'policy-form-tags', label: 'Tags' },
  { id: 'policy-form-content', label: 'Content' },
  { id: 'policy-form-applicability', label: 'Applicability' },
  { id: 'policy-form-audience', label: 'Audience' },
  { id: 'policy-form-acknowledgement', label: 'Staff acknowledgement' },
  { id: 'policy-form-links', label: 'CareFlow links' },
]

export function PolicyForm({
  values,
  onChange,
  onSubmit,
  submitLabel,
  pending,
  readOnly,
  errors,
  hasChanges = true,
  pendingFile = null,
  onPendingFileChange,
  uploadStatus = 'idle',
  uploadProgress = 0,
  uploadError = null,
  onRemoveUploaded,
  removingDocument,
}: Props) {
  const user = useAuthStore(s => s.user)
  const categoriesQuery = usePolicyCategories({ limit: 100, isActive: true })
  const lookups = usePolicyLookups()
  const categories = categoriesQuery.data?.rows ?? []
  // Same query as PolicyTagPicker (shared cache): only to know when the tag list is ready.
  const tagsQuery = usePolicyTags({ limit: 100, isActive: true })
  /**
   * The categories, tags and audience lists (branches, roles, job titles...) must be loaded before
   * saving, so a policy is never saved with choices that were not on screen yet. A list that failed
   * says so and offers a retry, instead of "No categories yet".
   */
  const listsLoading = categoriesQuery.isLoading || tagsQuery.isLoading || lookups.isLoading
  const listsFailed = categoriesQuery.isError || tagsQuery.isError
  const patch = (partial: Partial<PolicyFormValues>) => onChange({ ...values, ...partial })

  return (
    <form
      className="space-y-8"
      noValidate
      onSubmit={e => {
        e.preventDefault()
        // Enter in a field submits too: not before the lists are there.
        if (listsLoading || listsFailed) return
        onSubmit()
      }}
      data-testid="policy-form"
    >
      <PolicySectionNav sections={POLICY_FORM_SECTIONS} testId="policy-form-section-nav" />

      {/* Summary first: title, owner, dates and tags, then the policy itself. */}
      <section id="policy-form-summary" className="scroll-mt-14 space-y-4">
        <h2 className="text-base font-semibold">Basic information</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <FormField label="Policy title" required htmlFor="policy-title" error={errors?.title}>
            <Input
              id="policy-title"
              value={values.title}
              onChange={e => patch({ title: e.target.value })}
              disabled={readOnly}
            />
          </FormField>
          <FormField label="Reference" required htmlFor="policy-reference" error={errors?.reference}>
            <Input
              id="policy-reference"
              value={values.reference}
              onChange={e => patch({ reference: e.target.value })}
              disabled={readOnly}
            />
          </FormField>
          <FormField label="Document type" required htmlFor="policy-document-type">
            <Combobox
              id="policy-document-type"
              value={values.documentType}
              onChange={v => patch({ documentType: v as PolicyDocumentType })}
              options={POLICY_DOCUMENT_TYPE_OPTIONS.map(o => ({ value: o.value, label: o.label }))}
              allowDeselect={false}
              disabled={readOnly}
            />
          </FormField>
          <FormField label="Category" required htmlFor="policy-category" error={errors?.primaryCategoryId}>
            <Combobox
              id="policy-category"
              value={values.primaryCategoryId}
              onChange={v => patch({ primaryCategoryId: v })}
              options={categories.map(c => ({ value: c.id, label: c.name }))}
              placeholder={
                categoriesQuery.isLoading
                  ? 'Loading categories…'
                  : categoriesQuery.isError
                    ? 'Could not load categories'
                  : categories.length === 0
                    ? 'No categories yet'
                    : 'Select category'
              }
              loading={categoriesQuery.isLoading}
              disabled={readOnly}
              emptyText="No categories found. Create one on the Categories page."
            />
            {!categoriesQuery.isLoading && categories.length === 0 ? (
              <p className="text-sm text-destructive" role="alert" data-testid="policy-category-empty">
                Create a category on the{' '}
                <a className="underline" href={POLICY_PATHS.categories}>
                  Categories
                </a>{' '}
                page before saving a draft. Searching here does not create a category.
              </p>
            ) : null}
          </FormField>
        </div>
        <FormField label="Description" htmlFor="policy-description">
          <Textarea
            id="policy-description"
            value={values.description}
            onChange={e => patch({ description: e.target.value })}
            rows={3}
            disabled={readOnly}
          />
        </FormField>
        <div className="grid gap-4 md:grid-cols-3">
          <FormField label="Owner" htmlFor="policy-owner">
            <Input
              id="policy-owner"
              value={values.ownerId && values.ownerId === user?.id ? (user?.displayName ?? 'You') : values.ownerId ? 'Assigned owner' : (user?.displayName ?? 'You')}
              disabled
              readOnly
            />
          </FormField>
          <FormField label="Reviewer" htmlFor="policy-reviewer">
            <Combobox
              id="policy-reviewer"
              value={values.reviewerId}
              onChange={v => patch({ reviewerId: v })}
              options={[
                { value: '', label: 'Not assigned' },
                ...(user ? [{ value: user.id, label: user.displayName }] : []),
              ]}
              disabled={readOnly}
            />
          </FormField>
          <FormField label="Approver" htmlFor="policy-approver">
            <Combobox
              id="policy-approver"
              value={values.approverId}
              onChange={v => patch({ approverId: v })}
              options={[
                { value: '', label: 'Not assigned' },
                ...(user ? [{ value: user.id, label: user.displayName }] : []),
              ]}
              disabled={readOnly}
            />
          </FormField>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <FormField label="Effective date" htmlFor="policy-effective">
            <DateInput
              id="policy-effective"
             
              value={values.effectiveDate}
              onChange={e => patch({ effectiveDate: e.target.value })}
              disabled={readOnly}
            />
          </FormField>
          <FormField label="Review date" htmlFor="policy-review">
            <DateInput
              id="policy-review"
             
              value={values.reviewDate}
              onChange={e => patch({ reviewDate: e.target.value })}
              disabled={readOnly}
            />
          </FormField>
        </div>
      </section>

      <section id="policy-form-tags" className="scroll-mt-14 space-y-3">
        <h2 className="text-base font-semibold">Tags</h2>
        <PolicyTagPicker value={values.tagIds} onChange={tagIds => patch({ tagIds })} disabled={readOnly} />
      </section>

      <section id="policy-form-content" className="scroll-mt-14 space-y-4" data-testid="policy-content-source">
        <div>
          <h2 className="text-base font-semibold">Policy content</h2>
          <p className="mt-1 text-sm text-muted-foreground">How would you like to add this policy?</p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <button
            type="button"
            disabled={readOnly}
            data-testid="policy-source-editor"
            aria-pressed={values.contentMode === 'EDITOR'}
            onClick={() => patch({ contentMode: 'EDITOR' })}
            className={cn(
              'rounded-lg border p-4 text-left',
              values.contentMode === 'EDITOR' ? 'border-primary bg-muted/30' : 'border-border',
              readOnly && 'opacity-70',
            )}
          >
            <p className="text-sm font-medium">Write policy</p>
            <p className="mt-1 text-xs text-muted-foreground">Create and format the policy inside CareFlow.</p>
          </button>
          <button
            type="button"
            disabled={readOnly}
            data-testid="policy-source-upload"
            aria-pressed={values.contentMode === 'UPLOAD'}
            onClick={() => patch({ contentMode: 'UPLOAD' })}
            className={cn(
              'rounded-lg border p-4 text-left',
              values.contentMode === 'UPLOAD' ? 'border-primary bg-muted/30' : 'border-border',
              readOnly && 'opacity-70',
            )}
          >
            <p className="text-sm font-medium">Upload document</p>
            <p className="mt-1 text-xs text-muted-foreground">Upload an existing PDF or Word policy.</p>
          </button>
        </div>
        <PolicyKeyPointsEditor
          intro={values.keyPointsIntro}
          points={values.keyPoints}
          disabled={readOnly}
          onChange={next => patch({ keyPointsIntro: next.intro, keyPoints: next.points })}
        />
        {values.contentMode === 'EDITOR' ? (
          <FormField label="Policy text" htmlFor="policy-content" error={errors?.contentHtml}>
            <div data-testid="policy-rich-text-editor">
              <RichTextEditor
                value={values.contentHtml}
                placeholder="Write the policy…"
                disabled={readOnly}
                minHeight={280}
                contentClassName="policy-doc"
                onChange={(html, json) => patch({ contentHtml: html, contentJson: json ?? values.contentJson })}
              />
            </div>
          </FormField>
        ) : (
          <FormField label="Source document" error={errors?.contentHtml}>
            <PolicyDocumentUploader
              uploaded={values.uploadedFile}
              pendingFile={pendingFile}
              status={uploadStatus === 'idle' && (pendingFile || values.uploadedFile) ? 'success' : uploadStatus}
              progress={uploadProgress}
              error={uploadError}
              disabled={readOnly}
              onSelectFile={file => {
                onPendingFileChange?.(file)
                patch({ pendingFileName: file.name })
              }}
              onClearPending={() => {
                onPendingFileChange?.(null)
                patch({ pendingFileName: '', uploadedFile: values.uploadedFile })
              }}
              onRemoveUploaded={() => {
                onPendingFileChange?.(null)
                patch({ pendingFileName: '', uploadedFile: null })
                onRemoveUploaded?.()
              }}
              removing={removingDocument}
            />
          </FormField>
        )}
      </section>

      <div id="policy-form-applicability" className="scroll-mt-14">
        <PolicyApplicabilityEditor
          value={values.applicability}
          onChange={applicability => patch({ applicability })}
          disabled={readOnly}
          locations={lookups.locations}
          careTypes={lookups.careTypes}
          locationRestricted={lookups.isLocationRestricted}
          error={errors?.applicability}
        />
      </div>

      <div id="policy-form-audience" className="scroll-mt-14">
        <PolicyAudienceEditor
          value={values.audiences}
          onChange={(audiences, specific) => patch({ audiences, audienceSpecific: specific || undefined })}
          disabled={readOnly}
          roles={[
            ...lookups.roles,
            // A role that is not a staff group (e.g. Super Admin) still shows if this policy already uses it, so it can be removed.
            ...(lookups.allRoles ?? []).filter(
              role => !role.staff && values.audiences.some(row => row.targetType === 'ROLE' && row.roleId === role.id),
            ),
          ]}
          jobTitles={lookups.jobTitles}
          workAreas={lookups.workAreas}
          locations={lookups.locations}
          error={errors?.audiences}
        />
      </div>

      <section id="policy-form-acknowledgement" className="scroll-mt-14 space-y-3" data-testid="policy-acknowledgement-setting">
        <div>
          <h2 className="text-base font-semibold">Staff acknowledgement</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Staff in the audience above must read and acknowledge each new version within 14 days. Minor
            versions do not need acknowledging again.
          </p>
        </div>
        <label htmlFor="policy-acknowledgement-required" className="flex items-start gap-3 text-sm">
          <Checkbox
            id="policy-acknowledgement-required"
            className="mt-0.5"
            checked={values.acknowledgementRequired}
            onCheckedChange={checked => patch({ acknowledgementRequired: checked === true })}
            disabled={readOnly}
          />
          <span>Staff must read and acknowledge this policy</span>
        </label>
      </section>

      <div id="policy-form-links" className="scroll-mt-14">
        <PolicyLinksEditor
          value={values.links}
          onChange={links => patch({ links })}
          disabled={readOnly}
        />
      </div>

      {!readOnly ? (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {listsFailed ? (
            <p className="text-sm text-destructive" role="alert" data-testid="policy-lists-failed">
              The categories or tags could not be loaded.{' '}
              <button
                type="button"
                className="font-medium underline underline-offset-2"
                onClick={() => {
                  if (categoriesQuery.isError) void categoriesQuery.refetch()
                  if (tagsQuery.isError) void tagsQuery.refetch()
                }}
              >
                Try again
              </button>
            </p>
          ) : listsLoading ? (
            <p className="text-sm text-muted-foreground" data-testid="policy-lists-loading">
              Loading the lists for this form…
            </p>
          ) : null}
          <Button
            type="submit"
            data-testid="policy-save-draft"
            disabled={pending || uploadStatus === 'uploading' || listsLoading || listsFailed}
          >
            {pending || uploadStatus === 'uploading' ? 'Saving…' : submitLabel}
          </Button>
        </div>
      ) : null}
    </form>
  )
}

export type PolicyFormValidationOptions = {
  locationRestricted?: boolean
  allowedLocationIds?: string[]
  hasPendingFile?: boolean
}

function validatePersistableFields(
  values: PolicyFormValues,
  options: PolicyFormValidationOptions,
  mode: 'draft' | 'review',
): Partial<Record<keyof PolicyFormValues, string>> {
  const errors: Partial<Record<keyof PolicyFormValues, string>> = {}
  if (!values.title.trim()) errors.title = 'Enter a policy title.'
  if (!values.reference.trim()) errors.reference = 'Enter a reference.'
  if (!values.primaryCategoryId) errors.primaryCategoryId = 'Select a category.'
  if (values.effectiveDate && values.reviewDate && values.reviewDate < values.effectiveDate) {
    errors.reviewDate = 'Review date cannot be before the effective date.'
  }
  const applicabilityError = validateApplicability(values.applicability, {
    locationRestricted: options.locationRestricted,
    allowedLocationIds: options.allowedLocationIds,
    mode,
  })
  if (applicabilityError) errors.applicability = applicabilityError
  // Saving an empty audience would quietly make the policy apply to everyone again.
  if (values.audienceSpecific && !values.audiences.some(row => row.targetType !== 'ALL_EMPLOYEES')) {
    errors.audiences = 'Choose at least one role, job title, work area or location, or tick All employees.'
  }
  return errors
}

/** Fields the API must have to create or update a draft. Content, dates, audience, and links may be empty. */
export function validatePolicyDraft(
  values: PolicyFormValues,
  options: PolicyFormValidationOptions = {},
): Partial<Record<keyof PolicyFormValues, string>> {
  return validatePersistableFields(values, options, 'draft')
}

/** Everything required before submitting the policy for review. */
export function validatePolicyForReview(
  values: PolicyFormValues,
  options: PolicyFormValidationOptions = {},
): Partial<Record<keyof PolicyFormValues, string>> {
  const errors = validatePersistableFields(values, options, 'review')
  if (values.contentMode === 'EDITOR' && isBlankPolicyHtml(values.contentHtml)) {
    errors.contentHtml = 'Enter policy content.'
  }
  if (
    values.contentMode === 'UPLOAD' &&
    !values.uploadedFile &&
    !values.pendingFileName &&
    !options.hasPendingFile
  ) {
    errors.contentHtml = 'Upload a PDF or Word document.'
  }
  return errors
}

export function firstPolicyFormError(
  errors: Partial<Record<keyof PolicyFormValues, string>>,
): string | undefined {
  return Object.values(errors).find((message): message is string => Boolean(message))
}

export function validatePolicyForm(
  values: PolicyFormValues,
  options: PolicyFormValidationOptions = {},
): Partial<Record<keyof PolicyFormValues, string>> {
  return validatePolicyForReview(values, options)
}
