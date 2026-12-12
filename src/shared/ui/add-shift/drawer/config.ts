import type { ShiftType } from '@/shared/shifts/types'

export type DrawerCopy = {
  drawerTitle: string
  drawerDescription: string
  titleLabel: string
  titlePlaceholder: string
  payLabel: string
  payPlaceholder: string
  successTitle: string
  /** Нет при редактировании: публикация уже была в «Активности», сообщать нечего. */
  successDescription?: string
}

export const INITIAL_SHIFT_TYPE: ShiftType = 'vacancy'
export const TOTAL_STEPS = 3 as const

export const getLockedShiftType = (role?: string | null): ShiftType | null => {
  if (role === 'employee') return 'replacement'
  return null
}

/**
 * Показывать ли выбор типа публикации. Тип выбирает только заведение и только при создании:
 * при редактировании бэкенд тип не меняет (PATCH с другим типом — 422).
 */
export const canChooseShiftType = ({
  isVenueRole,
  lockedShiftType,
  isEditing,
}: {
  isVenueRole: boolean
  lockedShiftType: ShiftType | null
  isEditing: boolean
}): boolean => isVenueRole && !lockedShiftType && !isEditing

/**
 * Тексты шторки публикации. Весь выбор слов — здесь: шторка одна на создание и
 * редактирование, на вакансию, смену заведения и просьбу сотрудника о замене.
 */
export const getDrawerCopy = (
  isVacancyType: boolean,
  t: (key: string, options?: Record<string, unknown>) => string,
  options?: { isEmployeeReplacement?: boolean; isEditing?: boolean }
): DrawerCopy => {
  const isEditing = options?.isEditing === true
  const successCopy = isEditing
    ? { successTitle: t('shift.updated') }
    : {
        successTitle: t('shift.created'),
        successDescription: t('shift.createdConfirmation'),
      }

  if (isVacancyType) {
    return {
      drawerTitle: isEditing
        ? t('shift.editVacancyTitle')
        : t('shift.addVacancyTitle', { defaultValue: 'Создать вакансию' }),
      drawerDescription: t('shift.addVacancyDescription', {
        defaultValue: 'Опишите вакансию, чтобы получить отклики подходящих кандидатов.',
      }),
      titleLabel: t('shift.vacancyTitleLabel', { defaultValue: 'Название вакансии' }),
      titlePlaceholder: t('shift.vacancyTitlePlaceholder', {
        defaultValue: 'Например: Официант в вечернюю смену',
      }),
      payLabel: t('shift.payMonthLabel', { defaultValue: 'Оплата в месяц' }),
      payPlaceholder: t('shift.payMonthPlaceholder', { defaultValue: 'Сколько платят в месяц?' }),
      ...successCopy,
    }
  }

  const isEmployeeReplacement = options?.isEmployeeReplacement === true
  const createTitle = isEmployeeReplacement
    ? t('shift.offerReplacementTitle')
    : t('shift.addReplacementTitle', { defaultValue: 'Создать смену' })
  const editTitle = isEmployeeReplacement
    ? t('shift.editOfferedReplacementTitle')
    : t('shift.editReplacementTitle')

  return {
    drawerTitle: isEditing ? editTitle : createTitle,
    drawerDescription: isEmployeeReplacement
      ? t('shift.offerReplacementDescription')
      : t('shift.addReplacementDescription', {
          defaultValue: 'Опишите смену, чтобы быстро найти на неё человека.',
        }),
    titleLabel: t('shift.shiftTitle', { defaultValue: 'Название смены' }),
    titlePlaceholder: t('shift.shiftTitlePlaceholder'),
    payLabel: t('shift.pay'),
    payPlaceholder: t('shift.payPlaceholder'),
    ...successCopy,
  }
}
