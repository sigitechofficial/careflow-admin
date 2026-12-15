import { AlertTriangle } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import type { NationalInsuranceCheck } from '@/features/employees/api/employees.api'

type Props = {
  check: NationalInsuranceCheck | null
  saving?: boolean
  /** Only offered when the setting is "warn". */
  onSaveAnyway: () => void
  onCancel: () => void
  /** Wording for the confirm button, e.g. "Approve anyway". */
  confirmLabel?: string
}

/** "QQ123456C" → "QQ 12 34 56 C". */
export function formatNationalInsuranceNo(nino: string | null | undefined): string {
  if (!nino) return ''
  return nino.length === 9
    ? `${nino.slice(0, 2)} ${nino.slice(2, 4)} ${nino.slice(4, 6)} ${nino.slice(6, 8)} ${nino.slice(8)}`
    : nino
}

/**
 * W-3: the NI number being saved is already on another staff record. Care policies › "Duplicate
 * National Insurance numbers" decides whether the office may save anyway (warn) or not (refuse).
 */
export function NationalInsuranceDuplicateDialog({
  check,
  saving = false,
  onSaveAnyway,
  onCancel,
  confirmLabel = 'Save anyway',
}: Props) {
  const open = check != null && check.matches.length > 0
  const refuse = check?.mode === 'REFUSE'
  return (
    <Dialog open={open} onOpenChange={next => (!next && !saving ? onCancel() : undefined)}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400" aria-hidden />
            National Insurance number already used
          </DialogTitle>
          <DialogDescription>
            {formatNationalInsuranceNo(check?.nationalInsuranceNo)} is on{' '}
            {check && check.matches.length > 1 ? 'these staff records' : 'this staff record'}. Payroll and
            HMRC submissions use this number, so two records with it give wrong tax and NI records.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-3">
          <ul className="space-y-1 text-sm" aria-label="Staff with this NI number">
            {check?.matches.map(m => (
              <li key={m.employeeId}>
                <a
                  href={`/employee/${m.employeeId}/edit`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-primary underline-offset-2 hover:underline"
                >
                  {m.name}
                  {m.employeeNumber ? ` (${m.employeeNumber})` : ''}
                </a>
                {m.isActive ? '' : ' · inactive'}
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">
            {refuse
              ? 'Your organisation allows each NI number on one staff record only. Check the number, or update the existing record instead (for example, for a re-hire).'
              : 'If this is the same person (for example, a re-hire), consider using the existing record. Save anyway only if you have checked the number.'}{' '}
            Setting: Care policies › Staff records › Duplicate National Insurance numbers.
          </p>
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
            {refuse ? 'Close' : 'Cancel'}
          </Button>
          {!refuse ? (
            <Button type="button" onClick={onSaveAnyway} disabled={saving}>
              {confirmLabel}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
