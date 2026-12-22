import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import '@/shared/i18n/config'
import { CityAutocompleteField } from './CityAutocompleteField'

// Список городов поле получает через options; собственная загрузка справочника здесь не нужна.
vi.mock('@/shared/lib/hooks/useCities', () => ({
  useCities: () => ({ cities: [], isLoading: false }),
}))

describe('CityAutocompleteField · ошибка под полем', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('город не из справочника: после ухода с поля — своя ошибка поля', () => {
    render(<CityAutocompleteField value="Атлантида" onChange={vi.fn()} options={['Минск']} />)

    fireEvent.blur(screen.getByRole('combobox'))
    act(() => vi.advanceTimersByTime(250))

    expect(screen.getByRole('alert')).toHaveTextContent('Город не найден. Выберите из списка')
  })

  it('ошибка от формы заменяет ошибку поля, а не встаёт второй строкой', () => {
    render(
      <CityAutocompleteField
        value="Атлантида"
        onChange={vi.fn()}
        options={['Минск']}
        error="Выберите город из списка"
      />
    )

    fireEvent.blur(screen.getByRole('combobox'))
    act(() => vi.advanceTimersByTime(250))

    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(screen.getByRole('alert')).toHaveTextContent('Выберите город из списка')
  })
})
