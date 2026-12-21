import type { Purchase, PurchaseType } from '@/services/api/purchasesApi'

/**
 * Что сервер знает о платеже, который пользователь уже сделал:
 *  • `pending`   — платёж до сервера ещё не дошёл;
 *  • `available` — дошёл, покупка ждёт применения;
 *  • `spent`     — дошёл, покупка уже потрачена или возвращена.
 */
export type EarlierPaymentState = 'pending' | 'available' | 'spent'

/**
 * Ищет в списке покупок ту, что появилась после оплаты.
 *
 * @param purchases   покупки пользователя (`GET /purchases`)
 * @param type        тип оплаченной покупки
 * @param lastKnownId id самой новой покупки, известной до оплаты (0 — покупок не было)
 */
export const earlierPaymentState = (
  purchases: Purchase[],
  type: PurchaseType,
  lastKnownId: number
): EarlierPaymentState => {
  const arrived = purchases.filter(
    purchase => purchase.purchase_type === type && purchase.id > lastKnownId
  )
  if (arrived.length === 0) return 'pending'

  const isAvailable = arrived.some(
    purchase => purchase.status === 'succeeded' && !purchase.consumed
  )
  return isAvailable ? 'available' : 'spent'
}
