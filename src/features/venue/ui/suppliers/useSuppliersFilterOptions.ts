import { useMemo } from 'react'
import { getSupplierProfile, getSupplierTypes } from '@/shared/utils/supplierProfile'
import {
  DEFAULT_SERVICE_CATEGORY_OPTIONS,
  DEFAULT_SUPPLIER_TYPES,
  SUPPLIER_TYPES_BY_CATEGORY,
  isSupplierCategory,
  type SupplierApiUser,
  type SupplierFilters,
} from './types'

interface UseSuppliersFilterOptionsParams {
  isSupplierRole: boolean
  supplierUsers: SupplierApiUser[]
  draftFilters: SupplierFilters
}

/**
 * Деривация опций фильтра поставщиков (каталог, который смотрит заведение):
 *  • supplierTypeOptions    — дефолты + категории из API;
 *  • serviceCategoryOptions — ограниченные выбранной категорией.
 *
 * Варианты фильтра заведений (форматы, кухни) сюда не входят: их отдаёт справочник
 * бэкенда, см. `RestaurantFilterSections`.
 *
 * SRP: чистая трансформация ответа API в опции; никакого state/effects.
 */
export const useSuppliersFilterOptions = ({
  isSupplierRole,
  supplierUsers,
  draftFilters,
}: UseSuppliersFilterOptionsParams) => {
  const supplierTypeOptions = useMemo(() => {
    if (isSupplierRole) return []
    const fromApi = supplierUsers
      .map(item => {
        const profile = getSupplierProfile(item)
        return profile?.supplier_category ?? profile?.supplier_type ?? null
      })
      .filter((value): value is string => Boolean(value))
    return Array.from(new Set([...DEFAULT_SUPPLIER_TYPES, ...fromApi]))
  }, [isSupplierRole, supplierUsers])

  const allServiceCategoryOptions = useMemo(() => {
    if (isSupplierRole) return []
    const fromApi = supplierUsers.flatMap(item => getSupplierTypes(getSupplierProfile(item)))
    return Array.from(new Set([...DEFAULT_SERVICE_CATEGORY_OPTIONS, ...fromApi]))
  }, [isSupplierRole, supplierUsers])

  const serviceCategoryOptions = useMemo(() => {
    if (isSupplierRole) return []
    const selectedCategory = draftFilters.supplierType
    if (!selectedCategory || !isSupplierCategory(selectedCategory)) {
      return allServiceCategoryOptions
    }
    const validByCategory = new Set(SUPPLIER_TYPES_BY_CATEGORY[selectedCategory])
    return allServiceCategoryOptions.filter(option => validByCategory.has(option))
  }, [allServiceCategoryOptions, draftFilters.supplierType, isSupplierRole])

  return {
    supplierTypeOptions,
    serviceCategoryOptions,
  }
}
