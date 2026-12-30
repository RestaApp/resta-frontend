import { describe, expect, it } from 'vitest'
import { buildProAnalyticsExample } from './proAnalyticsExample'

const sumViews = (items: { views: number }[]) => items.reduce((sum, { views }) => sum + views, 0)

describe('buildProAnalyticsExample', () => {
  const { totalViews, breakdown } = buildProAnalyticsExample(new Date(2026, 1, 20))

  it('дни — первые 28 дней текущего месяца, без пропусков', () => {
    expect(breakdown.daily_views).toHaveLength(28)
    expect(breakdown.daily_views[0]).toEqual({ date: '2026-02-01', views: 3 })
    expect(breakdown.daily_views[27]).toEqual({ date: '2026-02-28', views: 3 })
  })

  it('просмотры месяца сходятся с графиком по дням, форматами и городами', () => {
    expect(breakdown.current_month.views).toBe(138)
    expect(sumViews(breakdown.daily_views)).toBe(138)
    expect(sumViews(breakdown.audience.formats)).toBe(138)
    expect(sumViews(breakdown.audience.cities)).toBe(138)
  })

  it('числа не противоречат друг другу: уникальных не больше просмотров, всего — не меньше месяца', () => {
    expect(breakdown.current_month.unique_viewers).toBe(81)
    expect(breakdown.current_month.unique_viewers).toBeLessThanOrEqual(138)
    expect(totalViews).toBe(640)
    expect(totalViews).toBeGreaterThanOrEqual(138 + breakdown.previous_month.views)
  })
})
