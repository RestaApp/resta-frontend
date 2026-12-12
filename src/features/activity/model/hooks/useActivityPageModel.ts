import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  useGetMyShiftsQuery,
  useGetAppliedShiftsQuery,
  FULL_LIST_PER_PAGE,
} from '@/services/api/shiftsApi'
import type { VacancyApiItem } from '@/services/api/shiftsApi'
import { useToast } from '@/shared/lib/hooks/useToast'
import { useAppSelector } from '@/store/hooks'
import { selectSelectedRole } from '@/store/slices/userSlice'
import { normalizeVacanciesResponse } from '@/shared/shifts/normalizeShiftsResponse'
import { useProfileCompleteness } from '@/shared/lib/hooks/useProfileCompleteness'
import { useAuth } from '@/app/contexts/auth'
import { APP_EVENTS, onAppEvent } from '@/shared/utils/appEvents'
import { findEditableEmployeeShift, hasActiveEmployeeShift } from '@/shared/shifts/activeShift'
import type { ActivityTab } from '@/shared/types/activity.types'

export type { ActivityTab } from '@/shared/types/activity.types'

export const useActivityPageModel = (defaultTab: ActivityTab = 'applications') => {
  const { t } = useTranslation()
  const { isAuthenticated } = useAuth()
  const selectedRole = useAppSelector(selectSelectedRole)
  const isVenue = selectedRole === 'venue'
  const isSupplier = selectedRole === 'supplier'
  const activeTab = defaultTab

  const {
    data,
    isLoading,
    isError,
    refetch: refetchMyShifts,
  } = useGetMyShiftsQuery(undefined, {
    skip: !isAuthenticated,
    refetchOnFocus: false,
  })
  const {
    data: appliedData,
    isLoading: isAppliedLoading,
    refetch: refetchAppliedShifts,
  } = useGetAppliedShiftsQuery(
    { per_page: FULL_LIST_PER_PAGE },
    {
      skip: isVenue || isSupplier || !isAuthenticated,
      refetchOnFocus: false,
    }
  )

  const shifts = useMemo(() => normalizeVacanciesResponse(data), [data])
  const appliedShifts = useMemo(() => normalizeVacanciesResponse(appliedData), [appliedData])

  const { showToast } = useToast()
  const profileCompleteness = useProfileCompleteness()

  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [editingShift, setEditingShift] = useState<VacancyApiItem | null>(null)

  const refreshList = useCallback(async () => {
    if (isVenue || isSupplier) {
      await refetchMyShifts()
      return
    }
    await Promise.all([refetchMyShifts(), refetchAppliedShifts()])
  }, [isSupplier, isVenue, refetchMyShifts, refetchAppliedShifts])

  const closeDrawer = useCallback(() => {
    setIsDrawerOpen(false)
    setEditingShift(null)
  }, [])

  const openDrawer = useCallback(() => {
    setIsDrawerOpen(true)
  }, [])

  const handleOpenAddShiftFromEvent = useCallback(() => {
    if (isVenue) return
    if (!isVenue && !isSupplier && hasActiveEmployeeShift(shifts)) {
      showToast(
        t('activity.employeeActiveShiftLimit', {
          defaultValue: 'Можно создать только одну активную смену.',
        }),
        'warning'
      )
      return
    }
    if (!profileCompleteness.isActionReady) {
      showToast(
        t('venueUi.profileRequiredToCreate', {
          defaultValue: 'Чтобы создавать вакансии и смены, сначала заполните профиль.',
        }),
        'warning'
      )
      return
    }
    openDrawer()
  }, [isSupplier, isVenue, openDrawer, profileCompleteness.isActionReady, shifts, showToast, t])

  useEffect(() => {
    return onAppEvent(APP_EVENTS.OPEN_ACTIVITY_ADD_SHIFT, () => handleOpenAddShiftFromEvent())
  }, [handleOpenAddShiftFromEvent])

  useEffect(() => {
    if (isVenue) return
    return onAppEvent(APP_EVENTS.OPEN_ACTIVITY_EDIT_SHIFT, () => {
      // Иконка в шапке открывает только активную публикацию, которую ещё можно
      // редактировать — как на экране деталей.
      const found = findEditableEmployeeShift(shifts)
      if (!found) return
      setEditingShift(found)
      setIsDrawerOpen(true)
    })
  }, [isVenue, shifts])

  return {
    activeTab,
    isLoading,
    isAppliedLoading,
    isError,
    shifts,
    appliedShifts,
    refreshList,
    showToast,
    isDrawerOpen,
    setIsDrawerOpen,
    editingShift,
    setEditingShift,
    closeDrawer,
    openDrawer,
  }
}
