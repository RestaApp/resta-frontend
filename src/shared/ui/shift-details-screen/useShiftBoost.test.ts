import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import '@/shared/i18n/config'
import type { VacancyApiItem } from '@/services/api/shiftsApi'
import type { Shift } from '@/shared/shifts/types'
import { useShiftBoost } from './useShiftBoost'

// vi.mock хойстится выше импортов — спаи создаём через vi.hoisted.
const mocks = vi.hoisted(() => ({
  boostShift: vi.fn(),
  requestPurchase: vi.fn(),
  showToast: vi.fn(),
  usage: null as { monthly_boosts: { used: number; limit: number; remaining: number } } | null,
  terms: null as {
    boost?: { price: number | null; duration_hours: Record<string, number> }
  } | null,
}))

vi.mock('@/services/api/purchasesApi', () => ({
  useBoostShiftMutation: () => [mocks.boostShift, { isLoading: false }],
}))
vi.mock('@/shared/lib/monetization/useMonetization', () => ({
  useMonetization: () => ({ usage: mocks.usage, terms: mocks.terms }),
}))
vi.mock('@/shared/lib/monetization/purchaseFlowContext', () => ({
  usePurchaseFlow: () => ({ requestPurchase: mocks.requestPurchase }),
}))
// Без пауз между попытками: проверяем порядок действий, а не тайминги.
vi.mock('@/shared/lib/monetization/waitWithBackoff', () => ({
  waitWithBackoff: (attempt: (index: number) => Promise<unknown>) => attempt(0),
}))
vi.mock('@/shared/lib/hooks/useToast', () => ({ useToast: () => ({ showToast: mocks.showToast }) }))
vi.mock('@/shared/utils/haptics', () => ({ triggerHapticFeedback: vi.fn() }))

const NO_REFUND = 'Буст не возвращается, даже если публикацию удалить или закрыть раньше.'
const PAYMENT_REQUIRED = { status: 402, data: { purchase_type: 'urgent_boost', price: 100 } }

const shift: Shift = {
  id: 42,
  restaurant: 'Тест',
  rating: 0,
  position: 'chef',
  date: '',
  time: '',
  pay: 120,
  currency: 'BYN',
  payPeriod: 'month',
  shiftType: 'vacancy',
  boostDurationHours: 72,
}

const renderBoost = (
  overrides: Partial<Shift> = {},
  isOwner = true,
  vacancyData?: VacancyApiItem
) => renderHook(() => useShiftBoost({ shift: { ...shift, ...overrides }, vacancyData, isOwner }))

const resolved = (value: unknown) => ({ unwrap: () => Promise.resolve(value) })
const rejected = (error: unknown) => ({ unwrap: () => Promise.reject(error) })

beforeEach(() => {
  vi.clearAllMocks()
  mocks.usage = null
  mocks.terms = null
})

describe('useShiftBoost · доступность буста', () => {
  it('владельцу обычной публикации буст доступен', () => {
    const { result } = renderBoost()

    expect(result.current.canBoost).toBe(true)
    expect(result.current.urgentUntil).toBe('')
  })

  it('пока буст действует, новый не предлагается — виден срок', () => {
    const boostedUntil = new Date(2026, 11, 5, 14, 30).toISOString()
    const { result } = renderBoost({ urgent: true, boostedUntil })

    expect(result.current.canBoost).toBe(false)
    expect(result.current.urgentUntil).toBe('5 дек., 14:30')
  })

  // Статус — из ответа API: детали по прямой ссылке открываются без `shift.listingStatus`.
  it.each(['filled', 'closed'] as const)(
    'публикацию со статусом %s не продвигаем и срок не показываем',
    status => {
      const boostedUntil = new Date(2026, 11, 5, 14, 30).toISOString()
      const { result } = renderBoost({ urgent: true, boostedUntil }, true, {
        id: 42,
        title: 'Тест',
        status,
      })

      expect(result.current.canBoost).toBe(false)
      expect(result.current.urgentUntil).toBe('')
    }
  )

  it('чужую публикацию бустить нельзя', () => {
    const { result } = renderBoost({}, false)

    expect(result.current.canBoost).toBe(false)
  })

  it('цены буста в плане нет и бесплатных не осталось — буст не предлагается', () => {
    mocks.terms = { boost: { price: null, duration_hours: { vacancy: 72 } } }
    mocks.usage = { monthly_boosts: { used: 1, limit: 1, remaining: 0 } }

    expect(renderBoost().result.current.canBoost).toBe(false)
  })

  it('цены буста в плане нет, но бесплатный остался — буст доступен', () => {
    mocks.terms = { boost: { price: null, duration_hours: { vacancy: 72 } } }
    mocks.usage = { monthly_boosts: { used: 0, limit: 1, remaining: 1 } }

    expect(renderBoost().result.current.canBoost).toBe(true)
  })

  it('цена буста есть — буст доступен и без бесплатных', () => {
    mocks.terms = { boost: { price: 100, duration_hours: { vacancy: 72 } } }

    expect(renderBoost().result.current.canBoost).toBe(true)
  })
})

