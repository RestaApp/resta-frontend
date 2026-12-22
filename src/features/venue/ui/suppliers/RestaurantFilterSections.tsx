import type { Dispatch, SetStateAction } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { PROFILE_SECTION_LABEL_CLASS } from '@/components/ui/ui-patterns'
import { useGetCuisineTypesQuery, useGetRestaurantFormatsQuery } from '@/services/api/rolesApi'
import { useLabels } from '@/shared/i18n/hooks'
import { MultiSelectTagsList } from '@/shared/ui/MultiSelectTagsList'
import type { SupplierFilters } from './types'

interface CatalogFilterSectionProps {
  title: string
  options: string[]
  isLoading: boolean
  isError: boolean
  onRetry: () => void
  selectedValues: string[]
  onToggle: (value: string) => void
  getLabel: (value: string) => string
}

const CatalogFilterSection = ({
  title,
  options,
  isLoading,
  isError,
  onRetry,
  selectedValues,
  onToggle,
  getLabel,
}: CatalogFilterSectionProps) => {
  const { t } = useTranslation()

  return (
    <div className="ui-density-stack">
      <p className={PROFILE_SECTION_LABEL_CLASS}>{title}</p>
      {isError && options.length === 0 ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>{t('supplierUi.restaurants.filters.optionsLoadError')}</span>
          <Button type="button" variant="ghost" size="sm" onClick={onRetry}>
            {t('common.retry')}
          </Button>
        </div>
      ) : (
        <MultiSelectTagsList
          options={options}
          selectedValues={selectedValues}
          onToggle={onToggle}
          getLabel={getLabel}
          isLoading={isLoading}
          emptyMessage={t('common.noOptions')}
        />
      )}
    </div>
  )
}

const toggleValue = (values: string[], value: string): string[] =>
  values.includes(value) ? values.filter(item => item !== value) : [...values, value]

interface RestaurantFilterSectionsProps {
  draftFilters: SupplierFilters
  setDraftFilters: Dispatch<SetStateAction<SupplierFilters>>
}

/**
 * Секции «Формат заведения» и «Кухни» в фильтре каталога заведений.
 *
 * Варианты — справочники бэкенда целиком (те же, из которых заведение выбирает значения
 * в своём профиле), а не значения уже загруженных заведений: фильтр не пуст, пока
 * заведений нет, и не теряет вариант, который есть только у ещё не загруженных.
 */
export const RestaurantFilterSections = ({
  draftFilters,
  setDraftFilters,
}: RestaurantFilterSectionsProps) => {
  const { t } = useTranslation()
  const { getRestaurantFormatLabel, getCuisineTypeLabel } = useLabels()
  const formats = useGetRestaurantFormatsQuery()
  const cuisines = useGetCuisineTypesQuery()

  return (
    <>
      <CatalogFilterSection
        title={t('supplierUi.restaurants.filters.format')}
        options={formats.data?.data ?? []}
        isLoading={formats.isLoading}
        isError={formats.isError}
        onRetry={() => formats.refetch()}
        selectedValues={draftFilters.restaurantFormats}
        onToggle={value =>
          setDraftFilters(prev => ({
            ...prev,
            restaurantFormats: toggleValue(prev.restaurantFormats, value),
          }))
        }
        getLabel={getRestaurantFormatLabel}
      />
      <CatalogFilterSection
        title={t('supplierUi.restaurants.filters.cuisines')}
        options={cuisines.data?.data ?? []}
        isLoading={cuisines.isLoading}
        isError={cuisines.isError}
        onRetry={() => cuisines.refetch()}
        selectedValues={draftFilters.cuisineTypes}
        onToggle={value =>
          setDraftFilters(prev => ({
            ...prev,
            cuisineTypes: toggleValue(prev.cuisineTypes, value),
          }))
        }
        getLabel={getCuisineTypeLabel}
      />
    </>
  )
}
