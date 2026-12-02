import { describe, expect, it } from 'vitest'
import type { TFunction } from 'i18next'
import { getProfileInfoTitle } from './profileViewModelSections'

const t = ((key: string) => key) as unknown as TFunction

describe('getProfileInfoTitle', () => {
  it('сотрудник о себе видит «Личная информация», о другом — «Информация о сотруднике»', () => {
    expect(getProfileInfoTitle(t, 'employee', true)).toBe('profile.personalInfo')
    expect(getProfileInfoTitle(t, 'employee', false)).toBe('roles.employeeInfoTitle')
  })

  it.each([true, false])('заведение и поставщик названы одинаково (свой профиль: %s)', isOwn => {
    expect(getProfileInfoTitle(t, 'restaurant', isOwn)).toBe('roles.venueInfoTitle')
    expect(getProfileInfoTitle(t, 'supplier', isOwn)).toBe('roles.supplierInfoTitle')
  })
})
