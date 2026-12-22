import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import '@/shared/i18n/config'
import { useCityAutocomplete } from './useCityAutocomplete'

vi.mock('@/shared/lib/hooks/useCities', () => ({
  useCities: () => ({ cities: [], isLoading: false }),
}))

describe('city autocomplete focus', () => {
  afterEach(() => vi.useRealTimers())

  it('opens on first focus and keeps the list open after quick refocus', () => {
    vi.useFakeTimers()
    const { result } = renderHook(() =>
      useCityAutocomplete({ value: '', onChange: vi.fn(), options: ['Минск'] })
    )
    act(() => result.current.handleInputFocus())
    expect(result.current.hasSuggestions).toBe(true)
    act(() => result.current.handleInputBlur())
    act(() => result.current.handleInputFocus())
    act(() => vi.advanceTimersByTime(250))
    expect(result.current.showSuggestions).toBe(true)
    expect(result.current.isFocused).toBe(true)
  })

  it('does not validate stale text after selecting a city', () => {
    vi.useFakeTimers()
    const onChange = vi.fn()
    const { result } = renderHook(() =>
      useCityAutocomplete({ value: 'x', onChange, options: ['Минск'] })
    )
    act(() => result.current.handleInputBlur())
    act(() => result.current.handleCitySelect('Минск'))
    act(() => vi.advanceTimersByTime(250))
    expect(result.current.isValid).toBe(true)
    expect(onChange).toHaveBeenCalledExactlyOnceWith('Минск')
  })

  it('cleans up pending validation on unmount', () => {
    vi.useFakeTimers()
    const { result, unmount } = renderHook(() =>
      useCityAutocomplete({ value: '', onChange: vi.fn(), options: [] })
    )
    act(() => result.current.handleInputBlur())
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('city autocomplete: typed text on blur', () => {
  afterEach(() => vi.useRealTimers())

  it('replaces the text with the catalog city right on blur, before the timer fires', () => {
    vi.useFakeTimers()
    const onChange = vi.fn()
    const { result } = renderHook(() =>
      useCityAutocomplete({ value: 'минск', onChange, options: ['Минск', 'Гродно'] })
    )

    act(() => result.current.handleInputBlur())

    expect(onChange).toHaveBeenCalledExactlyOnceWith('Минск')
  })

  it('completes the only city that matches the text', () => {
    vi.useFakeTimers()
    const onChange = vi.fn()
    const { result } = renderHook(() =>
      useCityAutocomplete({ value: 'Грод', onChange, options: ['Минск', 'Гродно'] })
    )

    act(() => result.current.handleInputBlur())
    act(() => vi.advanceTimersByTime(250))

    expect(onChange).toHaveBeenCalledExactlyOnceWith('Гродно')
    expect(result.current.isValid).toBe(true)
  })

  it('several cities match: keeps the text and asks to pick one', () => {
    vi.useFakeTimers()
    const onChange = vi.fn()
    const { result } = renderHook(() =>
      useCityAutocomplete({ value: 'Мин', onChange, options: ['Минск', 'Минеральные Воды'] })
    )

    act(() => result.current.handleInputBlur())
    act(() => vi.advanceTimersByTime(250))

    expect(onChange).not.toHaveBeenCalled()
    expect(result.current.errorMessage).toBe('Выберите город из списка')
  })

  it('no city matches: keeps the text and says the city is not found', () => {
    vi.useFakeTimers()
    const onChange = vi.fn()
    const { result } = renderHook(() =>
      useCityAutocomplete({ value: 'Атлантида', onChange, options: ['Минск', 'Гродно'] })
    )

    act(() => result.current.handleInputBlur())
    act(() => vi.advanceTimersByTime(250))

    expect(onChange).not.toHaveBeenCalled()
    expect(result.current.isValid).toBe(false)
    expect(result.current.errorMessage).toBe('Город не найден. Выберите из списка')
  })

  it('a city picked from the list is left as it is', () => {
    vi.useFakeTimers()
    const onChange = vi.fn()
    const { result } = renderHook(() =>
      useCityAutocomplete({ value: 'Минск', onChange, options: ['Минск', 'Гродно'] })
    )

    act(() => result.current.handleInputBlur())
    act(() => vi.advanceTimersByTime(250))

    expect(onChange).not.toHaveBeenCalled()
    expect(result.current.isValid).toBe(true)
  })
})
