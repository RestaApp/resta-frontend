import { describe, expect, it } from 'vitest'
import i18n from './config'

describe('число отзывов склоняется', () => {
  it.each([
    [1, 'Отзыв', '4.8 (1 отзыв)'],
    [3, 'Отзыва', '4.8 (3 отзыва)'],
    [12, 'Отзывов', '4.8 (12 отзывов)'],
  ])('%i — плитка «%s», строка в карточке «%s»', (count, tileLabel, cardLine) => {
    expect(i18n.t('profile.kpi.reviews', { count })).toBe(tileLabel)
    expect(i18n.t('shift.ownerReviewsSummary', { rating: '4.8', count })).toBe(cardLine)
  })
})
