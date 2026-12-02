import { describe, expect, it } from 'vitest'
import { getHelpPaidKey } from './helpTopics'

describe('getHelpPaidKey', () => {
  it('тема без строки про оплату — null в любой фазе', () => {
    expect(getHelpPaidKey('limits', false)).toBeNull()
    expect(getHelpPaidKey('limits', true)).toBeNull()
  })

  it('PRO и аналитика: строка только при включённой монетизации', () => {
    expect(getHelpPaidKey('pro', false)).toBeNull()
    expect(getHelpPaidKey('analytics', false)).toBeNull()
    expect(getHelpPaidKey('pro', true)).toBe('help.pro.paid')
    expect(getHelpPaidKey('analytics', true)).toBe('help.analytics.paid')
  })

  it('срочная смена: строка есть в обеих фазах, текст по фазе', () => {
    expect(getHelpPaidKey('urgent', false)).toBe('help.urgent.paid')
    expect(getHelpPaidKey('urgent', true)).toBe('help.urgent.paidFull')
  })
})
