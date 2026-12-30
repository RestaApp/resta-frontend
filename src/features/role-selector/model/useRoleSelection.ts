/**
 * Хук для логики выбора основной роли
 */

import { useState, useCallback, useMemo } from 'react'
import { useAppSelector } from '@/store/hooks'
import { selectUserData } from '@/store/slices/userSlice'
import { useRoles } from './hooks/useRoles'
import { useUserPositions } from '@/shared/lib/hooks/useUserPositions'
import { useSupplierCategories } from './hooks/useSupplierCategories'
import { useRestaurantFormats } from './hooks/useRestaurantFormats'
import { mapRoleOptionsFromApi } from '@/shared/utils/roleMappers'
import { isEmployeeRole, isVerifiedRole, mapRoleFromApi } from '@/shared/utils/roles'
import type { UiRole } from '@/shared/types/roles.types'

interface UseRoleSelectionProps {
  onSelectRole: (role: UiRole) => void
}

export const useRoleSelection = ({ onSelectRole }: UseRoleSelectionProps) => {
  const [draftSelectedRole, setDraftSelectedRole] = useState<UiRole | null>(null)
  const [showTelegramConfirm, setShowTelegramConfirm] = useState(false)
  const [showEmployeeSubRoles, setShowEmployeeSubRoles] = useState(false)
  const [showSupplierCategory, setShowSupplierCategory] = useState(false)
  const [showRestaurantFormats, setShowRestaurantFormats] = useState(false)
  // Название заведения или компании. Вводят его на шаге контактов, а на сервер оно уходит
  // последним запросом, вместе с ролью (useSubRoleSubmission), поэтому между шагами живёт здесь.
  const [businessName, setBusinessName] = useState('')

  const userData = useAppSelector(selectUserData)
  const isUnverified = useMemo(() => {
    const apiRole = mapRoleFromApi(userData?.role)
    return !isVerifiedRole(apiRole)
  }, [userData?.role])

  const {
    roles,
    isLoading,
    isFetching,
    error,
    refetch: refetchRoles,
  } = useRoles({ skip: !isUnverified })

  const shouldLoadPositions = showEmployeeSubRoles && isUnverified

  const {
    positionsApi: employeeSubRoles,
    isLoading: isLoadingPositions,
    isFetching: isFetchingPositions,
    error: errorPositions,
    refetch: refetchPositions,
  } = useUserPositions({ enabled: shouldLoadPositions })

  const shouldLoadSupplierCategories = showSupplierCategory && isUnverified

  const {
    supplierCategories,
    isLoading: isLoadingSupplierCategories,
    isFetching: isFetchingSupplierCategories,
    error: errorSupplierCategories,
    refetch: refetchSupplierCategories,
  } = useSupplierCategories({ enabled: shouldLoadSupplierCategories })

  const shouldLoadRestaurantFormats = showRestaurantFormats && isUnverified

  const {
    restaurantFormats,
    isLoading: isLoadingRestaurantFormats,
    isFetching: isFetchingRestaurantFormats,
    error: errorRestaurantFormats,
    refetch: refetchRestaurantFormats,
  } = useRestaurantFormats({ enabled: shouldLoadRestaurantFormats })

  const mainRoles = useMemo(() => {
    if (roles.length === 0) {
      return []
    }
    return mapRoleOptionsFromApi(roles)
  }, [roles])

  const handleRoleSelect = useCallback((roleId: UiRole) => {
    setDraftSelectedRole(roleId)
  }, [])

  const handleRoleContinue = useCallback(() => {
    if (!draftSelectedRole) return
    setShowTelegramConfirm(true)
  }, [draftSelectedRole])

  const handleTelegramContinue = useCallback(() => {
    if (!draftSelectedRole) return

    setShowTelegramConfirm(false)

    if (isEmployeeRole(draftSelectedRole)) {
      setShowEmployeeSubRoles(true)
      return
    }

    if (draftSelectedRole === 'supplier') {
      setShowSupplierCategory(true)
      return
    }

    if (draftSelectedRole === 'venue') {
      setShowRestaurantFormats(true)
      return
    }

    onSelectRole(draftSelectedRole)
  }, [draftSelectedRole, onSelectRole])

  const handleBack = useCallback(() => {
    if (showEmployeeSubRoles) {
      setShowEmployeeSubRoles(false)
      setShowTelegramConfirm(true)
      return
    }

    if (showSupplierCategory) {
      setShowSupplierCategory(false)
      setShowTelegramConfirm(true)
      return
    }

    if (showRestaurantFormats) {
      setShowRestaurantFormats(false)
      setShowTelegramConfirm(true)
      return
    }

    if (showTelegramConfirm) {
      setShowTelegramConfirm(false)
      return
    }

    if (draftSelectedRole) {
      setDraftSelectedRole(null)
    }
  }, [
    draftSelectedRole,
    showEmployeeSubRoles,
    showSupplierCategory,
    showRestaurantFormats,
    showTelegramConfirm,
  ])

  return {
    selectedRole: draftSelectedRole,
    businessName,
    setBusinessName,
    showTelegramConfirm,
    showEmployeeSubRoles,
    showSupplierCategory,
    showRestaurantFormats,
    mainRoles,
    isLoading,
    isFetching,
    error,
    refetchRoles,
    employeeSubRoles,
    isLoadingPositions,
    isFetchingPositions,
    errorPositions,
    refetchPositions,
    supplierCategories,
    isLoadingSupplierCategories,
    isFetchingSupplierCategories,
    errorSupplierCategories,
    refetchSupplierCategories,
    restaurantFormats,
    isLoadingRestaurantFormats,
    isFetchingRestaurantFormats,
    errorRestaurantFormats,
    refetchRestaurantFormats,
    handleRoleSelect,
    handleRoleContinue,
    handleTelegramContinue,
    handleBack,
  }
}
