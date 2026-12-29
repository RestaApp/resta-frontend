/**
 * Реестр тем контекстной справки («?»-хинты, #FAQ).
 * Контент — в i18n под `help.<topic>.*` (title/body/highlight/paid); у заголовка и основного
 * текста может быть вариант роли (`title_employee`, `body_employee`), иначе берётся общий ключ.
 * Здесь — только конфиг: когда показывать строку про оплату, есть ли хайлайт,
 * визуальный превью и кому тема показывается в FAQ (роль, фаза монетизации).
 * Готовые тексты темы собирает `useHelpTopicTexts`.
 */
import type { RoleCategory } from '@/shared/types/roles.types'

export type HelpTopic =
  | 'urgent'
  | 'pro'
  | 'limits'
  | 'accept'
  | 'priceList'
  | 'analytics'
  | 'venueStats'
  | 'shiftStats'
  | 'hiringStats'

/**
 * Какие условия монетизации показывает тема. Числа приходят с бэкенда
 * (`useMonetization().terms`), в переводах их нет:
 *  • `boost` — цена буста, бесплатные бусты в месяц и срок действия;
 *  • `pro` — цена PRO, при включённой полной монетизации роли;
 *  • `monetization` — строка без чисел, при включённой полной монетизации роли.
 */
type HelpTopicPaidMode = 'boost' | 'pro' | 'monetization'

export interface HelpTopicConfig {
  /** Какие условия монетизации показывает тема. */
  paid?: HelpTopicPaidMode
  /** Есть строка-хайлайт `help.<topic>.highlight`. */
  highlight?: boolean
  /** Визуальный превью внутри хинта. */
  preview?: 'urgentCard'
  /** Роли, которым тема показывается в FAQ. */
  roles: RoleCategory[]
  /** Тема про бесплатные лимиты: при полной монетизации их нет, и тема не показывается. */
  freeLimitsOnly?: boolean
}

// Темы про смены: создание/буст/приём откликов — у тех, кто постит смены.
// employee создаёт замены, restaurant — вакансии и замены; оба бустят и принимают отклики.
const SHIFT_ROLES: RoleCategory[] = ['employee', 'restaurant']
// B2B-темы поставщика: PRO, прайс-лист, аналитика профиля.
const SUPPLIER_ROLES: RoleCategory[] = ['supplier']
// Показатели в профиле заведения: что считает каждая плитка.
const VENUE_ROLES: RoleCategory[] = ['restaurant']

export const HELP_TOPICS: Record<HelpTopic, HelpTopicConfig> = {
  urgent: { paid: 'boost', highlight: true, preview: 'urgentCard', roles: SHIFT_ROLES },
  pro: { paid: 'pro', highlight: true, roles: SUPPLIER_ROLES },
  limits: { roles: SHIFT_ROLES, freeLimitsOnly: true },
  accept: { roles: SHIFT_ROLES },
  priceList: { roles: SUPPLIER_ROLES },
  analytics: { paid: 'monetization', roles: SUPPLIER_ROLES },
  venueStats: { roles: VENUE_ROLES },
  shiftStats: { roles: SHIFT_ROLES },
  hiringStats: { roles: VENUE_ROLES },
}

interface HelpTopicAudience {
  role: RoleCategory
  /** Бэкенд отдаёт бесплатные лимиты (`usage`): роль в фазе бесплатных лимитов. */
  hasFreeLimits: boolean
}

/** Показывать ли тему в FAQ этому пользователю. */
export const isHelpTopicShown = (
  topic: HelpTopic,
  { role, hasFreeLimits }: HelpTopicAudience
): boolean => {
  const { roles, freeLimitsOnly } = HELP_TOPICS[topic]
  return roles.includes(role) && (!freeLimitsOnly || hasFreeLimits)
}
