import type { AnalyticsBreakdown, AnalyticsVisitor } from '@/services/api/analyticsApi'

/**
 * Просмотры по дням в примере. 28 дней — столько есть в любом месяце, поэтому итоги ниже
 * сходятся с графиком, в каком бы месяце окно ни открыли.
 */
const EXAMPLE_DAILY_VIEWS = [
  3, 5, 4, 6, 7, 2, 1, 4, 6, 5, 8, 7, 3, 2, 5, 7, 6, 9, 8, 3, 2, 4, 6, 5, 7, 6, 4, 3,
]

const EXAMPLE_VIEWS = EXAMPLE_DAILY_VIEWS.reduce((sum, views) => sum + views, 0)

const toIsoDate = (year: number, monthIndex: number, day: number): string =>
  `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`

const MS_IN_HOUR = 60 * 60 * 1000

const hoursBefore = (now: Date, hours: number): string =>
  new Date(now.getTime() - hours * MS_IN_HOUR).toISOString()

interface ProAnalyticsExample {
  totalViews: number
  breakdown: AnalyticsBreakdown
  visitors: AnalyticsVisitor[]
}

/**
 * Выдуманная аналитика поставщика для окна «Перейти на PRO»: показывает, как выглядит панель.
 * Числа согласованы между собой — сумма по дням, по форматам и по городам равна просмотрам
 * месяца. Дни — текущего месяца: подписи под графиком совпадают с календарём. Заведения в
 * «Кто смотрел профиль» были недавно: два часа, сутки и трое суток назад.
 */
export const buildProAnalyticsExample = (today: Date): ProAnalyticsExample => ({
  totalViews: 640,
  breakdown: {
    current_month: {
      views: EXAMPLE_VIEWS,
      unique_viewers: 81,
      contact_clicks: { phone: 9, telegram: 7, email: 1, website: 3 },
      price_list_requests: 12,
      ctr: 18.5,
    },
    previous_month: {
      views: 104,
      unique_viewers: 63,
      contact_clicks: { phone: 6, telegram: 4, email: 0, website: 2 },
      price_list_requests: 8,
      ctr: 15.9,
    },
    daily_views: EXAMPLE_DAILY_VIEWS.map((views, index) => ({
      date: toIsoDate(today.getFullYear(), today.getMonth(), index + 1),
      views,
    })),
    audience: {
      formats: [
        { restaurant_format: 'cafe', views: 52 },
        { restaurant_format: 'full_service', views: 41 },
        { restaurant_format: 'bar', views: 27 },
        { restaurant_format: 'bakery', views: 18 },
      ],
      cities: [
        { city: 'Минск', views: 96 },
        { city: 'Гродно', views: 24 },
        { city: 'Брест', views: 18 },
      ],
    },
  },
  visitors: [
    {
      restaurant: {
        id: 1,
        name: 'Кафе «Утро»',
        city: 'Минск',
        restaurant_profile: { restaurant_format: 'cafe' },
      },
      last_visit_at: hoursBefore(today, 2),
    },
    {
      restaurant: {
        id: 2,
        name: 'Бар «Погреб»',
        city: 'Минск',
        restaurant_profile: { restaurant_format: 'bar' },
      },
      last_visit_at: hoursBefore(today, 24),
    },
    {
      restaurant: {
        id: 3,
        name: 'Пекарня «Колос»',
        city: 'Гродно',
        restaurant_profile: { restaurant_format: 'bakery' },
      },
      last_visit_at: hoursBefore(today, 72),
    },
  ],
})
