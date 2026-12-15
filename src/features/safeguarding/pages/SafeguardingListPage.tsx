import * as React from 'react'
import { figureStatus } from '@/shared/lib/figure-status'
import { useNavigate } from '@tanstack/react-router'
import { Plus, Search } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Card, CardContent } from '@/shared/ui/card'
import { Input } from '@/shared/ui/input'
import { Combobox } from '@/shared/ui/combobox'
import { useGlobalLocationScope } from '@/features/locations/hooks/useGlobalLocationScope'
import { useAuthStore } from '@/features/auth/store'
import { useServiceUsers } from '@/features/service-users/hooks/useServiceUsers'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { SafeguardingSectionLayout } from '@/features/safeguarding/components/SafeguardingSectionLayout'
import { MissedVisitsReviewCard } from '@/features/safeguarding/components/MissedVisitsReviewCard'
import { NeedsAttentionCard } from '@/features/safeguarding/components/NeedsAttentionCard'
import { SafeguardingKpiCards } from '@/features/safeguarding/components/SafeguardingKpiCards'
import { AllCasesSection } from '@/features/safeguarding/components/AllCasesSection'
import {
  useCreateSafeguarding,
  useSafeguardingLeads,
  useSafeguardingRaiseRequirements,
  useSafeguardingList,
  useSafeguardingSummary,
} from '@/features/safeguarding/hooks/useSafeguarding'
import {
  CATEGORY_LABELS,
  CATEGORY_OPTIONS,
  RISK_LABELS,
  RISK_OPTIONS,
} from '@/features/safeguarding/safeguarding-labels'
import {
  DEFAULT_RAISE_REQUIREMENTS,
  missingRaiseFields,
} from '@/features/safeguarding/safeguarding-raise-requirements'
import type {
  SafeguardingCategory,
  SafeguardingRisk,
} from '@/features/safeguarding/types/safeguarding.types'

