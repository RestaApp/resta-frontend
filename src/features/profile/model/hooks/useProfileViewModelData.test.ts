import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useProfileViewModelData } from './useProfileViewModelData'

// vi.mock хойстится выше импортов — спаи создаём через vi.hoisted.
const mocks = vi.hoisted(() => ({
  useUserProfile: vi.fn(),
  useGetMyAnalyticsQuery: vi.fn(),
  useGetCurrentSubscriptionQuery: vi.fn(),
}))

vi.mock('@/app/contexts/auth', () => ({ useAuth: () => ({ isAuthenticated: true }) }))
vi.mock('@/shared/lib/hooks/useUserProfile', () => ({ useUserProfile: mocks.useUserProfile }))
vi.mock('@/services/api/shiftsApi', () => ({
  useGetMyShiftsQuery: () => ({ data: undefined }),
}))
vi.mock('@/services/api/analyticsApi', () => ({
  useGetMyAnalyticsQuery: mocks.useGetMyAnalyticsQuery,
}))
vi.mock('@/services/api/subscriptionsApi', () => ({
  useGetCurrentSubscriptionQuery: mocks.useGetCurrentSubscriptionQuery,
}))
vi.mock('@/shared/i18n/hooks', () => ({
  useLabels: () => ({
    getEmployeePositionLabel: (position: string) => position,
    getRestaurantFormatLabel: (format: string) => format,
    getCuisineTypeLabel: (cuisine: string) => cuisine,
    getSpecializationLabel: (specialization: string) => specialization,
    getSupplierTypeLabel: (type: string) => type,
  }),
}))

describe('useProfileViewModelData — GET /analytics/my', () => {
  beforeEach(() => {
    mocks.useGetMyAnalyticsQuery.mockReset()
    mocks.useGetCurrentSubscriptionQuery.mockReturnValue({ data: undefined })
  })

  it.each(['employee', 'restaurant'])('роль %s: ряд «за месяц» строится из summary', role => {
    mocks.useUserProfile.mockReturnValue({
      userProfile: { id: 3, role, name: 'Профиль' },
      isLoading: false,
    })
    mocks.useGetMyAnalyticsQuery.mockReturnValue({
      data: {
        data: {
          total_views: 40,
          analytics_locked: false,
          summary: { views_this_month: 15, contact_clicks_this_month: 4 },
          breakdown: null,
          hiring: null,
        },
      },
    })

    const { result } = renderHook(() => useProfileViewModelData())

    expect(result.current.profileViewModel?.analyticsKpis.map(kpi => kpi.value)).toEqual([15, 4])
  })

  it('заведение: сводка по найму берётся из раздела hiring', () => {
    const hiring = {
      hires_total: 12,
      pending_applications: 3,
      current_month: { publications: 2, views: 48, applications: 6, hires: 1 },
      previous_month: { publications: 1, views: 40, applications: 9, hires: 2 },
      first_application_seconds: 10_800,
    }
    mocks.useUserProfile.mockReturnValue({
      userProfile: { id: 3, role: 'restaurant', name: 'Заведение' },
      isLoading: false,
    })
    mocks.useGetMyAnalyticsQuery.mockReturnValue({
      data: {
        data: { total_views: 40, analytics_locked: false, summary: null, breakdown: null, hiring },
      },
    })

    const { result } = renderHook(() => useProfileViewModelData())

    expect(result.current.venueHiring).toEqual(hiring)
  })

  it('пока ответ аналитики не пришёл, сводки по найму нет', () => {
    mocks.useUserProfile.mockReturnValue({
      userProfile: { id: 3, role: 'restaurant', name: 'Заведение' },
      isLoading: false,
    })
    mocks.useGetMyAnalyticsQuery.mockReturnValue({ data: undefined })

    const { result } = renderHook(() => useProfileViewModelData())

    expect(result.current.venueHiring).toBeNull()
  })

  it('поставщик: summary не приходит — ряда «за месяц» и плиток рейтинга нет', () => {
    mocks.useUserProfile.mockReturnValue({
      userProfile: { id: 3, role: 'supplier', name: 'Поставщик' },
      isLoading: false,
    })
    mocks.useGetMyAnalyticsQuery.mockReturnValue({
      data: {
        data: {
          total_views: 40,
          analytics_locked: true,
          summary: null,
          breakdown: null,
          hiring: null,
        },
      },
    })

    const { result } = renderHook(() => useProfileViewModelData())

    expect(result.current.profileViewModel?.analyticsKpis).toEqual([])
    expect(result.current.profileViewModel?.kpis).toEqual([])
  })
})

describe('useProfileViewModelData — пункт «Настройки уведомлений»', () => {
  const subscriptionWithNewRestaurants = (allowed: boolean) => ({
    data: { data: { plan: { features: { new_restaurant_notifications: allowed } } } },
  })

  beforeEach(() => {
    mocks.useGetMyAnalyticsQuery.mockReturnValue({ data: undefined })
  })

  it.each(['employee', 'restaurant'])('роль %s: пункт есть, план не запрашивается', role => {
    mocks.useUserProfile.mockReturnValue({
      userProfile: { id: 3, role, name: 'Профиль' },
      isLoading: false,
    })
    mocks.useGetCurrentSubscriptionQuery.mockReturnValue({ data: undefined })

    const { result } = renderHook(() => useProfileViewModelData())

    expect(result.current.showNotificationSettings).toBe(true)
    expect(mocks.useGetCurrentSubscriptionQuery).toHaveBeenCalledWith(undefined, { skip: true })
  })

  it('поставщик, план даёт уведомления о новых заведениях: пункт есть', () => {
    mocks.useUserProfile.mockReturnValue({
      userProfile: { id: 3, role: 'supplier', name: 'Поставщик' },
      isLoading: false,
    })
    mocks.useGetCurrentSubscriptionQuery.mockReturnValue(subscriptionWithNewRestaurants(true))

    const { result } = renderHook(() => useProfileViewModelData())

    expect(result.current.showNotificationSettings).toBe(true)
  })

  it('поставщик без PRO: настраивать нечего — пункта нет', () => {
    mocks.useUserProfile.mockReturnValue({
      userProfile: { id: 3, role: 'supplier', name: 'Поставщик' },
      isLoading: false,
    })
    mocks.useGetCurrentSubscriptionQuery.mockReturnValue(subscriptionWithNewRestaurants(false))

    const { result } = renderHook(() => useProfileViewModelData())

    expect(result.current.showNotificationSettings).toBe(false)
  })

  it('поставщик, план ещё не загружен: пункта нет', () => {
    mocks.useUserProfile.mockReturnValue({
      userProfile: { id: 3, role: 'supplier', name: 'Поставщик' },
      isLoading: false,
    })
    mocks.useGetCurrentSubscriptionQuery.mockReturnValue({ data: undefined })

    const { result } = renderHook(() => useProfileViewModelData())

    expect(result.current.showNotificationSettings).toBe(false)
  })
})
