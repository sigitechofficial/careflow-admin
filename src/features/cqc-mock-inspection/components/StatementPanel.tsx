import * as React from 'react'
import { AlertTriangle, Download, EyeOff, FileText, FolderOpen, Paperclip, PlusCircle } from 'lucide-react'
import { ApiError } from '@/shared/api/api-client'
import { useAuthStore } from '@/features/auth/store'
import { cn } from '@/shared/lib/utils'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { formatOrganisationDate } from '@/shared/lib/organisation-display-format.store'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import type { CheckScoring, MockAction, MockStatement, SnapshotEvidence, StatementPolicy, StatementSurvey } from '../types'
import { useRefreshMockEvidence, useScoreMockStatement } from '../hooks'
import { EvidenceFormDialog } from '@/features/cqc-evidence/components/EvidenceFormDialog'
import { EvidenceDetailDialog } from '@/features/cqc-evidence/components/EvidenceDetailDialog'
import type { EvidenceDetail } from '@/features/cqc-evidence/types'
import { useEvidenceOverview } from '@/features/cqc-evidence/hooks'
import { CATEGORY_LABEL, SOURCE_LABEL, levelsSummary, pointsSummary } from '../labels'
import { HELP } from '../help'
import { InfoTip } from './InfoTip'
import { SurveyList } from './RelatedSurveys'
import { PolicyList } from './RelatedPolicies'
import {
  DropdownSection,
  StatementChecks,
  needsNote,
  sameCheckAnswers,
  scoreFromChecks,
  toCheckAnswers,
} from './StatementChecks'
import type { ActionCheck } from './ActionsSection'

/** Which mock inspection a piece of evidence was added in, and its topic (nothing when not added in one). */
function AddedIn({ addedIn, inspectionId }: { addedIn: SnapshotEvidence['addedIn']; inspectionId: string }) {
  if (!addedIn) return null
  const here = addedIn.inspectionId === inspectionId
  return (
    <div className="mt-0.5 text-xs text-muted-foreground" data-testid="mock-evidence-added-in">
      {here ? (
        <span className="font-medium text-primary">Added in this inspection</span>
      ) : (
        <>
          Added in: <span className="font-medium text-foreground">{addedIn.title}</span> ·{' '}
          {addedIn.topicTitle ?? 'Every statement'}
        </>
      )}
    </div>
  )
}

/**
 * A statement's evidence: each piece opens on this page to read it, attach files or edit it, and "Add evidence"
 * adds one here too (no leaving the inspection). After a change the inspection takes its evidence again (when
 * `canRefresh`: in progress or completed) so the change shows.
 */
