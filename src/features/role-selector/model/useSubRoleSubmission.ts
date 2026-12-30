/**
 * Хук для логики отправки подролей (employee, supplier, restaurant)
 * PATCH /api/v1/users/:id — единая схема user + профильные атрибуты роли.
 */

import { useState, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { useUserUpdate, type UserSaveFailure } from './useUserUpdate'
import type { UiRole, EmployeeRole } from '@/shared/types/roles.types'
import type { EmployeeFormData } from './useEmployeeSubRoleSelector'
import { buildRegistrationUpdateUserRequest } from '@/shared/utils/buildRegistrationRequest'
import { triggerHapticFeedback } from '@/shared/utils/haptics'
import { useToast } from '@/shared/lib/hooks/useToast'

export interface SupplierOnboardingData {
  category: string
  types: string[]
}

export interface RestaurantOnboardingData {
  format: string
}

interface UseSubRoleSubmissionProps {
  /**
   * Название заведения или компании с шага контактов. Уходит на сервер здесь, тем же запросом,
   * что и роль: сохранённое раньше, оно осталось бы именем того, кто передумал и выбрал другую роль.
   */
  businessName: string
  onSelectRole: (role: UiRole) => void
  onError: (message: string) => void
}

export const useSubRoleSubmission = ({
  businessName,
  onSelectRole,
  onError,
}: UseSubRoleSubmissionProps) => {
  const [selectedSubRole, setSelectedSubRole] = useState<EmployeeRole | null>(null)
  const [selectedPositionValue, setSelectedPositionValue] = useState<string | null>(null)
  const [completedRole, setCompletedRole] = useState<UiRole | null>(null)

  const { t } = useTranslation()
  const { updateUserWithData } = useUserUpdate()
  const { showToast } = useToast()

  // Уведомление рисуется поверх любого шага, поэтому сбой виден там, где нажали кнопку.
  // На этом шаге всё выбирается из списков — исправить причину сервера пользователю нечем, поэтому
  // текст общий и на его языке; английский текст сервера уходит в журнал.
  const handleSaveError = useCallback(
    ({ serverMessages }: UserSaveFailure) => {
      showToast(t('saveErrorRetry'), 'error')
      onError(serverMessages.join(', '))
    },
    [showToast, t, onError]
  )

  const handleSubRoleSelect = useCallback((subRole: EmployeeRole, positionValue: string) => {
    setSelectedSubRole(subRole)
    setSelectedPositionValue(positionValue)
  }, [])

  const handleSubRoleContinue = useCallback(
    async (formData?: EmployeeFormData): Promise<boolean> => {
      if (!selectedSubRole) {
        return false
      }

      const updateData = buildRegistrationUpdateUserRequest({
        role: 'employee',
        position: selectedPositionValue,
        specializations: formData?.specializations,
      })

      const success = await updateUserWithData(
        updateData,
        () => {
          triggerHapticFeedback('success')
          setCompletedRole(selectedSubRole)
        },
        handleSaveError
      )

      return success
    },
    [selectedSubRole, selectedPositionValue, updateUserWithData, handleSaveError]
  )

  const handleSupplierContinue = useCallback(
    async (supplierData?: SupplierOnboardingData): Promise<boolean> => {
      if (!supplierData?.category) {
        return false
      }

      const updateData = buildRegistrationUpdateUserRequest({
        role: 'supplier',
        name: businessName,
        supplierCategory: supplierData.category,
        supplierTypes: supplierData.types,
      })

      const success = await updateUserWithData(
        updateData,
        () => {
          triggerHapticFeedback('success')
          setCompletedRole('supplier')
        },
        handleSaveError
      )

      return success
    },
    [businessName, updateUserWithData, handleSaveError]
  )

  const handleRestaurantFormatContinue = useCallback(
    async (formData?: RestaurantOnboardingData): Promise<boolean> => {
      if (!formData?.format) {
        return false
      }

      const updateData = buildRegistrationUpdateUserRequest({
        role: 'restaurant',
        name: businessName,
        restaurantFormat: formData.format,
      })

      const success = await updateUserWithData(
        updateData,
        () => {
          triggerHapticFeedback('success')
          setCompletedRole('venue')
        },
        handleSaveError
      )

      return success
    },
    [businessName, updateUserWithData, handleSaveError]
  )

  const resetSubRoleSelection = useCallback(() => {
    setSelectedSubRole(null)
    setSelectedPositionValue(null)
  }, [])

  const handleRegistrationComplete = useCallback(() => {
    if (!completedRole) return
    onSelectRole(completedRole)
    setCompletedRole(null)
  }, [completedRole, onSelectRole])

  return {
    selectedSubRole,
    handleSubRoleSelect,
    handleSubRoleContinue,
    handleSupplierContinue,
    handleRestaurantFormatContinue,
    completedRole,
    handleRegistrationComplete,
    resetSubRoleSelection,
  }
}
