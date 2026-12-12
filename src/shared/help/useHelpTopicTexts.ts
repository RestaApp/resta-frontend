import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import type { BoostTerms, Usage } from '@/services/api/subscriptionsApi'
import { useRoleCategory } from '@/shared/lib/hooks/useRoleCategory'
import { useMonetization } from '@/shared/lib/monetization/useMonetization'
import { HELP_TOPICS, type HelpTopic } from './helpTopics'

interface HelpTopicTexts {
  body: string
  /** Строка про оплату; null — показывать нечего. */
  paid: string | null
}

/**
 * Заголовок темы справки в формулировке роли. Условий монетизации не запрашивает:
 * его показывают и там, где справка ещё не открыта (иконка «?»).
 */
export const useHelpTopicTitle = (topic: HelpTopic): string => {
  const { t } = useTranslation()
  const role = useRoleCategory()

  return t(`help.${topic}.title`, { context: role })
}

/**
 * Основной текст и строка про оплату темы справки для текущего пользователя.
 *
 * Формулировка зависит от роли: заголовок (`useHelpTopicTitle`) и основной текст берутся из
 * варианта роли (`title_employee`, `body_employee`), а если его нет — из общего ключа. Вариант
 * заводят, когда у роли другие слова («замена» вместо «смены») или другие правила.
 *
 * Условия монетизации — из GET /subscriptions/current: цены и сроки в `terms`, бесплатные
 * лимиты в `usage`. Бэкенд отдаёт их уже для роли и фазы пользователя, здесь они только
 * подставляются в переводы. Пока условий нет (загрузка, ошибка, роли не предлагается),
 * зависящая от них фраза не показывается.
 */
export const useHelpTopicTexts = (topic: HelpTopic): HelpTopicTexts => {
  const { t } = useTranslation()
  const role = useRoleCategory()
  const { enabled, terms, usage } = useMonetization()
  const texts: HelpTopicTexts = {
    body: t(`help.${topic}.body`, { context: role }),
    paid: null,
  }

  switch (HELP_TOPICS[topic].paid) {
    case 'boost': {
      const boost = terms?.boost
      if (!boost) return texts
      const duration = boostDurationText(t, topic, boost)
      return {
        ...texts,
        body: duration ? `${texts.body} ${duration}` : texts.body,
        paid: boostPaidText(t, topic, boost.price, freeBoostsPerMonth(usage)),
      }
    }
    case 'pro':
      return {
        ...texts,
        paid: enabled && terms?.pro ? t(`help.${topic}.paid`, { price: terms.pro.price }) : null,
      }
    case 'monetization':
      return { ...texts, paid: enabled ? t(`help.${topic}.paid`) : null }
    default:
      return texts
  }
}

/** Срок буста: один, если роль публикует один тип, иначе — по типам. */
const boostDurationText = (t: TFunction, topic: HelpTopic, { duration_hours }: BoostTerms) => {
  const hours = (count?: number) => (count ? t('shift.durationHours', { count }) : null)
  const replacement = hours(duration_hours.replacement)
  const vacancy = hours(duration_hours.vacancy)

  if (replacement && vacancy) return t(`help.${topic}.durationByType`, { replacement, vacancy })
  const single = replacement ?? vacancy
  return single ? t(`help.${topic}.duration`, { duration: single }) : null
}

/**
 * Бесплатных бустов в месяц. `usage` нет — бесплатных лимитов нет вовсе (полная монетизация): 0.
 * `usage` есть, а лимита бустов в нём нет — бесплатные бусты не ограничены: null.
 */
const freeBoostsPerMonth = (usage: Usage | null) => {
  if (!usage) return 0
  return usage.monthly_boosts?.limit ?? null
}

/** Цена буста и бесплатные бусты; null — цены нет или бесплатные бусты не ограничены. */
const boostPaidText = (
  t: TFunction,
  topic: HelpTopic,
  price: BoostTerms['price'],
  freePerMonth: number | null
) => {
  if (price == null || freePerMonth == null) return null

  return freePerMonth > 0
    ? t(`help.${topic}.paid`, { count: freePerMonth, price })
    : t(`help.${topic}.paidFull`, { price })
}
