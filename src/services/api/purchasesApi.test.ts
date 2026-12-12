import { beforeEach, describe, expect, it, vi } from 'vitest'
import { configureStore } from '@reduxjs/toolkit'
import { api } from '@/shared/api/api'
import { purchasesApi } from './purchasesApi'
import { subscriptionsApi } from './subscriptionsApi'

vi.mock('@/services/auth', () => ({
  authService: { getToken: () => null, logout: vi.fn() },
}))

const USAGE_PATH = '/api/v1/subscriptions/current'

const makeStore = () =>
  configureStore({
    reducer: { [api.reducerPath]: api.reducer },
    middleware: gDM => gDM().concat(api.middleware),
  })

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })

const urlOf = (input: RequestInfo | URL): string =>
  typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url

const fetchMock = vi.fn()
beforeEach(() => {
  vi.clearAllMocks()
  globalThis.fetch = fetchMock as never
})

const usageCalls = () =>
  fetchMock.mock.calls.filter(([input]) => urlOf(input).includes(USAGE_PATH)).length

// Свежий Response на каждый вызов: тело читается один раз.
const respondToBoostWith = (boostResponse: () => Response) =>
  fetchMock.mockImplementation(async (input: RequestInfo | URL) =>
    urlOf(input).includes(USAGE_PATH)
      ? jsonResponse({ success: true, data: { usage: null } })
      : boostResponse()
  )

// Активная подписка на /subscriptions/current — без неё инвалидация тега не вызовет рефетч.
const boostWithSubscribedUsage = async () => {
  const store = makeStore()
  const usage = store.dispatch(subscriptionsApi.endpoints.getCurrentSubscription.initiate())
  await usage
  await store.dispatch(purchasesApi.endpoints.boostShift.initiate(42))
  await Promise.all(store.dispatch(api.util.getRunningQueriesThunk()))
  usage.unsubscribe()
}

describe('boostShift — счётчик бесплатных бустов', () => {
  it('после успешного буста перезапрашивает остаток лимитов', async () => {
    respondToBoostWith(() =>
      jsonResponse({ success: true, data: { id: 42, urgent: true, status: 'open' } })
    )

    await boostWithSubscribedUsage()

    expect(usageCalls()).toBe(2)
  })

  it('отказ в бусте (402) лимит не тратит — остаток не перезапрашивается', async () => {
    respondToBoostWith(() => jsonResponse({ success: false, error: 'purchase_required' }, 402))

    await boostWithSubscribedUsage()

    expect(usageCalls()).toBe(1)
  })
})
