import { useCallback, useState } from 'react'
import type { TFunction } from 'i18next'
import type { VacancyApiItem } from '@/services/api/shiftsApi'
import type { Shift } from '@/shared/shifts/types'
import { useCurrentUserId } from '@/shared/shifts/useCurrentUserId'
import type { ShiftStatus } from '@/shared/shifts/types'
import { sanitizeLocations } from '@/shared/utils/location'

interface UseShiftDetailsScreenControllerParams {
  shift: Shift | null
  vacancyData?: VacancyApiItem | null
  applicationId?: number | null
  /**
   * Актуальный статус отклика (из getAppliedShifts). Приоритетнее `my_application`
   * в `vacancyData`: накопленные страницы ленты после accept/reject могут быть устаревшими.
   */
  applicationStatus?: ShiftStatus
  onClose: () => void
  onApply: (id: number, message?: string) => Promise<void>
  onCancel: (applicationId: number | null | undefined, shiftId: number) => Promise<void>
  t: TFunction
}

export const useShiftDetailsScreenController = ({
  shift,
  vacancyData,
  applicationId = null,
  applicationStatus,
  onClose,
  onApply,
  onCancel,
}: UseShiftDetailsScreenControllerParams) => {
  const currentUserId = useCurrentUserId()

  const isOwner = Boolean(
    shift?.isMine || (currentUserId && shift?.ownerId && shift.ownerId === currentUserId)
  )
  const description = vacancyData?.description?.trim() ?? ''
  const requirements = vacancyData?.requirements?.trim() ?? ''
  const locationPoints = sanitizeLocations(shift?.location ?? [])

  const appStatus: ShiftStatus =
    applicationStatus ?? vacancyData?.my_application?.status ?? shift?.applicationStatus ?? null
  const isAccepted = appStatus === 'accepted'
  const isRejected = appStatus === 'rejected'
  // Публикация закрылась раньше, чем по отклику приняли решение.
  const isClosed = appStatus === 'closed'

  const handleClose = useCallback(() => {
    onClose()
  }, [onClose])

  // Отклик уходит только со второго шага — сопроводительного сообщения.
  const [isApplyStepOpen, setIsApplyStepOpen] = useState(false)
  const [isApplying, setIsApplying] = useState(false)
  const openApplyStep = useCallback(() => setIsApplyStepOpen(true), [])
  const closeApplyStep = useCallback(() => setIsApplyStepOpen(false), [])

  const submitApplication = useCallback(
    async (message?: string) => {
      if (!shift) return
      setIsApplying(true)
      try {
        await onApply(shift.id, message)
        setIsApplyStepOpen(false)
      } catch {
        // Ошибку показал экран, с которого открыли детали; шаг остаётся открытым.
      } finally {
        setIsApplying(false)
      }
    },
    [shift, onApply]
  )

  const handleCancel = useCallback(async () => {
    if (!shift || isRejected) return
    const appId = applicationId ?? shift.applicationId ?? vacancyData?.my_application?.id ?? null
    try {
      await onCancel(appId, shift.id)
      handleClose()
    } catch {
      // Ошибка уже обрабатывается выше по стеку.
    }
  }, [shift, isRejected, applicationId, vacancyData, onCancel, handleClose])

  return {
    isOwner,
    description,
    requirements,
    locationPoints,
    isAccepted,
    isRejected,
    isClosed,
    handleClose,
    applyStep: {
      isOpen: isApplyStepOpen,
      isSubmitting: isApplying,
      open: openApplyStep,
      close: closeApplyStep,
      submit: submitApplication,
    },
    handleCancel,
  }
}
