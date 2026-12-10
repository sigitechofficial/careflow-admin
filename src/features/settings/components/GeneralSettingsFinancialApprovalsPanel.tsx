import * as React from 'react'
import { Loader2 } from 'lucide-react'
import { useAuthStore } from '@/features/auth/store'
import { isCompanyScoped } from '@/features/auth/org-scope'
import { GeneralSettingsCard, SettingsRow } from '@/features/settings/components/GeneralSettingsCard'
import { useApprovalPolicy, useUpdateApprovalPolicy } from '@/features/approvals/useApprovals'
import type { ApprovalKind, ApprovalPolicyLine } from '@/features/approvals/types'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'

type Draft = Record<ApprovalKind, { requireSecondPerson: boolean; threshold: string }>

function toDraft(lines: ApprovalPolicyLine[]): Draft {
  return Object.fromEntries(
    lines.map((l) => [l.kind, { requireSecondPerson: l.requireSecondPerson, threshold: l.threshold ?? '' }]),
  ) as Draft
}

/**
 * RP-37: Settings › General › Financial approvals. Which kinds of money need a second person, and from
 * what amount (or %). Defaults: every kind, any amount. Company-wide administrators change it (audited).
 * Whatever is set, nobody ever approves their own work: when a second person is not needed, the action
 * is applied and recorded as a single-person approval.
 */
export function GeneralSettingsFinancialApprovalsPanel() {
  const policy = useApprovalPolicy()
  const save = useUpdateApprovalPolicy()
  const can = useAuthStore((s) => s.can)
  const editable = (can('settings.general.update') || can('lookups.manage')) && isCompanyScoped()
  const [draft, setDraft] = React.useState<Draft | null>(null)
  React.useEffect(() => {
    if (policy.data) setDraft(toDraft(policy.data))
  }, [policy.data])

  if (!draft || !policy.data) return <p className="text-sm text-muted-foreground">Loading…</p>
  const lines = policy.data
  const dirty = JSON.stringify(draft) !== JSON.stringify(toDraft(lines))
  const invalid = lines.some((l) => {
    const t = draft[l.kind].threshold.trim()
    if (!t) return false
    if (!/^\d{1,10}(\.\d{1,2})?$/.test(t)) return true
    return l.unit === 'PERCENT' && Number(t) > 100
  })

  return (
    <div className="space-y-5" data-testid="general-settings-financial-approvals">
      <GeneralSettingsCard title="Financial approvals (maker / checker)">
        <p className="text-sm text-muted-foreground">
          Choose which money needs a second person to approve it. The person who prepared something (calculated an invoice run, set
          up a funding line, changed a visit charge, drafted a quote) can never approve it themselves: it waits in Finance › Approvals
          for someone else with the approve permission. Leave the threshold empty to need a second person for any amount. Every
          change to this page is recorded in the audit log.
        </p>
        {lines.map((l) => (
          <SettingsRow
            key={l.kind}
            label={l.label}
            helperText={`${l.measureLabel}. Approvers need “${l.approvePermission}”.`}
          >
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={draft[l.kind].requireSecondPerson}
                  disabled={!editable}
                  onChange={(e) => setDraft({ ...draft, [l.kind]: { ...draft[l.kind], requireSecondPerson: e.target.checked } })}
                  data-testid={`approval-policy-required-${l.kind}`}
                />
                Second person needed
              </label>
              <label className="flex items-center gap-2 text-sm">
                <span className="text-muted-foreground">from</span>
                {l.unit === 'GBP' ? <span>£</span> : null}
                <Input
                  className="h-9 w-28"
                  inputMode="decimal"
                  placeholder="any amount"
                  disabled={!editable || !draft[l.kind].requireSecondPerson}
                  value={draft[l.kind].threshold}
                  onChange={(e) => setDraft({ ...draft, [l.kind]: { ...draft[l.kind], threshold: e.target.value } })}
                  aria-label={`${l.label} threshold`}
                  data-testid={`approval-policy-threshold-${l.kind}`}
                />
                {l.unit === 'PERCENT' ? <span>%</span> : null}
              </label>
            </div>
          </SettingsRow>
        ))}
        {invalid ? (
          <p className="text-sm text-destructive">A threshold is a number with at most 2 decimal places (a percentage is at most 100).</p>
        ) : null}
      </GeneralSettingsCard>

      {editable ? (
        <div className="flex justify-end">
          <Button
            disabled={!dirty || invalid || save.isPending}
            onClick={() =>
              save.mutate(
                Object.fromEntries(
                  lines.map((l) => [
                    l.kind,
                    { requireSecondPerson: draft[l.kind].requireSecondPerson, threshold: draft[l.kind].threshold.trim() || null },
                  ]),
                ),
                {
                  onSuccess: () => toastSuccess('Financial approvals saved'),
                  onError: (e) => toastApiError(e, 'Could not save'),
                },
              )
            }
          >
            {save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
            Save
          </Button>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Only a company-wide administrator can change financial approvals.</p>
      )}
    </div>
  )
}
