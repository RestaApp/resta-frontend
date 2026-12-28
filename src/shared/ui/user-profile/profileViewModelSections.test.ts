import { describe, expect, it } from 'vitest'
import type { TFunction } from 'i18next'
import type { UserData } from '@/services/api/authApi'
import { buildInfoSections, getProfileInfoTitle } from './profileViewModelSections'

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

describe('buildInfoSections · контакты сотрудника', () => {
  const employee = { phone: '+375291234567', email: 'ivan@example.com' } as UserData
  const rows = buildInfoSections({
    t,
    apiRole: 'employee',
    userProfile: employee,
    isOwnProfile: false,
    getRestaurantFormatLabel: value => value,
  }).flatMap(section => section.rows)

  it('телефон — контакт: ссылка звонка и номер для копирования', () => {
    expect(rows.find(row => row.id === 'phone')?.value).toMatchObject({
      href: 'tel:+375291234567',
      copyText: '+375291234567',
    })
  })

  it('почта — контакт: ссылка письма и адрес для копирования', () => {
    expect(rows.find(row => row.id === 'email')?.value).toMatchObject({
      href: 'mailto:ivan@example.com',
      copyText: 'ivan@example.com',
    })
  })
})
