import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { usePaidAction } from './usePaidAction'

const mocks = vi.hoisted(() => ({ requestPurchase: vi.fn() }))

vi.mock('./purchaseFlowContext', () => ({
  usePurchaseFlow: () => ({ requestPurchase: mocks.requestPurchase }),
}))
// Без пауз и с одной попыткой: проверяем порядок действий, а не тайминги.
vi.mock('./waitWithBackoff', () => ({
  waitWithBackoff: (attempt: (index: number) => Promise<unknown>) => attempt(0),
}))

const PAYMENT_REQUIRED = { status: 402, data: { purchase_type: 'urgent_boost', price: 100 } }

beforeEach(() => {
  vi.clearAllMocks()
})

describe('usePaidAction', () => {
  it('действие прошло без оплаты — покупка не открывается', async () => {
    const action = vi.fn().mockResolvedValue('ok')
    const { result } = renderHook(() => usePaidAction())

    await expect(result.current(action)).resolves.toEqual({ status: 'done', value: 'ok' })
    expect(mocks.requestPurchase).not.toHaveBeenCalled()
  })

  it('402 → покупка → действие повторяется и выполняется', async () => {
    const action = vi.fn().mockRejectedValueOnce(PAYMENT_REQUIRED).mockResolvedValueOnce('ok')
    mocks.requestPurchase.mockResolvedValue(true)
    const { result } = renderHook(() => usePaidAction())

    await expect(result.current(action)).resolves.toEqual({ status: 'done', value: 'ok' })
    expect(mocks.requestPurchase).toHaveBeenCalledWith(
      expect.objectContaining({ purchaseType: 'urgent_boost', price: 100 })
    )
    expect(action).toHaveBeenCalledTimes(2)
  })

  it('действие без результата после оплаты тоже считается выполненным', async () => {
    const action = vi.fn().mockRejectedValueOnce(PAYMENT_REQUIRED).mockResolvedValueOnce(undefined)
    mocks.requestPurchase.mockResolvedValue(true)
    const { result } = renderHook(() => usePaidAction())

    await expect(result.current(action)).resolves.toEqual({ status: 'done', value: undefined })
  })

  it('отказ от покупки — действие не повторяется', async () => {
    const action = vi.fn().mockRejectedValue(PAYMENT_REQUIRED)
    mocks.requestPurchase.mockResolvedValue(false)
    const { result } = renderHook(() => usePaidAction())

    await expect(result.current(action)).resolves.toEqual({ status: 'declined' })
    expect(action).toHaveBeenCalledTimes(1)
  })

  it('оплата прошла, но бэкенд её ещё не увидел — действие не выполнено', async () => {
    const action = vi.fn().mockRejectedValue(PAYMENT_REQUIRED)
    mocks.requestPurchase.mockResolvedValue(true)
    const { result } = renderHook(() => usePaidAction())

    await expect(result.current(action)).resolves.toEqual({ status: 'processing' })
  })

  it('ошибку, не связанную с оплатой, отдаёт вызывающему — и до оплаты, и после', async () => {
    const failed = { status: 500 }
    const { result } = renderHook(() => usePaidAction())

    await expect(result.current(vi.fn().mockRejectedValue(failed))).rejects.toBe(failed)

    mocks.requestPurchase.mockResolvedValue(true)
    const afterPayment = vi.fn().mockRejectedValueOnce(PAYMENT_REQUIRED).mockRejectedValue(failed)
    await expect(result.current(afterPayment)).rejects.toBe(failed)
    expect(mocks.requestPurchase).toHaveBeenCalledTimes(1)
  })
})
