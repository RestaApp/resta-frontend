/**
 * Реестр тем контекстной справки («?»-хинты, #FAQ).
 * Контент — в i18n под `help.<topic>.*` (title/body/highlight/paid).
 * Здесь — только конфиг: когда показывать строку про оплату, есть ли хайлайт,
 * визуальный превью и каким ролям тема релевантна (для фильтрации FAQ).
 */
import type { RoleCategory } from '@/shared/types/roles.types'

export type HelpTopic = 'urgent' | 'pro' | 'limits' | 'accept' | 'priceList' | 'analytics'

/**
 * Когда показывать строку про оплату (состояние монетизации приходит с бэкенда):
 *  • `monetization` — только при включённой полной монетизации роли (`help.<topic>.paid`);
 *  • `always` — действие может стоить денег в обеих фазах, текст зависит от фазы:
 *    бесплатные лимиты → `help.<topic>.paid`, полная монетизация → `help.<topic>.paidFull`.
 */
type HelpTopicPaidMode = 'monetization' | 'always'

export interface HelpTopicConfig {
  /** Есть строка про оплату и когда её показывать. */
  paid?: HelpTopicPaidMode
  /** Есть строка-хайлайт `help.<topic>.highlight`. */
  highlight?: boolean
  /** Визуальный превью внутри хинта. */
  preview?: 'urgentCard'
  /** Роли, которым тема показывается в FAQ. */
  roles: RoleCategory[]
}

// Темы про смены: создание/буст/приём откликов — у тех, кто постит смены.
// employee создаёт замены, restaurant — вакансии и замены; оба бустят и принимают отклики.
const SHIFT_ROLES: RoleCategory[] = ['employee', 'restaurant']
// B2B-темы поставщика: PRO, прайс-лист, аналитика профиля.
const SUPPLIER_ROLES: RoleCategory[] = ['supplier']

export const HELP_TOPICS: Record<HelpTopic, HelpTopicConfig> = {
  urgent: { paid: 'always', highlight: true, preview: 'urgentCard', roles: SHIFT_ROLES },
  pro: { paid: 'monetization', highlight: true, roles: SUPPLIER_ROLES },
  limits: { roles: SHIFT_ROLES },
  accept: { roles: SHIFT_ROLES },
  priceList: { roles: SUPPLIER_ROLES },
  analytics: { paid: 'monetization', roles: SUPPLIER_ROLES },
}

/**
 * Ключ строки про оплату для темы или null, если показывать нечего.
 * @param monetizationEnabled полная монетизация роли пользователя (с бэкенда)
 */
export const getHelpPaidKey = (
  topic: HelpTopic,
  monetizationEnabled: boolean
): `help.${HelpTopic}.paid` | `help.${HelpTopic}.paidFull` | null => {
  const mode = HELP_TOPICS[topic].paid
  if (!mode) return null
  if (mode === 'always')
    return monetizationEnabled ? `help.${topic}.paidFull` : `help.${topic}.paid`
  return monetizationEnabled ? `help.${topic}.paid` : null
}
