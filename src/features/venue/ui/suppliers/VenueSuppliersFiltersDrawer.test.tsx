import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import '@/shared/i18n/config'
import { VenueSuppliersFiltersDrawer } from './VenueSuppliersFiltersDrawer'
import { DEFAULT_SUPPLIER_FILTERS } from './types'

vi.mock('@/app/contexts/telegram/useTelegramFullscreenOffset', () => ({
  useTelegramFullscreenOffset: () => ({ shouldApply: false }),
}))
// Поле города тянет авторизацию и геолокацию — к секциям фильтра отношения не имеет.
vi.mock('@/components/ui/city-autocomplete-field', () => ({ CityAutocompleteField: () => null }))
vi.mock('@/services/api/rolesApi', () => ({
  useGetRestaurantFormatsQuery: () => ({
    data: { data: ['cafe'] },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useGetCuisineTypesQuery: () => ({
    data: { data: ['italian'] },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}))

const renderDrawer = (mode: 'suppliers' | 'restaurants') =>
  render(
    <VenueSuppliersFiltersDrawer
      mode={mode}
      open
      onOpenChange={vi.fn()}
      draftFilters={DEFAULT_SUPPLIER_FILTERS}
      setDraftFilters={vi.fn()}
      supplierTypeOptions={['products']}
      serviceCategoryOptions={['meat']}
      cities={['Минск']}
      isCitiesLoading={false}
      getSupplierTypeLabel={value => value}
      onApply={vi.fn()}
      onReset={vi.fn()}
    />
  )

describe('VenueSuppliersFiltersDrawer', () => {
  it('поставщику показывает фильтр заведений: форматы и кухни из справочника', () => {
    renderDrawer('restaurants')

    expect(screen.getByText('Фильтры заведений')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Выбрать: Кафе' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Выбрать: Итальянская' })).toBeInTheDocument()
    expect(screen.queryByText('Тип поставщика')).not.toBeInTheDocument()
  })

  it('заведению показывает фильтр поставщиков без секций формата и кухни', () => {
    renderDrawer('suppliers')

    expect(screen.getByText('Фильтры поставщиков')).toBeInTheDocument()
    expect(screen.getByText('Тип поставщика')).toBeInTheDocument()
    expect(screen.queryByText('Формат заведения')).not.toBeInTheDocument()
    expect(screen.queryByText('Кухни')).not.toBeInTheDocument()
  })

  it('не предлагает отбор «Только активные»: неактивных поставщиков сервер не отдаёт', () => {
    renderDrawer('suppliers')

    expect(screen.getByText('Доставка')).toBeInTheDocument()
    expect(screen.queryByText('Только активные')).not.toBeInTheDocument()
  })
})
