import { describe, expect, it } from 'vitest'
import type { TFunction } from 'i18next'
import { getProfileInfoTitle } from './profileViewModelSections'

const t = ((key: string) => key) as unknown as TFunction

describe('getProfileInfoTitle', () => {
  it.each(['employee', 'supplier', 'restaurant'] as const)(
    'свой профиль (%s) — «Личная информация»',
    role => {
      expect(getProfileInfoTitle(t, role, true)).toBe('profile.personalInfo')
    }
  )

  it('чужой профиль назван по роли', () => {
    expect(getProfileInfoTitle(t, 'employee', false)).toBe('roles.employeeInfoTitle')
    expect(getProfileInfoTitle(t, 'supplier', false)).toBe('roles.supplierInfoTitle')
    expect(getProfileInfoTitle(t, 'restaurant', false)).toBe('roles.venueInfoTitle')
  })
})
