import { describe, expect, it } from 'vitest'
import type { TFunction } from 'i18next'
import i18n from '@/shared/i18n/config'
import { formatWaitTime } from './formatWaitTime'

const t = i18n.getFixedT('ru') as TFunction

describe('formatWaitTime — среднее время ожидания', () => {
  it.each([
    [20, '1 мин'],
    [1500, '25 мин'],
    [3590, '1 ч'],
    [3600, '1 ч'],
    [21_600, '6 ч'],
    [108_000, '30 ч'],
    [171_900, '2 дн'],
    [172_800, '2 дн'],
    [432_000, '5 дн'],
  ])('%i секунд — «%s»', (seconds, expected) => {
    expect(formatWaitTime(seconds, t)).toBe(expected)
  })
})