describe('useShiftBoost · текст подтверждения', () => {
  it('вакансия без бесплатного буста — срок 72 часа и предупреждение о невозврате', () => {
    const { result } = renderBoost()

    expect(result.current.confirmDescription).toBe(
      `Публикация станет срочной на 72 часа. ${NO_REFUND}`
    )
    expect(result.current.freeBoosts).toBeNull()
  })

  it('смена с бесплатным бустом — срок 24 часа и списание из лимита', () => {
    mocks.usage = { monthly_boosts: { used: 0, limit: 1, remaining: 1 } }
    const { result } = renderBoost({ shiftType: 'replacement', boostDurationHours: 24 })

    expect(result.current.confirmDescription).toBe(
      `Публикация станет срочной на 24 часа. Спишется 1 бесплатный буст из 1. ${NO_REFUND}`
    )
    expect(result.current.freeBoosts).toEqual({ used: 0, limit: 1, remaining: 1 })
  })

  it('исчерпанный лимит бесплатным бустом не считается', () => {
    mocks.usage = { monthly_boosts: { used: 1, limit: 1, remaining: 0 } }
    const { result } = renderBoost()

    expect(result.current.freeBoosts).toBeNull()
    expect(result.current.confirmDescription).not.toContain('бесплатный')
  })

  it('без срока в ответе бэкенда остаётся только предупреждение о невозврате', () => {
    const { result } = renderBoost({ boostDurationHours: undefined })

    expect(result.current.confirmDescription).toBe(NO_REFUND)
  })
})

describe('useShiftBoost · запрос', () => {
  it('успешный буст — сообщение об успехе', async () => {
    mocks.boostShift.mockReturnValue(resolved({}))
    const { result } = renderBoost()

    await act(() => result.current.run())

    expect(mocks.boostShift).toHaveBeenCalledWith(42)
    expect(mocks.showToast).toHaveBeenCalledWith('Публикация стала срочной', 'success')
  })

  it('402 → покупка → повторный буст', async () => {
    mocks.boostShift
      .mockReturnValueOnce(rejected(PAYMENT_REQUIRED))
      .mockReturnValueOnce(resolved({}))
    mocks.requestPurchase.mockResolvedValue(true)
    const { result } = renderBoost()

    await act(() => result.current.run())

    expect(mocks.requestPurchase).toHaveBeenCalledWith(
      expect.objectContaining({ purchaseType: 'urgent_boost' })
    )
    expect(mocks.boostShift).toHaveBeenCalledTimes(2)
    expect(mocks.showToast).toHaveBeenCalledWith('Публикация стала срочной', 'success')
  })

  it('отказ от покупки — буст не повторяется, сообщений нет', async () => {
    mocks.boostShift.mockReturnValue(rejected(PAYMENT_REQUIRED))
    mocks.requestPurchase.mockResolvedValue(false)
    const { result } = renderBoost()

    await act(() => result.current.run())

    expect(mocks.boostShift).toHaveBeenCalledTimes(1)
    expect(mocks.showToast).not.toHaveBeenCalled()
  })

  it('оплата ещё не дошла до бэкенда — просим подождать', async () => {
    mocks.boostShift.mockReturnValue(rejected(PAYMENT_REQUIRED))
    mocks.requestPurchase.mockResolvedValue(true)
    const { result } = renderBoost()

    await act(() => result.current.run())

    expect(mocks.showToast).toHaveBeenCalledWith(
      'Оплата обрабатывается, попробуйте через минуту',
      'error'
    )
  })

  it('пока открыто окно покупки, буст занят и повторный запуск ничего не делает', async () => {
    let finishPurchase: (paid: boolean) => void = () => {}
    mocks.boostShift
      .mockReturnValueOnce(rejected(PAYMENT_REQUIRED))
      .mockReturnValueOnce(resolved({}))
    mocks.requestPurchase.mockReturnValue(
      new Promise<boolean>(resolve => (finishPurchase = resolve))
    )
    const { result } = renderBoost()

    let first: Promise<void> = Promise.resolve()
    await act(async () => {
      first = result.current.run()
      await Promise.resolve()
    })
    expect(result.current.isBoosting).toBe(true)

    act(() => {
      void result.current.run()
    })
    expect(mocks.boostShift).toHaveBeenCalledTimes(1)
    expect(mocks.requestPurchase).toHaveBeenCalledTimes(1)

    await act(async () => {
      finishPurchase(true)
      await first
    })
    expect(result.current.isBoosting).toBe(false)
    expect(mocks.boostShift).toHaveBeenCalledTimes(2)
  })

  it('отказ сервера, не связанный с оплатой, — сообщение об ошибке, покупка не открывается', async () => {
    mocks.boostShift.mockReturnValue(
      rejected({ status: 403, data: { success: false, errors: ['Access denied'] } })
    )
    const { result } = renderBoost()

    await act(() => result.current.run())

    expect(mocks.requestPurchase).not.toHaveBeenCalled()
    expect(mocks.showToast).toHaveBeenCalledWith('Не удалось сделать публикацию срочной.', 'error')
  })

  it('нет сети — то же сообщение об ошибке', async () => {
    mocks.boostShift.mockReturnValue(rejected({ status: 'FETCH_ERROR', error: 'Failed to fetch' }))
    const { result } = renderBoost()

    await act(() => result.current.run())

    expect(mocks.showToast).toHaveBeenCalledWith('Не удалось сделать публикацию срочной.', 'error')
  })

  it('сбой повтора после оплаты — сообщение об ошибке, а не тишина', async () => {
    mocks.boostShift
      .mockReturnValueOnce(rejected(PAYMENT_REQUIRED))
      .mockReturnValueOnce(rejected({ status: 500 }))
    mocks.requestPurchase.mockResolvedValue(true)
    const { result } = renderBoost()

    await act(() => result.current.run())

    expect(mocks.showToast).toHaveBeenCalledWith('Не удалось сделать публикацию срочной.', 'error')
    expect(mocks.showToast).not.toHaveBeenCalledWith('Публикация стала срочной', 'success')
  })
})
