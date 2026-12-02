import type { ApiRole, UiRole } from '@/shared/types/roles.types'
import { isEmployeeRole } from '@/shared/utils/roles'
import type { Shift, ShiftType } from './types'

/**
 * Разовая публикация (`shift_type: 'replacement'`) называется по автору:
 * заведение выставляет «смену», сотрудник просит о «замене» на своей смене.
 * Слово «подмена» не используется.
 *
 * Весь выбор слова собран здесь:
 *  - что видит сам автор (лимит, покупка слота) — `getReplacement*Key`;
 *  - как пометить чужую публикацию в ленте — `isReplacementRequest`;
 *  - как озаглавить открытую публикацию — `getPublicationTitleKey`.
 * Там, где публикации ищут (лента, «Мои смены», уведомления), общее слово — «смены».
 */
type ViewerRole = UiRole | null | undefined

export const getReplacementUsageKey = (role: ViewerRole) =>
  isEmployeeRole(role) ? 'monetization.usage.replacements' : 'monetization.usage.shifts'

export const getReplacementSlotKey = (role: ViewerRole) =>
  isEmployeeRole(role)
    ? 'monetization.purchase.replacement_slot'
    : 'monetization.purchase.shift_slot'

/** Разовая публикация от сотрудника — просьба о замене, а не смена заведения. */
export const isReplacementRequest = (
  shiftType: ShiftType | null | undefined,
  authorRole: ApiRole | null | undefined
): boolean => shiftType === 'replacement' && authorRole === 'employee'

/** Заголовок открытой публикации: «Вакансия», «Смена» или «Замена». */
export const getPublicationTitleKey = (
  shift: Pick<Shift, 'shiftType' | 'isReplacementRequest'>
) => {
  if (shift.isReplacementRequest) return 'shift.replacementBadge'
  return shift.shiftType === 'replacement' ? 'common.replacement' : 'common.vacancy'
}
