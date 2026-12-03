import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { useToast } from '@/shared/lib/hooks/useToast'
import { useUpdateUser } from '@/shared/lib/hooks/useUsers'
import type { ApiRole } from '@/shared/types/roles.types'
import type { UserData } from '@/services/api/authApi'

interface UseProfileAccountActionsParams {
  userProfile: UserData | null | undefined
  apiRole: ApiRole | null
}

/** Actions-слой профиля: переключение open_to_work. */
export const useProfileAccountActions = ({
  userProfile,
  apiRole,
}: UseProfileAccountActionsParams) => {
  const { t } = useTranslation()
  const { showToast } = useToast()
  const { updateUser, isLoading: isUpdatingUser } = useUpdateUser()

  const handleOpenToWorkToggle = useCallback(
    async (nextValue: boolean) => {
      if (!userProfile?.id || apiRole !== 'employee') return

      const result = await updateUser(userProfile.id, {
        user: {
          open_to_work: nextValue,
          employee_profile_attributes: {
            open_to_work: nextValue,
          },
        },
      })

      if (result.success) {
        return
      }

      showToast(result.errors?.[0] ?? t('errors.saveErrorDescription'), 'error')
    },
    [apiRole, showToast, t, updateUser, userProfile]
  )

  return { handleOpenToWorkToggle, isUpdatingUser }
}
