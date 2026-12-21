import { describe, expect, it } from 'vitest'
import type { Purchase } from '@/services/api/purchasesApi'
import { earlierPaymentState } from './earlierPayment'

const purchase: Purchase = {
  id: 10,
  purchase_type: 'urgent_boost',
  status: 'succeeded',
  stars_paid: 100,
  consumed: false,
  consumed_at: null,
  created_at: '2026-12-01T10:00:00Z',
}

describe('earlierPaymentState', () => {
  it('покупок после оплаты нет — платёж ещё не дошёл', () => {
    expect(earlierPaymentState([purchase], 'urgent_boost', 10)).toBe('pending')
  })

  it('пользователь раньше ничего не покупал, список пуст — платёж ещё не дошёл', () => {
    expect(earlierPaymentState([], 'urgent_boost', 0)).toBe('pending')
  })

  it('новая покупка другого типа платежом не считается', () => {
    const slot: Purchase = { ...purchase, id: 11, purchase_type: 'vacancy_slot' }

    expect(earlierPaymentState([slot, purchase], 'urgent_boost', 10)).toBe('pending')
  })

  it('новая непотраченная покупка — платёж дошёл и ждёт применения', () => {
    const arrived: Purchase = { ...purchase, id: 11 }

    expect(earlierPaymentState([arrived, purchase], 'urgent_boost', 10)).toBe('available')
  })

  it('новая покупка уже потрачена', () => {
    const consumed: Purchase = {
      ...purchase,
      id: 11,
      consumed: true,
      consumed_at: '2026-12-01T10:05:00Z',
    }

    expect(earlierPaymentState([consumed, purchase], 'urgent_boost', 10)).toBe('spent')
  })

  it('новая покупка возвращена — применять нечего', () => {
    const refunded: Purchase = { ...purchase, id: 11, status: 'refunded' }

    expect(earlierPaymentState([refunded, purchase], 'urgent_boost', 10)).toBe('spent')
  })
})
