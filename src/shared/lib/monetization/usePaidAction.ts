import { useCallback } from 'react'
import { parsePaymentRequired } from './paymentRequired'
import { usePurchaseFlow } from './purchaseFlowContext'
import { waitWithBackoff } from './waitWithBackoff'

export type PaidActionOutcome<T> =
  /** Действие выполнено — сразу или после оплаты. */
  | { status: 'done'; value: T }
  /** Бэкенд попросил оплату, пользователь от неё отказался. */
  | { status: 'declined' }
  /** Оплата прошла, но бэкенд её ещё не увидел: действие не выполнено. */
  | { status: 'processing' }

/**
 * Действие, за которое бэкенд может попросить оплату (402): покупка → повторы, пока до
 * бэкенда не дойдёт платёж (webhook Telegram приходит с задержкой).
 *
 * Если покупка уже оплачена, но ещё не применена, `requestPurchase` окно второй раз не
 * открывает — действие просто снова ждёт платёж. Ошибки, не связанные с оплатой,
 * пробрасывает вызывающему.
 */
export const usePaidAction = () => {
  const { requestPurchase } = usePurchaseFlow()

  return useCallback(
    async <T>(action: () => Promise<T>): Promise<PaidActionOutcome<T>> => {
      try {
        return { status: 'done', value: await action() }
      } catch (error: unknown) {
        const paymentInfo = parsePaymentRequired(error)
        if (!paymentInfo) throw error

        const paid = await requestPurchase(paymentInfo)
        if (!paid) return { status: 'declined' }

        // Повторный 402 — «платёж ещё не обработан»; результат в обёртке, потому что
        // само действие вправе вернуть пустое значение.
        const retried = await waitWithBackoff(async () => {
          try {
            return { value: await action() }
          } catch (retryError: unknown) {
            if (parsePaymentRequired(retryError)) return null
            throw retryError
          }
        })
        if (!retried) return { status: 'processing' }
        return { status: 'done', value: retried.value }
      }
    },
    [requestPurchase]
  )
}
