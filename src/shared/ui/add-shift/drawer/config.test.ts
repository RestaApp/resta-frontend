import { describe, expect, it } from 'vitest'
import i18n from '@/shared/i18n/config'
import { canChooseShiftType, getDrawerCopy, getLockedShiftType } from './config'

describe('getLockedShiftType', () => {
  it('сотрудник публикует только замены', () => {
    expect(getLockedShiftType('employee')).toBe('replacement')
  })

  it('заведению тип не фиксируется', () => {
    expect(getLockedShiftType('restaurant')).toBeNull()
  })
})

describe('canChooseShiftType', () => {
  const venueCreating = { isVenueRole: true, lockedShiftType: null, isEditing: false }

  it('заведение выбирает тип при создании', () => {
    expect(canChooseShiftType(venueCreating)).toBe(true)
  })

  it('при редактировании выбора нет: бэкенд тип не меняет', () => {
    expect(canChooseShiftType({ ...venueCreating, isEditing: true })).toBe(false)
  })

  it('тип зафиксирован — выбора нет', () => {
    expect(canChooseShiftType({ ...venueCreating, lockedShiftType: 'replacement' })).toBe(false)
  })

  it('не заведению выбора нет', () => {
    expect(canChooseShiftType({ ...venueCreating, isVenueRole: false })).toBe(false)
  })
})

describe('getDrawerCopy', () => {
  const VACANCY = { isVacancyType: true, isEmployeeReplacement: false }
  const VENUE_SHIFT = { isVacancyType: false, isEmployeeReplacement: false }
  const EMPLOYEE_REPLACEMENT = { isVacancyType: false, isEmployeeReplacement: true }

  const copyFor = (
    { isVacancyType, isEmployeeReplacement }: typeof VACANCY,
    { isEditing }: { isEditing: boolean }
  ) => getDrawerCopy(isVacancyType, i18n.t, { isEmployeeReplacement, isEditing })

  it.each([
    ['вакансия заведения', VACANCY, 'Создать вакансию', 'Редактировать вакансию'],
    ['смена заведения', VENUE_SHIFT, 'Создать смену', 'Редактировать смену'],
    ['замена сотрудника', EMPLOYEE_REPLACEMENT, 'Найти замену', 'Редактировать замену'],
  ])('%s: заголовок называет создание и редактирование по-разному', (_name, kind, create, edit) => {
    expect(copyFor(kind, { isEditing: false }).drawerTitle).toBe(create)
    expect(copyFor(kind, { isEditing: true }).drawerTitle).toBe(edit)
  })

  it('после создания сообщает, где искать новую публикацию', () => {
    const copy = copyFor(VACANCY, { isEditing: false })

    expect(copy.successTitle).toBe('Объявление успешно создано')
    expect(copy.successDescription).toBe('Оно появилось в разделе «Активность».')
  })

  it('после редактирования не говорит, что публикация «появилась»', () => {
    const copy = copyFor(VENUE_SHIFT, { isEditing: true })

    expect(copy.successTitle).toBe('Объявление успешно обновлено')
    expect(copy.successDescription).toBeUndefined()
  })
})
