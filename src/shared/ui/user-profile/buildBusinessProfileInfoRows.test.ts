import { describe, expect, it } from 'vitest'
import type { TFunction } from 'i18next'
import type { UserData } from '@/services/api/authApi'
import { buildBusinessProfileInfoRows } from './buildBusinessProfileInfoRows'

const t = ((key: string) => key) as unknown as TFunction

const venue = { phone: '+375291234567', website: 'veranda.by', username: 'veranda' } as UserData

describe('buildBusinessProfileInfoRows', () => {
  it('телефон — контакт: ссылка звонка и номер для копирования', () => {
    const rows = buildBusinessProfileInfoRows({ t, userProfile: venue })

    expect(rows.find(row => row.id === 'phone')?.value).toMatchObject({
      href: 'tel:+375291234567',
      copyText: '+375291234567',
    })
  })

  it('Telegram — ник со ссылкой на чат, сразу после телефона', () => {
    const rows = buildBusinessProfileInfoRows({ t, userProfile: venue })

    expect(rows.map(row => row.id)).toEqual(['phone', 'telegram', 'website'])
    expect(rows.find(row => row.id === 'telegram')).toEqual({
      id: 'telegram',
      label: 'profile.telegram',
      value: {
        kind: 'text',
        value: '@veranda',
        href: 'https://t.me/veranda',
        copyText: undefined,
        multiline: undefined,
      },
    })
  })

  it('ника нет — строки Telegram нет', () => {
    const rows = buildBusinessProfileInfoRows({ t, userProfile: { ...venue, username: null } })

    expect(rows.map(row => row.id)).toEqual(['phone', 'website'])
  })

  it('контакты выключены — нет ни телефона, ни Telegram', () => {
    const rows = buildBusinessProfileInfoRows({ t, userProfile: venue, includeContacts: false })

    expect(rows.map(row => row.id)).toEqual(['website'])
  })

  it('сайт — внешняя ссылка: копировать по нажатию нечего', () => {
    const rows = buildBusinessProfileInfoRows({ t, userProfile: venue })

    expect(rows.find(row => row.id === 'website')?.value).toEqual({
      kind: 'text',
      value: 'veranda.by',
      href: 'https://veranda.by',
      copyText: undefined,
      multiline: undefined,
    })
  })
})
