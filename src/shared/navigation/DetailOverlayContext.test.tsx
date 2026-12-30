import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DetailOverlayProvider } from './DetailOverlayContext'
import { useDetailOverlay } from './overlayContextHooks'

const wrapper = ({ children }: { children: ReactNode }) => (
  <DetailOverlayProvider>{children}</DetailOverlayProvider>
)

describe('DetailOverlayProvider', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/')
    vi.restoreAllMocks()
  })

  it('не добавляет одинаковую вакансию в history повторно', () => {
    const pushState = vi.spyOn(window.history, 'pushState')
    const { result } = renderHook(() => useDetailOverlay(), { wrapper })

    act(() => {
      result.current.openVacancyDetail(42)
      result.current.openVacancyDetail(42)
      result.current.openVacancyDetail(42)
    })

    expect(pushState).toHaveBeenCalledTimes(1)
    expect(window.location.pathname).toBe('/vacancy/42')
  })

  it('добавляет новый маршрут при переходе к другой вакансии', () => {
    const pushState = vi.spyOn(window.history, 'pushState')
    const { result } = renderHook(() => useDetailOverlay(), { wrapper })

    act(() => {
      result.current.openVacancyDetail(42)
      result.current.openVacancyDetail(43)
    })

    expect(pushState).toHaveBeenCalledTimes(2)
    expect(window.location.pathname).toBe('/vacancy/43')
  })

  it('детали, открытые страницей, рисует сама страница', () => {
    const { result } = renderHook(() => useDetailOverlay(), { wrapper })

    act(() => {
      result.current.openShiftDetail(42)
    })

    expect(result.current.pageOverlay).toEqual({ type: 'shift', id: 42 })
    expect(result.current.isDeepLinked).toBe(false)
  })

  // Иначе страница, в списке которой есть эта публикация, откроет вторую шторку
  // поверх общей.
  it('глобальные детали странице не видны — их рисует только общий renderer', () => {
    const { result } = renderHook(() => useDetailOverlay(), { wrapper })

    act(() => {
      result.current.openGlobalShiftDetail(42)
    })

    expect(result.current.pageOverlay).toBeNull()
    expect(result.current.overlay).toEqual({ type: 'shift', id: 42 })
  })

  it('те же детали, открытые повторно как глобальные, уходят от страницы к общему renderer', () => {
    const { result } = renderHook(() => useDetailOverlay(), { wrapper })

    act(() => {
      result.current.openShiftDetail(42)
      result.current.openGlobalShiftDetail(42)
    })

    expect(result.current.pageOverlay).toBeNull()
    expect(result.current.isDeepLinked).toBe(true)
  })

  it('помечает глобальные детали как доступные для общего renderer', () => {
    const { result } = renderHook(() => useDetailOverlay(), { wrapper })

    act(() => {
      result.current.openGlobalShiftDetail(42)
    })

    expect(result.current.overlay).toEqual({ type: 'shift', id: 42 })
    expect(result.current.isDeepLinked).toBe(true)
    expect(window.location.pathname).toBe('/shift/42')
  })

  it('профиль, открытый из глобального UI, рисует общий renderer, а не страница', () => {
    const { result } = renderHook(() => useDetailOverlay(), { wrapper })

    act(() => {
      result.current.openGlobalUserProfile(15)
    })

    expect(result.current.overlay).toEqual({ type: 'user', id: 15 })
    expect(result.current.pageOverlay).toBeNull()
    expect(result.current.isDeepLinked).toBe(true)
    expect(window.location.pathname).toBe('/user/15')
  })
})
