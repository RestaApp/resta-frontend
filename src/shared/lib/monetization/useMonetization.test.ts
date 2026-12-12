import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import type { Plan } from '@/services/api/subscriptionsApi'
import { isPlanFeatureLocked, useMonetization } from './useMonetization'

// vi.mock хойстится выше импортов — спаи создаём через vi.hoisted.
const mocks = vi.hoisted(() => ({ useGetCurrentSubscriptionQuery: vi.fn() }))

vi.mock('@/services/api/subscriptionsApi', () => ({
  useGetCurrentSubscriptionQuery: mocks.useGetCurrentSubscriptionQuery,
}))

const supplierPro: Plan = {
  name: 'supplier_pro',
  features: { analytics: true, price_list: true },
}

const respond = (data: Record<string, unknown> | undefined, isLoading = false) =>
  mocks.useGetCurrentSubscriptionQuery.mockReturnValue({
    data: data ? { success: true, data } : undefined,
    isLoading,
    refetch: vi.fn(),
  })

describe('useMonetization', () => {
  beforeEach(() => {
    mocks.useGetCurrentSubscriptionQuery.mockReset()
  })

  it('пока ответа нет — монетизация выключена, плана и лимитов нет', () => {
    respond(undefined, true)

    const { result } = renderHook(() => useMonetization())

    expect(result.current).toMatchObject({
      enabled: false,
      plan: null,
      subscription: null,
      usage: null,
      terms: null,
      isLoading: true,
    })
  })

  it('поля monetization_enabled нет в ответе (старый бэкенд) — считаем выключенной', () => {
    respond({ subscription: null, plan: supplierPro, usage: {} })

    const { result } = renderHook(() => useMonetization())

    expect(result.current.enabled).toBe(false)
  })

  it('отдаёт состояние с бэкенда: фаза бесплатных лимитов', () => {
    const usage = { monthly_boosts: { used: 0, limit: 1, remaining: 1 } }
    respond({ subscription: null, plan: supplierPro, monetization_enabled: false, usage })

    const { result } = renderHook(() => useMonetization())

    expect(result.current).toMatchObject({ enabled: false, plan: supplierPro, usage })
  })

  it('отдаёт условия монетизации как прислал бэкенд', () => {
    const terms = { pro: { plan_name: 'supplier_pro', price: 750 } }
    respond({ subscription: null, plan: supplierPro, usage: null, terms })

    const { result } = renderHook(() => useMonetization())

    expect(result.current.terms).toEqual(terms)
  })

  it('отдаёт состояние с бэкенда: полная монетизация', () => {
    respond({ subscription: null, plan: supplierPro, monetization_enabled: true, usage: null })

    const { result } = renderHook(() => useMonetization())

    expect(result.current).toMatchObject({ enabled: true, usage: null })
  })

  it('передаёт skip в запрос', () => {
    respond(undefined)

    renderHook(() => useMonetization({ skip: true }))

    expect(mocks.useGetCurrentSubscriptionQuery).toHaveBeenCalledWith(undefined, { skip: true })
  })
})

describe('isPlanFeatureLocked', () => {
  it('план не загружен — замка нет', () => {
    expect(isPlanFeatureLocked(null, 'price_list')).toBe(false)
  })

  it('фича есть в действующем плане — замка нет', () => {
    expect(isPlanFeatureLocked(supplierPro, 'price_list')).toBe(false)
  })

  it('фичи нет или она выключена — замок', () => {
    const free: Plan = { ...supplierPro, name: 'supplier_free', features: { price_list: false } }

    expect(isPlanFeatureLocked(free, 'price_list')).toBe(true)
    expect(isPlanFeatureLocked(free, 'analytics')).toBe(true)
  })
})
