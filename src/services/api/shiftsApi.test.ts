import { beforeEach, describe, expect, it, vi } from 'vitest'
import { configureStore } from '@reduxjs/toolkit'
import { api } from '@/shared/api/api'
import {
  mergeVacanciesPages,
  serializeVacanciesQueryArgs,
  shiftsApi,
  type CreateShiftRequest,
  type VacanciesResponse,
} from './shiftsApi'
import { subscriptionsApi } from './subscriptionsApi'

vi.mock('@/services/auth', () => ({
  authService: { getToken: () => null, logout: vi.fn() },
}))

const createResponse = (
  ids: number[],
  pagination?: VacanciesResponse['pagination']
): VacanciesResponse => ({
  success: true,
  data: ids.map(id => ({
    id,
    title: `Shift ${id}`,
  })),
  pagination,
})

describe('shiftsApi getVacancies pagination helpers', () => {
  it('does not include page in cache key', () => {
    expect(
      serializeVacanciesQueryArgs({
        queryArgs: {
          shift_type: 'vacancy',
          city: 'Warsaw',
          per_page: 5,
          page: 1,
        },
      })
    ).toEqual({
      shift_type: 'vacancy',
      city: 'Warsaw',
      per_page: 5,
    })
  })

  it('appends new pages and upserts overlapping items', () => {
    const currentCache = createResponse([1, 2], {
      current_page: 1,
      next_page: 2,
      total_pages: 3,
    })
    const nextPage = createResponse([2, 3], {
      current_page: 2,
      next_page: 3,
      total_pages: 3,
    })

    mergeVacanciesPages(currentCache, nextPage, 2)

    expect(currentCache.data.map(item => item.id)).toEqual([1, 2, 3])
    expect(currentCache.pagination).toEqual(nextPage.pagination)
  })

  it('replaces cache on first page refresh', () => {
    const currentCache = createResponse([1, 2], {
      current_page: 2,
      next_page: 3,
      total_pages: 3,
    })
    const firstPage = createResponse([10, 11], {
      current_page: 1,
      next_page: 2,
      total_pages: 3,
    })

    expect(mergeVacanciesPages(currentCache, firstPage, 1)).toEqual(firstPage)
  })
})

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
const callsTo = (path: string) =>
  fetchMock.mock.calls.filter(([input]) => urlOf(input).includes(path)).length

describe('createShift — счётчики бесплатных лимитов', () => {
  const USAGE_PATH = '/api/v1/subscriptions/current'
  const request: CreateShiftRequest = {
    shift: { title: 'Официант', shift_type: 'vacancy', position: 'waiter' },
  }

  beforeEach(() => {
    vi.clearAllMocks()
    globalThis.fetch = fetchMock as never
  })

  // Свежий Response на каждый вызов: тело читается один раз.
  const respondToCreateWith = (createResponse: () => Response) =>
    fetchMock.mockImplementation(async (input: RequestInfo | URL) =>
      urlOf(input).includes(USAGE_PATH)
        ? jsonResponse({ success: true, data: { usage: null } })
        : createResponse()
    )

  // Активная подписка на /subscriptions/current — без неё инвалидация тега не вызовет рефетч.
  const createWithSubscribedUsage = async () => {
    const store = makeStore()
    const usage = store.dispatch(subscriptionsApi.endpoints.getCurrentSubscription.initiate())
    await usage
    await store.dispatch(shiftsApi.endpoints.createShift.initiate(request))
    await Promise.all(store.dispatch(api.util.getRunningQueriesThunk()))
    usage.unsubscribe()
  }

  it('после успешной публикации перезапрашивает остаток лимитов', async () => {
    respondToCreateWith(() => jsonResponse({ success: true, data: { id: 1 } }))

    await createWithSubscribedUsage()

    expect(callsTo(USAGE_PATH)).toBe(2)
  })

  it('отказ в публикации (402) лимит не тратит — остаток не перезапрашивается', async () => {
    respondToCreateWith(() => jsonResponse({ success: false, error: 'purchase_required' }, 402))

    await createWithSubscribedUsage()

    expect(callsTo(USAGE_PATH)).toBe(1)
  })
})

describe('deleteShift — отклики на удалённую публикацию', () => {
  const RECEIVED_PATH = '/api/v1/shift_applications/received'

  beforeEach(() => {
    vi.clearAllMocks()
    globalThis.fetch = fetchMock as never
  })

  // Список откликов заведения открыт на вкладке «Персонал», а удалить публикацию
  // можно из любых деталей — обновление не должно зависеть от страницы.
  it('после удаления перезапрашивает полученные отклики', async () => {
    fetchMock.mockImplementation(async () => jsonResponse({ success: true, data: [] }))
    const store = makeStore()
    const received = store.dispatch(shiftsApi.endpoints.getReceivedShiftApplications.initiate())
    await received
    expect(callsTo(RECEIVED_PATH)).toBe(1)

    await store.dispatch(shiftsApi.endpoints.deleteShift.initiate('42'))
    await Promise.all(store.dispatch(api.util.getRunningQueriesThunk()))

    expect(callsTo(RECEIVED_PATH)).toBe(2)
    received.unsubscribe()
  })
})
