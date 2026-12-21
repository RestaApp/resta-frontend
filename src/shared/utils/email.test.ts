import { describe, it, expect } from 'vitest'
import { isEmail } from './email'

describe('isEmail', () => {
  it('принимает адрес почты', () => {
    expect(isEmail('chef@example.by')).toBe(true)
    expect(isEmail('info+orders@veranda-cafe.by')).toBe(true)
  })

  it('отклоняет строку без адреса или без домена', () => {
    expect(isEmail('нет почты')).toBe(false)
    expect(isEmail('chef@')).toBe(false)
    expect(isEmail('@example.by')).toBe(false)
    expect(isEmail('chef.example.by')).toBe(false)
  })

  it('отклоняет адрес с пробелом или лишним текстом', () => {
    expect(isEmail('chef @example.by')).toBe(false)
    expect(isEmail('chef@example.by <script>')).toBe(false)
    expect(isEmail('chef@example.by\nbcc@example.by')).toBe(false)
  })
})
