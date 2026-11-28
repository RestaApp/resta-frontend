import { describe, expect, it } from 'vitest'
import { getReplacementSlotKey, getReplacementUsageKey } from './replacementWording'

describe('название разовой публикации по автору', () => {
  it('у сотрудника — «замена»', () => {
    expect(getReplacementUsageKey('chef')).toBe('monetization.usage.replacements')
    expect(getReplacementSlotKey('waiter')).toBe('monetization.purchase.replacement_slot')
  })

  it('у заведения — «смена»', () => {
    expect(getReplacementUsageKey('venue')).toBe('monetization.usage.shifts')
    expect(getReplacementSlotKey('venue')).toBe('monetization.purchase.shift_slot')
  })

  it('пока роль неизвестна — «смена», общее слово', () => {
    expect(getReplacementUsageKey(null)).toBe('monetization.usage.shifts')
    expect(getReplacementSlotKey(undefined)).toBe('monetization.purchase.shift_slot')
  })
})
