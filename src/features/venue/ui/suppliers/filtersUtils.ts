import { Package, Store, Truck, UtensilsCrossed } from 'lucide-react'
import type { GetUsersParams } from '@/services/api/usersApi'
import type { ActiveFilterItem } from '@/shared/types/active-filters'
import { getSupplierCategoryIcon } from '@/shared/constants/role-icons'
import { buildCityFilterChip, resolveFilterCity } from '@/shared/utils/filterChips'
import type { SupplierFilters } from './types'
import { getValidSupplierTypesForCategory } from './types'

/** Город для запроса: только явно выбранный в фильтре. */
export const resolveAppliedCity = (filters: SupplierFilters): string =>
  resolveFilterCity(filters.city)

/**
 * Параметры `GET /api/v1/users` для каталога: поставщик смотрит заведения, заведение —
 * поставщиков. Все выбранные значения уходят на сервер — он фильтрует всю выборку, а не
 * только загруженную порцию. Догрузка — рост `per_page` первой страницы.
 */
export const buildUsersQueryParams = (
  filters: SupplierFilters,
  isSupplierRole: boolean,
  perPage: number
): GetUsersParams => {
  const city = resolveAppliedCity(filters) || undefined

  if (isSupplierRole) {
    return {
      user_type: 'restaurant',
      city,
      restaurant_formats: filters.restaurantFormats.join(',') || undefined,
      cuisine_types: filters.cuisineTypes.join(',') || undefined,
      page: 1,
      per_page: perPage,
    }
  }

  const supplierCategory = filters.supplierType || undefined
  const supplierTypes = getValidSupplierTypesForCategory(
    filters.supplierType,
    filters.serviceCategories
  )

  return {
    user_type: 'supplier',
    city,
    supplier_category: supplierCategory,
    supplier_types: supplierTypes.join(',') || undefined,
    delivery_available: filters.delivery === 'all' ? undefined : filters.delivery === 'yes',
    page: 1,
    per_page: perPage,
  }
}

interface SupplierFilterLabels {
  getRestaurantFormatLabel: (value: string) => string
  getCuisineTypeLabel: (value: string) => string
  getSupplierTypeLabel: (value: string) => string
  deliveryYes: string
  deliveryNo: string
}

export const formatSupplierFiltersForDisplay = (
  filters: SupplierFilters,
  labels: SupplierFilterLabels,
  isSupplierRole: boolean
): ActiveFilterItem[] => {
  const result: ActiveFilterItem[] = []
  const cityChip = buildCityFilterChip(filters.city)
  if (cityChip) result.push(cityChip)

  if (isSupplierRole) {
    for (const format of filters.restaurantFormats) {
      result.push({
        id: `restaurantFormat:${format}`,
        label: labels.getRestaurantFormatLabel(format),
        icon: Store,
      })
    }

    for (const cuisine of filters.cuisineTypes) {
      result.push({
        id: `cuisine:${cuisine}`,
        label: labels.getCuisineTypeLabel(cuisine),
        icon: UtensilsCrossed,
      })
    }

    return result
  }

  if (filters.supplierType) {
    result.push({
      id: 'supplierType',
      label: labels.getSupplierTypeLabel(filters.supplierType),
      icon: Truck,
      variant: 'primary',
    })
  }

  const validSupplierTypes = filters.supplierType
    ? getValidSupplierTypesForCategory(filters.supplierType, filters.serviceCategories)
    : []

  for (const category of validSupplierTypes) {
    result.push({
      id: `serviceCategory:${category}`,
      label: labels.getSupplierTypeLabel(category),
      icon: getSupplierCategoryIcon(category),
    })
  }

  if (filters.delivery === 'yes') {
    result.push({
      id: 'delivery',
      label: labels.deliveryYes,
      icon: Package,
    })
  } else if (filters.delivery === 'no') {
    result.push({
      id: 'delivery',
      label: labels.deliveryNo,
      icon: Package,
    })
  }

  return result
}

export const removeSupplierFilter = (
  filters: SupplierFilters,
  filterId: string
): SupplierFilters => {
  const next: SupplierFilters = {
    ...filters,
    serviceCategories: [...filters.serviceCategories],
    restaurantFormats: [...filters.restaurantFormats],
    cuisineTypes: [...filters.cuisineTypes],
  }

  if (filterId === 'city') {
    next.city = ''
  } else if (filterId === 'supplierType') {
    next.supplierType = null
    next.serviceCategories = []
  } else if (filterId.startsWith('serviceCategory:')) {
    const category = filterId.slice('serviceCategory:'.length)
    next.serviceCategories = next.serviceCategories.filter(item => item !== category)
  } else if (filterId.startsWith('restaurantFormat:')) {
    const format = filterId.slice('restaurantFormat:'.length)
    next.restaurantFormats = next.restaurantFormats.filter(item => item !== format)
  } else if (filterId.startsWith('cuisine:')) {
    const cuisine = filterId.slice('cuisine:'.length)
    next.cuisineTypes = next.cuisineTypes.filter(item => item !== cuisine)
  } else if (filterId === 'delivery') {
    next.delivery = 'all'
  }

  return next
}
