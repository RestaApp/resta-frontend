import { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useGetUsersQuery } from '@/services/api/usersApi'
import { useLabels } from '@/shared/i18n/hooks'
import { useCities } from '@/shared/lib/hooks/useCities'
import { computeHasMore, usePaginatedFilterState } from '@/shared/lib/hooks/usePaginatedFilterState'
import { useAppSelector } from '@/store/hooks'
import { selectSelectedRole, selectUserCity } from '@/store/slices/userSlice'
import { APP_EVENTS } from '@/shared/utils/appEvents'
import { useDetailOverlay } from '@/shared/navigation/overlayContextHooks'
import {
  buildUsersQueryParams,
  formatSupplierFiltersForDisplay,
  removeSupplierFilter,
} from './filtersUtils'
import { mapRestaurantUsersToItems, mapSupplierUsersToItems } from './mappers'
import {
  DEFAULT_SUPPLIER_FILTERS,
  SUPPLIERS_PER_PAGE,
  type RestaurantApiUser,
  type SupplierApiUser,
  type SupplierFilters,
} from './types'
import { useSuppliersFilterOptions } from './useSuppliersFilterOptions'

/**
 * Контроллер страницы поставщиков/ресторанов.
 *
 * SRP: вся логика state, query‑params, маппингов, фильтров и списков опций.
 * UI‑компонент использует только результат `useVenueSuppliersPageModel()`.
 */
export const useVenueSuppliersPageModel = () => {
  const { t } = useTranslation()
  const { getSupplierTypeLabel, getRestaurantFormatLabel, getCuisineTypeLabel } = useLabels()
  const { cities, isLoading: isCitiesLoading } = useCities({ enabled: true })
  const userCity = useAppSelector(selectUserCity)
  const selectedRole = useAppSelector(selectSelectedRole)
  const isSupplierRole = selectedRole === 'supplier'

  const defaultFilters = useMemo(
    () => ({
      ...DEFAULT_SUPPLIER_FILTERS,
      city: userCity?.trim() || '',
    }),
    [userCity]
  )

  const { openUserProfile, closeOverlay, pageOverlay } = useDetailOverlay()
  const selectedUserId = pageOverlay?.type === 'user' ? pageOverlay.id : null

  const {
    appliedFilters,
    draftFilters,
    setDraftFilters,
    visibleCount,
    isFiltersOpen,
    setIsFiltersOpen,
    incrementVisibleCount,
    handleResetFilters,
    handleRemoveFilter,
    handleResetDraftFilters,
    handleApplyFilters,
  } = usePaginatedFilterState<SupplierFilters>({
    defaultFilters,
    pageSize: SUPPLIERS_PER_PAGE,
    removeFilter: removeSupplierFilter,
    createResetFilters: filters => ({ ...filters, city: '' }),
    openAppEvent: APP_EVENTS.OPEN_SUPPLIERS_FILTERS,
    openFiltersOnAppEvent: true,
  })

  const queryParams = useMemo(
    () => buildUsersQueryParams(appliedFilters, isSupplierRole, visibleCount),
    [appliedFilters, isSupplierRole, visibleCount]
  )

  const { data, isLoading, isFetching, isError, refetch } = useGetUsersQuery(queryParams)

  const { supplierUsers, restaurantUsers } = useMemo(() => {
    const apiData = data?.data
    // Форма записей определяется нашим же `user_type` в queryParams (restaurant ↔ supplier),
    // поэтому ветвление по роли безопасно по построению. Дополнительно отсеиваем
    // некорректные записи (без числового id), чтобы не передавать мусор в мапперы.
    const valid = Array.isArray(apiData)
      ? apiData.filter(item => !!item && typeof item === 'object' && typeof item.id === 'number')
      : []
    if (isSupplierRole) {
      return {
        supplierUsers: [] as SupplierApiUser[],
        restaurantUsers: valid as RestaurantApiUser[],
      }
    }
    return {
      supplierUsers: valid as SupplierApiUser[],
      restaurantUsers: [] as RestaurantApiUser[],
    }
  }, [data?.data, isSupplierRole])

  const suppliers = useMemo(
    () =>
      isSupplierRole
        ? mapRestaurantUsersToItems(restaurantUsers, t, getRestaurantFormatLabel)
        : mapSupplierUsersToItems(supplierUsers, t, getSupplierTypeLabel),
    [
      getRestaurantFormatLabel,
      getSupplierTypeLabel,
      isSupplierRole,
      restaurantUsers,
      supplierUsers,
      t,
    ]
  )

  const pagination = data?.pagination || data?.meta
  const hasMore = computeHasMore(pagination, suppliers.length)

  const { supplierTypeOptions, serviceCategoryOptions } = useSuppliersFilterOptions({
    isSupplierRole,
    supplierUsers,
    draftFilters,
  })

  const activeFilters = useMemo(
    () =>
      formatSupplierFiltersForDisplay(
        appliedFilters,
        {
          getRestaurantFormatLabel,
          getCuisineTypeLabel,
          getSupplierTypeLabel,
          deliveryYes: t('venueUi.suppliers.filters.deliveryYes', { defaultValue: 'С доставкой' }),
          deliveryNo: t('venueUi.suppliers.filters.deliveryNo', { defaultValue: 'Без доставки' }),
        },
        isSupplierRole
      ),
    [
      appliedFilters,
      getRestaurantFormatLabel,
      getSupplierTypeLabel,
      getCuisineTypeLabel,
      isSupplierRole,
      t,
    ]
  )

  const handleLoadMore = useCallback(() => {
    if (isLoading || isFetching || !hasMore) return
    incrementVisibleCount()
  }, [hasMore, incrementVisibleCount, isFetching, isLoading])

  const handleOpenDetails = useCallback(
    (id: number) => {
      openUserProfile(id)
    },
    [openUserProfile]
  )

  const handleCloseDetails = useCallback(() => {
    closeOverlay()
  }, [closeOverlay])

  return {
    isSupplierRole,
    getSupplierTypeLabel,
    cities,
    isCitiesLoading,
    isLoading,
    isFetching,
    isError,
    refetch,
    list: suppliers,
    suppliersCount: suppliers.length,
    hasMore,
    activeFilters,
    handleLoadMore,
    handleResetFilters,
    handleRemoveFilter,
    selectedUserId,
    handleOpenDetails,
    handleCloseDetails,
    isFiltersOpen,
    setIsFiltersOpen,
    draftFilters,
    setDraftFilters,
    handleApplyFilters,
    handleResetDraftFilters,
    supplierTypeOptions,
    serviceCategoryOptions,
  }
}
