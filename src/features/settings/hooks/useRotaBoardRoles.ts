import { useMutation, useQueryClient } from '@tanstack/react-query'
import { employeeKeys } from '@/features/employees/keys'
import { setRotaBoardHiddenRoles } from '@/features/settings/api/lookups-admin-api'
import { toastApiError, toastSuccess } from '@/shared/lib/toast'

/** S-3: saves which roles are not listed on the rota board; the board reads them with the staff lookups. */
export function useSetRotaBoardHiddenRoles() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (hiddenRoleIds: string[]) => setRotaBoardHiddenRoles(hiddenRoleIds),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: employeeKeys.lookups() })
      toastSuccess('Saved', 'The rota board now lists these roles.')
    },
    onError: e => toastApiError(e, 'Could not save'),
  })
}
