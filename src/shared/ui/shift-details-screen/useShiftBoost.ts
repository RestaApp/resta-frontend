import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { useBoostShiftMutation } from '@/services/api/purchasesApi'
import type { VacancyApiItem } from '@/services/api/shiftsApi'
import { formatBoostDeadline, getOwnerShiftListingStatus } from '@/shared/shifts/ownerShiftDisplay'
import type { Shift } from '@/shared/shifts/types'
import { useSingleFlight } from '@/shared/lib/hooks/useSingleFlight'
import { useToast } from '@/shared/lib/hooks/useToast'
import { useMonetization } from '@/shared/lib/monetization/useMonetization'
import { usePaidAction, type PaidActionOutcome } from '@/shared/lib/monetization/usePaidAction'
import { triggerHapticFeedback } from '@/shared/utils/haptics'

interface UseShiftBoostParams {
  shift: Shift
  vacancyData?: VacancyApiItem | null
  isOwner: boolean
}

/**
 * Буст публикации глазами владельца: можно ли бустить, что сказать в подтверждении,
 * до какого момента действует текущий буст и сам запрос.
 *
 * Срочность и её срок считает бэкенд (`urgent`, `boosted_until`) — здесь они только
 * читаются: пока буст действует, новый не предлагаем.
 */
export const useShiftBoost = ({ shift, vacancyData, isOwner }: UseShiftBoostParams) => {
  const { t } = useTranslation()
  const { showToast } = useToast()
  const runPaid = usePaidAction()
  const [boostShift] = useBoostShiftMutation()

  // Остаток бесплатных бустов (`monthly_boosts`). Виден только владельцу, пока бэкенд
  // отдаёт usage (фаза бесплатных лимитов).
  const { usage, terms } = useMonetization({ skip: !isOwner })
  const monthlyBoosts = usage?.monthly_boosts
  const freeBoosts = monthlyBoosts && monthlyBoosts.remaining > 0 ? monthlyBoosts : null
  // Цены буста в плане нет (`price: null`) и бесплатных не осталось — бустить нечем.
  // Пока условия не пришли, кнопку не прячем: отказ в оплате вернёт сам запрос.
  const isUnavailable = terms?.boost?.price === null && !freeBoosts

  // PATCH /boost; при 402 → покупка urgent_boost → повтор.
  const boost = useCallback(async () => {
    let outcome: PaidActionOutcome<unknown>
    try {
      outcome = await runPaid(() => boostShift(shift.id).unwrap())
    } catch {
      // Ошибку, не связанную с оплатой, экран не показывает — как и раньше.
      return
    }

    if (outcome.status === 'declined') return
    if (outcome.status === 'processing') {
      showToast(t('monetization.purchase.processing'), 'error')
      return
    }
    triggerHapticFeedback('success')
    showToast(t('monetization.boost.success'), 'success')
  }, [shift.id, boostShift, runPaid, showToast, t])

  // Буст занят на весь сценарий — с окном покупки и ожиданием платежа, — иначе повторное
  // нажатие открыло бы покупку второй раз.
  const { isRunning: isBoosting, run } = useSingleFlight(boost)

  // Продвигать есть смысл, пока публикация ищет кандидата. Статус считаем по ответу API:
  // `shift.listingStatus` заполняет только список владельца, а детали открываются ещё
  // из ленты, уведомлений и по прямой ссылке.
  const listingStatus = vacancyData ? getOwnerShiftListingStatus(vacancyData) : null
  const isPromotable = isOwner && listingStatus !== 'filled' && listingStatus !== 'closed'
  const isUrgent = shift.urgent === true

  const confirmDescription = [
    shift.boostDurationHours
      ? t('monetization.boost.confirmDuration', {
          duration: t('shift.durationHours', { count: shift.boostDurationHours }),
        })
      : null,
    freeBoosts ? t('monetization.boost.confirmFree', { remaining: freeBoosts.remaining }) : null,
    t('monetization.boost.confirmNoRefund'),
  ]
    .filter(Boolean)
    .join(' ')

  return {
    canBoost: isPromotable && !isUrgent && !isUnavailable,
    /** «5 дек., 14:30» — пока буст действует; иначе пусто. */
    urgentUntil: isPromotable && isUrgent ? formatBoostDeadline(shift.boostedUntil) : '',
    freeBoosts,
    confirmDescription,
    isBoosting,
    run,
  }
}
