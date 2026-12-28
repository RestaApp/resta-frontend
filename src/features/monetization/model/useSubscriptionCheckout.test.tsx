import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { Provider } from 'react-redux'
import { configureStore } from '@reduxjs/toolkit'
import { api } from '@/shared/api/api'
import { analyticsApi } from '@/services/api/analyticsApi'
import { useSubscriptionCheckout } from './useSubscriptionCheckout'

// vi.mock хойстится выше импортов — спаи создаём через vi.hoisted.
const mocks = vi.hoisted(() => ({ openTelegramInvoice: vi.fn(), showToast: vi.fn() }))

vi.mock('@/services/auth', () => ({
  authService: { getToken: () => null, logout: vi.fn() },
}))
vi.mock('@/shared/utils/telegram', async importOriginal => ({
  ...(await importOriginal<typeof import('@/shared/utils/telegram')>()),
  openTelegramInvoice: mocks.openTelegramInvoice,
}))
vi.mock('@/shared/utils/haptics', () => ({ triggerHapticFeedback: vi.fn() }))
vi.mock('@/shared/lib/hooks/useToast', () => ({
  useToast: () => ({ showToast: mocks.showToast }),
}))
// Подтверждение подписки спрашиваем один раз, без пауз между попытками.
vi.mock('@/shared/lib/monetization/waitWithBackoff', () => ({
  waitWithBackoff: (attempt: (index: number) => Promise<unknown>) => attempt(0),
}))

const ANALYTICS_PATH = '/api/v1/analytics/my'
const CURRENT_SUBSCRIPTION_PATH = '/api/v1/subscriptions/current'

const urlOf = (input: RequestInfo | URL): string =>
  typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url

const fetchMock = vi.fn()
const analyticsRequests = () =>
  fetchMock.mock.calls.filter(([input]) => urlOf(input).includes(ANALYTICS_PATH)).length

// Сервер стенда: что вернёт GET /subscriptions/current, задаёт каждый пример.
const respondWithSubscription = (subscription: { status: string } | null) =>
  fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
    const url = urlOf(input)
    const data = url.includes(ANALYTICS_PATH)
      ? { total_views: 6, analytics_locked: true, summary: null, breakdown: null }
      : url.includes(CURRENT_SUBSCRIPTION_PATH)
        ? { subscription }
        : { invoice_url: 'https://t.me/$invoice' }
    return new Response(JSON.stringify({ success: true, data }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  })

// Покупка PRO при открытой карточке аналитики (подписка на GET /analytics/my).
const upgradeWithAnalyticsOpen = async () => {
  const store = configureStore({
    reducer: { [api.reducerPath]: api.reducer },
    middleware: gDM => gDM().concat(api.middleware),
  })
  const analytics = store.dispatch(analyticsApi.endpoints.getMyAnalytics.initiate())
  await analytics
  const { result } = renderHook(() => useSubscriptionCheckout(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <Provider store={store}>{children}</Provider>
    ),
  })

  const upgraded = await act(() => result.current.upgrade('supplier_pro'))
  await Promise.all(store.dispatch(api.util.getRunningQueriesThunk()))
  analytics.unsubscribe()
  return upgraded
}

beforeEach(() => {
  vi.clearAllMocks()
  globalThis.fetch = fetchMock as never
})

describe('useSubscriptionCheckout — аналитика профиля после оплаты PRO', () => {
  it('оплата подтверждена — открытая аналитика запрашивается заново', async () => {
    mocks.openTelegramInvoice.mockResolvedValue('paid')
    respondWithSubscription({ status: 'active' })

    const upgraded = await upgradeWithAnalyticsOpen()

    expect(upgraded).toBe(true)
    expect(analyticsRequests()).toBe(2)
  })

  it('оплата прошла, но подписка ещё не подтверждена — аналитика не перезапрашивается', async () => {
    mocks.openTelegramInvoice.mockResolvedValue('paid')
    respondWithSubscription(null)

    const upgraded = await upgradeWithAnalyticsOpen()

    expect(upgraded).toBe(false)
    expect(analyticsRequests()).toBe(1)
  })

  it('оплата отменена — аналитика не перезапрашивается', async () => {
    mocks.openTelegramInvoice.mockResolvedValue('cancelled')
    respondWithSubscription(null)

    const upgraded = await upgradeWithAnalyticsOpen()

    expect(upgraded).toBe(false)
    expect(analyticsRequests()).toBe(1)
  })
})
