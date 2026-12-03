import { useCallback, useState } from 'react'
import type { TFunction } from 'i18next'
import { normalizeApiError } from '@/shared/utils/apiErrors'
import { openProfileEditFlow } from '@/shared/lib/openProfileEditFlow'
import type { AppDispatch } from '@/store'

export type ProfileAlertState = {
  open: boolean
  message: string
}

type ApplicationSuccessState = {
  open: boolean
  shiftId: number | null
}

type UseFeedApplyFlowParams = {
  dispatch: AppDispatch
  t: TFunction
  handleApply: (shiftId: number, message?: string) => Promise<void>
}

export const useFeedApplyFlow = ({ dispatch, t, handleApply }: UseFeedApplyFlowParams) => {
  const [profileAlert, setProfileAlert] = useState<ProfileAlertState>({
    open: false,
    message: '',
  })
  const [applicationSuccess, setApplicationSuccess] = useState<ApplicationSuccessState>({
    open: false,
    shiftId: null,
  })

  const closeProfileAlert = useCallback(() => {
    setProfileAlert(prev => ({ ...prev, open: false }))
  }, [])

  const openProfileEdit = useCallback(() => {
    closeProfileAlert()
    openProfileEditFlow(dispatch)
  }, [closeProfileAlert, dispatch])

  const closeApplicationSuccess = useCallback(() => {
    setApplicationSuccess(prev => ({ ...prev, open: false }))
  }, [])

  /**
   * Отклик из деталей публикации (сообщение собирает их второй шаг).
   * Ошибку показываем здесь и пробрасываем дальше — шаг с сообщением остаётся открытым.
   */
  const applyFromDetails = useCallback(
    async (shiftId: number, message?: string) => {
      try {
        await handleApply(shiftId, message)
      } catch (error: unknown) {
        const normalized = normalizeApiError(error, t('errors.applyError'), t)
        setProfileAlert({ open: true, message: normalized.message })
        throw error
      }
      setApplicationSuccess({ open: true, shiftId })
    },
    [handleApply, t]
  )

  return {
    profileAlert,
    closeProfileAlert,
    openProfileEdit,
    applicationSuccess,
    closeApplicationSuccess,
    applyFromDetails,
  }
}
