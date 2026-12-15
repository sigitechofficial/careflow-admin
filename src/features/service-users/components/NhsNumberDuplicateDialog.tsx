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
import type { DuplicatePersonRefusal } from '@/features/service-users/utils/duplicate-person'
import { DuplicateMatchReason } from '@/features/service-users/components/DuplicateMatchReason'

type Props = {
  refusal: DuplicatePersonRefusal | null
  saving?: boolean
  onSaveAnyway: () => void
  onCancel: () => void
}

/**
 * SU-2: the NHS number being saved on a person's record is already on someone else's. Care policies ›
 * "Duplicate NHS numbers" decides whether the office may save anyway (warn) or not (refuse).
 */
export function NhsNumberDuplicateDialog({ refusal, saving = false, onSaveAnyway, onCancel }: Props) {
  return (
    <Dialog open={refusal != null} onOpenChange={o => (!o && !saving ? onCancel() : undefined)}>
      <DialogContent className="max-w-lg" data-testid="nhs-duplicate-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400" aria-hidden />
            NHS number already used
          </DialogTitle>
          <DialogDescription>{refusal?.message}</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-2 text-sm">
          <ul className="space-y-1">
            {refusal?.matches.map(m => (
              <li key={m.id}>
                <a
                  className="font-medium text-teal-700 hover:underline"
                  href={`/service-users/${m.id}/view`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {m.name}
                </a>
                <DuplicateMatchReason m={m} />
              </li>
            ))}
          </ul>
          {refusal && refusal.otherBranchMatches > 0 ? (
            <p className="text-xs text-muted-foreground">
              {refusal.otherBranchMatches} matching record{refusal.otherBranchMatches === 1 ? '' : 's'} in another
              branch (ask a colleague with access to that branch).
            </p>
          ) : null}
          <p className="text-xs text-muted-foreground">
            Setting: Care policies › Service user records › Duplicate NHS numbers.
          </p>
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
            {refusal?.canConfirm === false ? 'Close' : 'Cancel'}
          </Button>
          {refusal?.canConfirm !== false ? (
            <Button type="button" onClick={onSaveAnyway} disabled={saving}>
              This is a different person — save anyway
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
