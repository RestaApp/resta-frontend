import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import '@/shared/i18n/config'
import { RestaurantFilterSections } from './RestaurantFilterSections'
import { DEFAULT_SUPPLIER_FILTERS, type SupplierFilters } from './types'

const catalog = (data: string[]) => ({
  data: { data },
  isLoading: false,
  isError: false,
  refetch: vi.fn(),
})

const mocks = vi.hoisted(() => ({
  formats: {} as Record<string, unknown>,
  cuisines: {} as Record<string, unknown>,
}))

vi.mock('@/services/api/rolesApi', () => ({
  useGetRestaurantFormatsQuery: () => mocks.formats,
  useGetCuisineTypesQuery: () => mocks.cuisines,
}))

const Sections = ({ initial = DEFAULT_SUPPLIER_FILTERS }: { initial?: SupplierFilters }) => {
  const [draftFilters, setDraftFilters] = useState(initial)
  return <RestaurantFilterSections draftFilters={draftFilters} setDraftFilters={setDraftFilters} />
}

beforeEach(() => {
  mocks.formats = catalog(['cafe', 'bar'])
  mocks.cuisines = catalog(['italian', 'japanese'])
})

describe('RestaurantFilterSections', () => {
  it('показывает весь справочник форматов и кухонь', () => {
    render(<Sections />)

    expect(screen.getByRole('button', { name: 'Выбрать: Кафе' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Выбрать: Бар' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Выбрать: Итальянская' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Выбрать: Японская' })).toBeInTheDocument()
  })

  it('нажатие выбирает вариант, повторное — снимает выбор', () => {
    render(<Sections />)
    const cafe = screen.getByRole('button', { name: 'Выбрать: Кафе' })

    fireEvent.click(cafe)
    expect(cafe).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(cafe)
    expect(cafe).toHaveAttribute('aria-pressed', 'false')
  })

  it('варианты, выбранные раньше, отмечены', () => {
    render(
      <Sections
        initial={{
          ...DEFAULT_SUPPLIER_FILTERS,
          restaurantFormats: ['bar'],
          cuisineTypes: ['japanese'],
        }}
      />
    )

    expect(screen.getByRole('button', { name: 'Выбрать: Бар' })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    expect(screen.getByRole('button', { name: 'Выбрать: Японская' })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    expect(screen.getByRole('button', { name: 'Выбрать: Кафе' })).toHaveAttribute(
      'aria-pressed',
      'false'
    )
  })

  it('справочник кухонь не загрузился — сообщение и «Повторить», форматы на месте', () => {
    const refetch = vi.fn()
    mocks.cuisines = { data: undefined, isLoading: false, isError: true, refetch }
    render(<Sections />)

    expect(screen.getByText('Не удалось загрузить варианты')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Выбрать: Кафе' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it('пока справочник загружается, сообщения об ошибке нет', () => {
    mocks.formats = { data: undefined, isLoading: true, isError: false, refetch: vi.fn() }
    mocks.cuisines = { data: undefined, isLoading: true, isError: false, refetch: vi.fn() }
    render(<Sections />)

    expect(screen.queryByText('Не удалось загрузить варианты')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Выбрать: Кафе' })).not.toBeInTheDocument()
  })
})
