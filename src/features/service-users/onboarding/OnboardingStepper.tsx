import { Link } from '@tanstack/react-router'
import { AlertTriangle, Check, MinusCircle, RotateCcw, ShieldCheck } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { cn } from '@/shared/lib/utils'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'
import { GATE_FIX_TAB } from '@/features/service-users/care-start/care-start.types'
import type { OnboardingState, OnboardingStep } from './onboarding.api'
import { useOnboarding, useRetryConversionStep } from './useOnboarding'

/** Where a step is fixed: the gate's own fix link (profile tab or care plan), the enquiry, or the dashboard. */
function StepLink({ step, serviceUserId, state }: { step: OnboardingStep; serviceUserId: string; state: OnboardingState }) {
  if (step.state !== 'CURRENT' && step.state !== 'TODO' && step.state !== 'WARNING') return null
  if (step.code === 'ENQUIRY' && state.enquiry) {
    return (
      <Link to="/crm/$enquiryId" params={{ enquiryId: state.enquiry.id }} className="text-[11px] text-teal-700 hover:underline">
        Open enquiry
      </Link>
    )
  }
  if (!step.fix) return null
  if (step.fix.tab === 'care-plans') {
    return (
      <Link to="/service-users/$serviceUserId/care-plan" params={{ serviceUserId }} className="text-[11px] text-teal-700 hover:underline">
        {step.fix.label}
      </Link>
    )
  }
  const tab = GATE_FIX_TAB[step.fix.tab]
  if (!tab) return null
  return (
    <Link to="/service-users/$serviceUserId/profile" params={{ serviceUserId }} search={{ tab }} className="text-[11px] text-teal-700 hover:underline">
      {step.fix.label}
    </Link>
  )
}

export function OnboardingSteps({ state, serviceUserId }: { state: OnboardingState; serviceUserId: string }) {
  return (
    <ol className="flex flex-wrap items-start gap-x-1 gap-y-3" data-testid="onboarding-steps">
      {state.steps.map((s, i) => {
        const Icon = s.state === 'OVERRIDDEN' ? ShieldCheck : s.state === 'WARNING' ? AlertTriangle : s.state === 'NOT_CHECKED' ? MinusCircle : Check
        return (
          <li key={s.code} className="flex min-w-[6.5rem] flex-1 items-start gap-1.5" data-testid={`onboarding-step-${s.code}`} data-state={s.state}>
            <span
              className={cn(
                'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold',
                s.state === 'DONE' && 'border-green-600 bg-green-600 text-white',
                s.state === 'OVERRIDDEN' && 'border-sky-600 bg-sky-600 text-white',
                s.state === 'WARNING' && 'border-amber-500 bg-amber-50 text-amber-700',
                s.state === 'NOT_CHECKED' && 'border-border text-muted-foreground',
                s.state === 'CURRENT' && 'border-red-600 bg-red-50 text-red-700',
                s.state === 'TODO' && 'border-border text-muted-foreground',
              )}
              aria-hidden
            >
              {s.state === 'CURRENT' || s.state === 'TODO' ? i + 1 : <Icon className="h-3 w-3" />}
            </span>
            <span className="min-w-0">
              <span className={cn('block text-xs font-medium', s.state === 'CURRENT' && 'text-red-700 dark:text-red-400')}>{s.label}</span>
              {s.state === 'CURRENT' || s.state === 'WARNING' ? <span className="block text-[11px] text-muted-foreground">{s.detail}</span> : null}
              <StepLink step={s} serviceUserId={serviceUserId} state={state} />
            </span>
          </li>
        )
      })}
    </ol>
  )
}

/**
 * RP-16: the onboarding stepper in the person's record header — enquiry → converted → assessment →
 * funding → charge card → care plan → active, each from real records (the API derives it from the
 * care-start readiness model). The "Ready to start care" card below it (RP-12) holds the gate
 * details and actions; conversion steps that did not complete are shown here with a retry.
 */
export function OnboardingStepper({ serviceUserId }: { serviceUserId: string }) {
  const q = useOnboarding(serviceUserId)
  const retry = useRetryConversionStep()
  const state = q.data
  if (!state || (state.complete && !state.sideEffects.some((e) => e.status !== 'DONE'))) return null
  const pending = state.sideEffects.filter((e) => e.status !== 'DONE')
  return (
    <section className="rounded-xl border border-border bg-card p-4 shadow-sm" data-testid="onboarding-stepper">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold">Onboarding</h2>
        <p className="text-xs text-muted-foreground">
          {state.complete ? 'Care has started.' : `At ${state.stageLabel} for ${state.daysInStage} day${state.daysInStage === 1 ? '' : 's'}`}
          {state.owner.name ? ` · owner ${state.owner.name}` : ''}
        </p>
      </div>
      <OnboardingSteps state={state} serviceUserId={serviceUserId} />
      {pending.length && state.enquiry ? (
        <ul className="mt-3 space-y-1.5" data-testid="onboarding-side-effects">
          {pending.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center gap-2 text-xs text-red-700 dark:text-red-400">
              {e.label}: {e.status === 'FAILED' ? `not made (${e.lastError ?? 'error'})` : 'waiting to be made'}
              <Button
                size="sm"
                variant="outline"
                className="h-6 px-2 text-[11px]"
                disabled={retry.isPending}
                onClick={() =>
                  retry.mutate(
                    { enquiryId: state.enquiry!.id, effectId: e.id },
                    { onSuccess: () => toastSuccess(`${e.label}: tried again`), onError: (err) => toastApiError(err, 'Could not retry') },
                  )
                }
              >
                <RotateCcw className="mr-1 h-3 w-3" aria-hidden /> Retry
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}
