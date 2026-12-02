import { describe, expect, it } from 'vitest'
import {
  getPublicationTitleKey,
  getReplacementSlotKey,
  getReplacementUsageKey,
  isReplacementRequest,
} from './replacementWording'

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

describe('пометка чужой публикации', () => {
  it('разовая публикация сотрудника — просьба о замене', () => {
    expect(isReplacementRequest('replacement', 'employee')).toBe(true)
  })

  it('разовая публикация заведения — обычная смена', () => {
    expect(isReplacementRequest('replacement', 'restaurant')).toBe(false)
  })

  it('вакансия и публикация без автора просьбой о замене не считаются', () => {
    expect(isReplacementRequest('vacancy', 'employee')).toBe(false)
    expect(isReplacementRequest('replacement', undefined)).toBe(false)
  })
})

describe('заголовок открытой публикации', () => {
  it('просьба сотрудника о замене — «Замена»', () => {
    expect(getPublicationTitleKey({ shiftType: 'replacement', isReplacementRequest: true })).toBe(
      'shift.replacementBadge'
    )
  })

  it('разовая публикация заведения — «Смена»', () => {
    expect(getPublicationTitleKey({ shiftType: 'replacement', isReplacementRequest: false })).toBe(
      'common.replacement'
    )
  })

  it('вакансия и публикация без типа — «Вакансия»', () => {
    expect(getPublicationTitleKey({ shiftType: 'vacancy' })).toBe('common.vacancy')
    expect(getPublicationTitleKey({})).toBe('common.vacancy')
  })
})
