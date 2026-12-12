import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { useAppDispatch } from '@/store/hooks'

import { useFeedFiltersState } from '../hooks/useFeedFiltersState'
import { useShiftActions } from '../hooks/useShiftActions'
import { useFeedApplyFlow } from '../hooks/useFeedApplyFlow'
import { useFeedDetailsController } from '../hooks/useFeedDetailsController'
import { useFeedFiltersController } from '../hooks/useFeedFiltersController'
import { useFeedListController } from '../hooks/useFeedListController'
import { useFeedSelectionController } from '../hooks/useFeedSelectionController'

import type { FeedType } from '@/shared/shifts/types'
import type { TabOption } from '@/components/ui/tabs'

export const useFeedPageModel = () => {
  const { t } = useTranslation()
  const dispatch = useAppDispatch()

  const feedTypeOptions = useMemo<TabOption<FeedType>[]>(
    () => [
      { id: 'jobs', label: t('tabs.feed.jobs') },
      { id: 'shifts', label: t('tabs.feed.shifts') },
    ],
    [t]
  )

  const {
    feedType,
    setFeedType,
    advancedFilters,
    setAdvancedFilters,
    shiftsAdvancedFilters,
    jobsAdvancedFilters,
    setShiftsAdvancedFilters,
    setJobsAdvancedFilters,
    selectedShiftId,
    setSelectedShiftId,
    isFiltersOpen,
    setIsFiltersOpen,
    resetFilters,
  } = useFeedFiltersState()

  const {
    appliedShiftsSet,
    appliedApplicationsMap,
    appliedStatusMap,
    getApplicationId,
    handleApply,
    handleCancel,
    isShiftLoading,
  } = useShiftActions()

  const {
    profileAlert,
    closeProfileAlert,
    openProfileEdit,
    applicationSuccess,
    closeApplicationSuccess,
    applyFromDetails,
  } = useFeedApplyFlow({
    dispatch,
    t,
    handleApply,
  })

  const { openShiftDetails, closeShiftDetails, openApplicationsAfterApply, searchMoreAfterApply } =
    useFeedDetailsController({
      selectedShiftId,
      setSelectedShiftId,
      closeApplicationSuccess,
    })

  const {
    hasActiveFilters: hasActiveFiltersFlag,
    activeFilters,
    closeFilters,
    applyAdvancedFilters,
    removeFilter,
  } = useFeedFiltersController({
    feedType,
    advancedFilters,
    setAdvancedFilters,
    shiftsAdvancedFilters,
    jobsAdvancedFilters,
    setShiftsAdvancedFilters,
    setJobsAdvancedFilters,
    setIsFiltersOpen,
  })

  const {
    activeList,
    filteredShifts: listShifts,
    emptyMessage,
    emptyDescription,
    onRefresh,
  } = useFeedListController({
    feedType,
    shiftsAdvancedFilters,
    jobsAdvancedFilters,
    hasActiveFilters: hasActiveFiltersFlag,
  })

  // Статус/ID отклика на карточках — из getAppliedShifts (см. useAppliedShifts):
  // накопленные страницы getVacancies после accept/reject могут хранить устаревший
  // my_application, и карточка показывала бы «в обработке» у отклонённой заявки.
  const filteredShifts = useMemo(
    () =>
      listShifts.map(shift => {
        const freshStatus = appliedStatusMap[shift.id]
        const freshApplicationId = appliedApplicationsMap[shift.id]
        if (freshStatus === undefined && freshApplicationId === undefined) return shift
        if (
          (freshStatus === undefined || freshStatus === shift.applicationStatus) &&
          (freshApplicationId === undefined || freshApplicationId === shift.applicationId)
        ) {
          return shift
        }
        return {
          ...shift,
          applicationStatus: freshStatus ?? shift.applicationStatus,
          applicationId: freshApplicationId ?? shift.applicationId,
        }
      }),
    [listShifts, appliedStatusMap, appliedApplicationsMap]
  )

  const {
    selectedVacancy,
    selectedShift,
    applicationSuccessShift,
    isApplied,
    getApplicationId: getApplicationIdStable,
    getApplicationStatus: getApplicationStatusStable,
  } = useFeedSelectionController({
    activeList,
    selectedShiftId,
    applicationSuccessShiftId: applicationSuccess.shiftId,
    appliedShiftsSet,
    appliedApplicationsMap,
    appliedStatusMap,
    getApplicationId,
  })

  return {
    feedType,
    setFeedType,
    feedTypeOptions,
    hasActiveFilters: hasActiveFiltersFlag,
    emptyMessage,
    emptyDescription,
    activeFilters,
    resetFilters,
    removeFilter,

    filteredShifts,
    activeList,
    onRefresh,
    advancedFilters,
    openShiftDetails,

    selectedShiftId,
    selectedShift,
    selectedVacancy,
    closeShiftDetails,
    applyFromDetails,
    applicationSuccess,
    applicationSuccessShift,
    closeApplicationSuccess,
    openApplicationsAfterApply,
    searchMoreAfterApply,
    handleCancel,
    isApplied,
    getApplicationId: getApplicationIdStable,
    getApplicationStatus: getApplicationStatusStable,
    isShiftLoading,

    profileAlert,
    closeProfileAlert,
    openProfileEdit,

    isFiltersOpen,
    closeFilters,
    applyAdvancedFilters,
    isVacancy: feedType === 'jobs',
  }
}
