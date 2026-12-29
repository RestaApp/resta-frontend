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
  const employee = {
    phone: '+375291234567',
    email: 'ivan@example.com',
    username: 'ivan_petrov',
  } as UserData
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

  it('Telegram — ник со ссылкой на чат', () => {
    expect(rows.find(row => row.id === 'telegram')?.value).toMatchObject({
      value: '@ivan_petrov',
      href: 'https://t.me/ivan_petrov',
    })
  })
})

describe('buildInfoSections · контакты сотрудника закрыты', () => {
  // Без доступа к контактам сервер не присылает ни телефон, ни почту, ни ник.
  const rows = buildInfoSections({
    t,
    apiRole: 'employee',
    userProfile: { name: 'Иван', city: 'Минск' } as UserData,
    isOwnProfile: false,
    getRestaurantFormatLabel: value => value,
  }).flatMap(section => section.rows)

  it('строк телефона, почты и Telegram нет', () => {
    expect(rows.map(row => row.id)).toEqual(['city', 'name'])
  })
})