import { DateInput } from '@/shared/ui/date-time-input'
function RaiseForm({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  const create = useCreateSafeguarding()
  const [person, setPerson] = React.useState('')
  const [serviceUserId, setServiceUserId] = React.useState<string | undefined>(undefined)
  const [suSearch, setSuSearch] = React.useState('')
  // SG-2: category and risk start empty so nobody raises a concern with values they didn't choose.
  const [category, setCategory] = React.useState<SafeguardingCategory | ''>('')
  const [riskLevel, setRiskLevel] = React.useState<SafeguardingRisk | ''>('')
  const { data: req = DEFAULT_RAISE_REQUIREMENTS } = useSafeguardingRaiseRequirements()
  const [description, setDescription] = React.useState('')
  const [immediateAction, setImmediateAction] = React.useState('')
  const [raisedByRole, setRaisedByRole] = React.useState('')
  const [leadUserId, setLeadUserId] = React.useState('')
  const [reviewDate, setReviewDate] = React.useState('')
  const { data: leads = [], isLoading: leadsLoading } = useSafeguardingLeads()

  const { data: suData } = useServiceUsers({ search: suSearch, limit: 6 }, suSearch.trim().length >= 2)
  const suRows = suData?.rows ?? []

  const submit = () => {
    const missing = missingRaiseFields(req, {
      hasPerson: Boolean(serviceUserId || person.trim()),
      category,
      riskLevel,
      description,
    })
    if (missing.length) {
      toastApiError(null, `To raise the concern, add ${missing.join(', ')}.`)
      return
    }
    create.mutate(
      {
        category: category || undefined,
        riskLevel: riskLevel || undefined,
        description: description.trim(),
        immediateAction: immediateAction.trim() || undefined,
        personDescription: person.trim() || undefined,
        aboutServiceUserId: serviceUserId,
        raisedByRole: raisedByRole.trim() || undefined,
        leadUserId: leadUserId || undefined,
        reviewDate: reviewDate || undefined,
      },
      {
        onSuccess: created => {
          toastSuccess('Safeguarding concern raised')
          navigate({ to: '/safeguarding/$caseId', params: { caseId: created.id } })
        },
        onError: e => toastApiError(e, 'Could not raise concern'),
      },
    )
  }

  return (
    <Card>
      <CardContent className="flex flex-col gap-4 py-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium">
              Person (name or initials){req.person ? ' *' : ''}
            </label>
            <Input value={person} onChange={e => setPerson(e.target.value)} placeholder="e.g. A.B." />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium">Category{req.category ? ' *' : ''}</label>
            <select
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={category}
              onChange={e => setCategory(e.target.value as SafeguardingCategory | '')}
              aria-label="Category"
            >
              <option value="">{req.category ? 'Choose a category…' : 'Not chosen (Other)'}</option>
              {CATEGORY_OPTIONS.map(c => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium">Risk level{req.riskLevel ? ' *' : ''}</label>
            <select
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={riskLevel}
              onChange={e => setRiskLevel(e.target.value as SafeguardingRisk | '')}
              aria-label="Risk level"
            >
              <option value="">{req.riskLevel ? 'Choose a risk level…' : 'Not chosen (Medium)'}</option>
              {RISK_OPTIONS.map(r => (
                <option key={r} value={r}>
                  {RISK_LABELS[r]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium">
              Link service user{req.person ? ' (or give a name or initials)' : ' (optional)'}
            </label>
            <div className="flex items-center gap-2">
              <Search className="h-4 w-4 text-muted-foreground" aria-hidden />
              <Input
                value={suSearch}
                onChange={e => {
                  setSuSearch(e.target.value)
                  setServiceUserId(undefined)
                }}
                placeholder="Search name…"
              />
            </div>
            {serviceUserId ? (
              <p className="text-xs text-emerald-700">Linked ✓ (clear search to change)</p>
            ) : suSearch.trim().length >= 2 && suRows.length > 0 ? (
              <ul className="rounded-md border border-border">
                {suRows.map(su => (
                  <li key={su.id}>
                    <button
                      type="button"
                      className="w-full px-3 py-1.5 text-left text-sm hover:bg-muted/50"
                      onClick={() => {
                        setServiceUserId(su.id)
                        setPerson(p => p || `${su.preferredName || su.firstName} ${su.lastName}`)
                        setSuSearch(`${su.preferredName || su.firstName} ${su.lastName}`)
                      }}
                    >
                      {su.preferredName || su.firstName} {su.lastName}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium">Raised by (role, not name)</label>
            <Input value={raisedByRole} onChange={e => setRaisedByRole(e.target.value)} placeholder="e.g. Care worker" />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium">Case lead</label>
            <Combobox
              options={leads.map(l => ({ value: l.id, label: l.name }))}
              value={leadUserId}
              onChange={setLeadUserId}
              placeholder="Select a manager…"
              searchPlaceholder="Search people…"
              emptyText="No one found."
              loading={leadsLoading}
              aria-label="Case lead"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium">Review date</label>
            <DateInput value={reviewDate} onChange={e => setReviewDate(e.target.value)} />
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium">What is the concern? *</label>
          <textarea
            className="min-h-[80px] rounded-md border border-input bg-background px-3 py-2 text-sm"
            value={description}
            onChange={e => setDescription(e.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium">Immediate action taken (optional)</label>
          <textarea
            className="min-h-[60px] rounded-md border border-input bg-background px-3 py-2 text-sm"
            value={immediateAction}
            onChange={e => setImmediateAction(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <Button onClick={submit} disabled={create.isPending}>
            {create.isPending ? 'Raising…' : 'Raise concern'}
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export default function SafeguardingListPage() {
  const canManage = useAuthStore(s => s.can)('safeguarding.manage')
  const [adding, setAdding] = React.useState(false)
  const [risk, setRisk] = React.useState<SafeguardingRisk | ''>('')
  const { locationId } = useGlobalLocationScope()
  const branch = locationId ?? undefined
  const casesQuery = useSafeguardingList({
    riskLevel: risk || undefined,
    locationId: branch,
  })
  const cases = casesQuery.data ?? []
  const { data: summary } = useSafeguardingSummary(branch)

  return (
    <SafeguardingSectionLayout
      title="Safeguarding"
      description="Raise, triage, refer and close safeguarding concerns."
      testId="safeguarding-list-page"
      actions={
        canManage
          ? [
              {
                label: 'Raise concern',
                icon: <Plus className="h-4 w-4" aria-hidden />,
                onClick: () => setAdding(v => !v),
              },
            ]
          : undefined
      }
    >
      <div className="flex flex-col gap-6">
        {adding && <RaiseForm onClose={() => setAdding(false)} />}

        {summary && <SafeguardingKpiCards summary={summary} branchSelected={!!branch} />}

        <NeedsAttentionCard alerts={summary?.alerts ?? []} />

        <MissedVisitsReviewCard locationId={branch} canManage={canManage} />

        <AllCasesSection cases={cases} status={figureStatus(casesQuery)} risk={risk} onRiskChange={setRisk} />
      </div>
    </SafeguardingSectionLayout>
  )
}
