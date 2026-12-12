import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { VacancyApiItem } from '@/services/api/shiftsApi'
import { useDeleteShift } from '@/shared/lib/hooks/useDeleteShift'
import { useToast } from '@/shared/lib/hooks/useToast'
import { isEditableOwnerListing } from '@/shared/shifts/ownerShiftDisplay'

interface UseShiftOwnerActionsParams {
  shiftId: number
  vacancyData?: VacancyApiItem | null
  onClose: () => void
}

/**
 * Управление публикацией глазами владельца: редактирование и удаление.
 *
 * Живёт в самих деталях, а не приходит со страницы, которая их открыла: детали
 * открываются из «Моих смен», ленты, персонала, уведомлений и по прямой ссылке,
 * и владелец везде должен управлять публикацией одинаково.
 */
export const useShiftOwnerActions = ({
  shiftId,
  vacancyData,
  onClose,
}: UseShiftOwnerActionsParams) => {
  const { t } = useTranslation()
  const { showToast } = useToast()
  const { deleteShift, isLoading: isDeleting } = useDeleteShift()
  const [isEditOpen, setIsEditOpen] = useState(false)

  // Удалённой публикации показывать нечего — детали закрываем; итог виден в тосте,
  // он переживает закрытие шторки на любой странице.
  const remove = async () => {
    try {
      await deleteShift(String(shiftId))
    } catch {
      showToast(t('shift.deleteError'), 'error')
      return
    }
    showToast(t('shift.deleted'), 'success')
    onClose()
  }

  return {
    /** Форма редактирования заполняется из ответа API — без него править нечего. */
    canEdit: vacancyData != null && isEditableOwnerListing(vacancyData),
    isEditOpen,
    setIsEditOpen,
    isDeleting,
    remove,
  }
}
