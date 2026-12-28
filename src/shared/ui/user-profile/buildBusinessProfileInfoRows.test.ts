import { describe, expect, it } from 'vitest'
import type { TFunction } from 'i18next'
import type { UserData } from '@/services/api/authApi'
import { buildBusinessProfileInfoRows } from './buildBusinessProfileInfoRows'

const t = ((key: string) => key) as unknown as TFunction

const venue = { phone: '+375291234567', website: 'veranda.by' } as UserData

describe('buildBusinessProfileInfoRows', () => {
  it('телефон — контакт: ссылка звонка и номер для копирования', () => {
    const rows = buildBusinessProfileInfoRows({ t, userProfile: venue })

    expect(rows.find(row => row.id === 'phone')?.value).toMatchObject({
      href: 'tel:+375291234567',
      copyText: '+375291234567',
    })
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