function EvidenceList({
  statement,
  inspectionId,
  canRefresh,
}: {
  statement: MockStatement
  inspectionId: string
  /** The inspection may take its evidence again (in progress or completed, for people who manage inspections). */
  canRefresh: boolean
}) {
  const canAddEvidence = useAuthStore(s => s.can('cqc_evidence.manage'))
  const canOpenEvidence = useAuthStore(s => s.can('cqc_evidence.read'))
  /** The add or edit form (evidence null = adding), and the piece of evidence open to read and attach files. */
  const [form, setForm] = React.useState<{ evidence: EvidenceDetail | null } | null>(null)
  const [openId, setOpenId] = React.useState<string | null>(null)
  const overview = useEvidenceOverview(undefined, !!form)
  const refresh = useRefreshMockEvidence(inspectionId)

  /** Takes the evidence again; says so after a save, quietly after files may have changed. */
  const takeEvidenceAgain = async (announce: boolean) => {
    if (!canRefresh) {
      if (announce) toastSuccess('Saved in CQC evidence', 'It shows in the inspections that take the evidence again.')
      return
    }
    try {
      await refresh.mutateAsync()
      if (announce) toastSuccess('Inspection evidence refreshed', 'The change shows here when it falls in the review period.')
    } catch (e) {
      toastApiError(e, 'Could not refresh the evidence')
    }
  }

  const addButton = (className: string, testId: string, icon: boolean) =>
    canAddEvidence ? (
      <button type="button" className={className} onClick={() => setForm({ evidence: null })} data-testid={testId}>
        {icon ? <PlusCircle className="h-3.5 w-3.5" aria-hidden /> : null}
        Add evidence
      </button>
    ) : null

  const dialogs = (
    <>
      {canAddEvidence ? (
        <EvidenceFormDialog
          open={!!form}
          onOpenChange={o => !o && setForm(null)}
          keyQuestions={overview.data?.keyQuestions ?? []}
          evidence={form?.evidence ?? null}
          startStatementIds={[statement.id]}
          mockInspectionId={inspectionId}
          onSaved={(id, created) => {
            // A new piece of evidence opens, ready for its files.
            if (created) setOpenId(id)
            void takeEvidenceAgain(true)
          }}
        />
      ) : null}
      {canOpenEvidence ? (
        <EvidenceDetailDialog
          id={openId}
          onOpenChange={o => {
            if (o) return
            setOpenId(null)
            // Files may have been attached or removed.
            void takeEvidenceAgain(false)
          }}
          onEdit={e => {
            setOpenId(null)
            setForm({ evidence: e })
          }}
        />
      ) : null}
    </>
  )

  if (statement.gap) {
    return (
      <div className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 p-3 text-sm" data-testid="mock-statement-gap">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
        <span>
          No current CQC evidence for this statement. An inspector would expect to see some.
          {addButton('ml-1 font-medium text-primary hover:underline', 'mock-add-evidence', false)}
        </span>
        {dialogs}
      </div>
    )
  }
  return (
    <div className="space-y-2">
      {statement.evidence.map(e => (
        <div key={e.evidenceId} className="rounded-md border border-border p-3 text-sm" data-testid="mock-statement-evidence">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-start gap-2">
              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0">
                <div className="font-medium text-foreground">{e.title}</div>
                <div className="text-xs text-muted-foreground">
                  {SOURCE_LABEL[e.sourceType] ?? e.sourceType}
                  {e.sourceLabel ? ` · ${e.sourceLabel}` : ''} · {CATEGORY_LABEL[e.categoryCode] ?? e.categoryCode} ·{' '}
                  {formatOrganisationDate(e.date)}
                </div>
                <AddedIn addedIn={e.addedIn} inspectionId={inspectionId} />
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {e.attachmentCount ? (
                <span className="inline-flex items-center gap-0.5 text-xs text-muted-foreground">
                  <Paperclip className="h-3 w-3" />
                  {e.attachmentCount}
                </span>
              ) : null}
              {e.reviewOverdue ? (
                <Badge size="sm" variant="warning">
                  Review overdue
                </Badge>
              ) : null}
              {canOpenEvidence ? (
                <button
                  type="button"
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium text-primary hover:bg-primary/10"
                  onClick={() => setOpenId(e.evidenceId)}
                  title={canAddEvidence ? 'Read this evidence, attach files or edit it' : 'Read this evidence'}
                  aria-label={`${canAddEvidence ? 'Open or edit' : 'Open'} ${e.title}`}
                  data-testid="mock-open-evidence"
                >
                  <FolderOpen className="h-3.5 w-3.5" aria-hidden />
                  {canAddEvidence ? 'Open / edit' : 'Open'}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ))}
      {addButton('inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline', 'mock-add-more-evidence', true)}
      {statement.hiddenEvidenceCount ? (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <EyeOff className="h-3.5 w-3.5" />
          {statement.hiddenEvidenceCount} more from surveys whose results you cannot see.
        </p>
      ) : null}
      {dialogs}
    </div>
  )
}

/** One quality statement: its evidence, the score and the reviewer's notes. */
export function StatementPanel({
  inspectionId,
  statement,
  scale,
  checkScoring,
  editable,
  canRefreshEvidence = editable,
  onAddAction,
  onSaved,
  surveys,
  policies,
  onEvidencePack,
  actions,
  onCheckAction,
  actionControls,
}: {
  inspectionId: string
  statement: MockStatement
  scale: { score: number; label: string }[]
  /** How this inspection turns check answers into a score. */
  checkScoring?: CheckScoring
  editable: boolean
  /** The inspection may take its evidence again after evidence is added or changed here (in progress or completed). */
  canRefreshEvidence?: boolean
  onAddAction: () => void
  onSaved: () => void
  /** Ready-made surveys for this statement (only for users who may see surveys). */
  surveys?: StatementSurvey[]
  /** Ready-made policies behind this statement (only for users who may see policies). */
  policies?: StatementPolicy[]
  /** Opens the evidence pack for this statement (only for users who may download packs). */
  onEvidencePack?: () => void
  /** The statement's improvement actions. */
  actions?: MockAction[]
  /** Opens "Create action" for one check (only for people who may add actions). */
  onCheckAction?: (check: ActionCheck) => void
  /** Edit and Delete beside each action under a check (only for people who may change actions). */
  actionControls?: (action: MockAction) => React.ReactNode
}) {
  const mutation = useScoreMockStatement(inspectionId)
  const [score, setScore] = React.useState<number | null>(statement.score)
  const savedChecks = React.useMemo(() => toCheckAnswers(statement.checks ?? []), [statement.checks])
  const [checks, setChecks] = React.useState(savedChecks)
  const [showMissingNotes, setShowMissingNotes] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  // The page mounts one panel per statement (key = statement id), so state starts from the saved values.

  const checksChanged = !sameCheckAnswers(checks, savedChecks)
  // A statement with checks is scored from their answers by the server; one without (none in the
  // library today) keeps the 1–4 boxes so it can still be scored.
  const scoredByChecks = scoreFromChecks(statement.guidance, checks).total > 0
  const dirty = (!scoredByChecks && score !== statement.score) || checksChanged

  const onSave = async () => {
    setError(null)
    if ([...checks.values()].some(needsNote)) {
      setShowMissingNotes(true)
      setError('Add a note to every check that is not met or partially met.')
      return
    }
    setShowMissingNotes(false)
    const answers = [...checks.values()].map(c => ({ ...c, note: c.note?.trim() || null }))
    try {
      await mutation.mutateAsync({
        statementId: statement.id,
        body: { ...(scoredByChecks ? {} : { score }), ...(checksChanged ? { checks: answers } : {}) },
      })
      toastSuccess('Saved', statement.title)
      onSaved()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not save.')
    }
  }

  return (
    <div className="space-y-5" data-testid="mock-statement-panel">
      <div>
        <h3 className="text-base font-semibold text-foreground">{statement.title}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{statement.summary}</p>
      </div>

      {statement.guidance ? (
        <StatementChecks
          guidance={statement.guidance}
          focus={statement.focus}
          answers={checks}
          onChange={setChecks}
          editable={editable}
          showMissingNotes={showMissingNotes}
          actions={actions}
          onCreateAction={onCheckAction}
          actionControls={actionControls}
          removed={statement.removedQuestions}
          heading={
            <div>
              <div className="flex items-center gap-1.5">
                <h4 className="text-sm font-medium text-foreground">What to check</h4>
                <InfoTip label="what to check">{HELP.whatToCheck}</InfoTip>
              </div>
              {checkScoring ? (
                <p className="text-xs text-muted-foreground" data-testid="mock-check-scoring">
                  {pointsSummary(checkScoring)}. {levelsSummary(checkScoring)}.
                </p>
              ) : null}
            </div>
          }
        />
      ) : null}

      {policies?.length || surveys?.length ? (
        <div className="space-y-2">
          {policies?.length ? (
            <DropdownSection
              title={`Policies that apply (${policies.length})`}
              meta={`${policies.filter(p => p.adoptedPolicyId).length} of ${policies.length} adopted`}
              hint="The policies an inspector would expect to see behind this statement. Make sure yours are adopted and up to date."
              testId="mock-related-policies"
            >
              <PolicyList policies={policies} limit={6} columns={2} />
            </DropdownSection>
          ) : null}
          {surveys?.length ? (
            <DropdownSection
              title={`Surveys that help (${surveys.length})`}
              hint="Ready-made surveys that ask people about this, the most focused first. Their results come into CQC evidence when the survey closes."
              testId="mock-related-surveys"
            >
              <SurveyList surveys={surveys} limit={4} columns={2} />
            </DropdownSection>
          ) : null}
        </div>
      ) : null}

      <section className="space-y-2">
        <div className="flex items-center gap-1.5">
          <h4 className="text-sm font-medium text-foreground">
            Evidence{statement.snapshotAt ? ` (as at ${formatOrganisationDate(statement.snapshotAt)})` : ''}
          </h4>
          <InfoTip label="evidence">{HELP.evidence}</InfoTip>
        </div>
        <EvidenceList statement={statement} inspectionId={inspectionId} canRefresh={canRefreshEvidence} />
      </section>

      {scoredByChecks ? null : (
        <section className="space-y-2">
          <div className="flex items-center gap-1.5">
            <h4 className="text-sm font-medium text-foreground">Score</h4>
            <InfoTip label="score">{HELP.score}</InfoTip>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Score">
            {scale.map(s => (
              <button
                key={s.score}
                type="button"
                role="radio"
                aria-checked={score === s.score}
                disabled={!editable}
                onClick={() => setScore(score === s.score ? null : s.score)}
                data-testid={`mock-score-${s.score}`}
                className={cn(
                  'rounded-lg border px-3 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-70',
                  score === s.score ? 'border-primary bg-primary/10 ring-1 ring-primary' : 'border-border hover:bg-muted/30',
                )}
              >
                <div className="text-lg font-semibold tabular-nums">{s.score}</div>
                <div className="text-xs text-muted-foreground">{s.label}</div>
              </button>
            ))}
          </div>
        </section>
      )}

      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {editable || onEvidencePack ? (
        <div className="flex flex-wrap justify-end gap-2">
          {onEvidencePack ? (
            <Button
              variant="ghost"
              onClick={onEvidencePack}
              aria-label="Evidence pack for this statement"
              data-testid="mock-statement-evidence-pack"
            >
              <Download className="mr-1.5 h-4 w-4" aria-hidden />
              Evidence pack
            </Button>
          ) : null}
          {editable ? (
            <>
              <Button variant="outline" onClick={onAddAction} data-testid="mock-add-action-for-statement">
                Add action
              </Button>
              <Button onClick={() => void onSave()} disabled={!dirty || mutation.isPending} data-testid="mock-save-statement">
                {mutation.isPending ? 'Saving…' : 'Save'}
              </Button>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
