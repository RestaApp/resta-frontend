import type { UiRole } from '@/shared/types/roles.types'
import { isEmployeeRole } from '@/shared/utils/roles'

/**
 * Разовая публикация (`shift_type: 'replacement'`) называется по автору:
 * заведение выставляет «смену», сотрудник просит о «замене» на своей смене.
 * Слово «подмена» не используется.
 *
 * Здесь — ключи текстов, которые видит сам автор (лимит, покупка слота). Там, где
 * публикации ищут (лента, «Мои смены», уведомления), общее слово — «смены».
 */
type Role = UiRole | null | undefined

export const getReplacementUsageKey = (role: Role) =>
  isEmployeeRole(role) ? 'monetization.usage.replacements' : 'monetization.usage.shifts'

export const getReplacementSlotKey = (role: Role) =>
  isEmployeeRole(role)
    ? 'monetization.purchase.replacement_slot'
    : 'monetization.purchase.shift_slot'
