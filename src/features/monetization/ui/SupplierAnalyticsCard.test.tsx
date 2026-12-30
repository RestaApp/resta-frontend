import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SupplierAnalyticsCard } from './SupplierAnalyticsCard'

// vi.mock хойстится выше импортов — спаи создаём через vi.hoisted.
const mocks = vi.hoisted(() => ({ useGetMyAnalyticsQuery: vi.fn() }))

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock('@/services/api/analyticsApi', () => ({
  useGetMyAnalyticsQuery: mocks.useGetMyAnalyticsQuery,
}))
vi.mock('@/components/ui/help-hint', () => ({ HelpHint: () => null }))
vi.mock('./DailyViewsChart', () => ({
  DailyViewsChart: ({ days }: { days: { date: string }[] }) => (
    <div>daily-views:{days.map(day => day.date).join()}</div>
  ),
}))
vi.mock('./SupplierVisitors', () => ({ SupplierVisitors: () => <div>visitors</div> }))
vi.mock('./SupplierAudience', () => ({
  SupplierAudience: ({ audience }: { audience: { cities: { city: string }[] } }) => (
    <div>audience:{audience.cities.map(group => group.city).join()}</div>
  ),
}))

const month = {
  views: 120,
  unique_viewers: 80,
  contact_clicks: { phone: 12, telegram: 8 },
  price_list_requests: 5,
  ctr: 16.7,
}

const dailyViews = [
  { date: '2026-12-01', views: 70 },
  { date: '2026-12-02', views: 50 },
]

const audience = {
  formats: [{ restaurant_format: 'cafe', views: 80 }],
  cities: [
    { city: 'Минск', views: 60 },
    { city: 'Брест', views: 20 },
  ],
}

describe('SupplierAnalyticsCard', () => {
  beforeEach(() => {
    mocks.useGetMyAnalyticsQuery.mockReset()
  })

  it('без PRO — показывает только общее число просмотров: ни помесячных чисел, ни кнопок', () => {
    mocks.useGetMyAnalyticsQuery.mockReturnValue({
      data: { data: { total_views: 37, analytics_locked: true, summary: null, breakdown: null } },
    })

    render(<SupplierAnalyticsCard />)

    expect(screen.getByText('37')).toBeInTheDocument()
    expect(screen.getByText('profile.analytics.allTimeViews')).toBeInTheDocument()
    expect(screen.queryByText('profile.analytics.views')).not.toBeInTheDocument()
    expect(screen.queryByText('profile.analytics.priceListRequests')).not.toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('PRO — показывает разбивку за месяц и общее число просмотров', () => {
    mocks.useGetMyAnalyticsQuery.mockReturnValue({
      data: {
        data: {
          total_views: 540,
          analytics_locked: false,
          summary: null,
          breakdown: {
            current_month: month,
            previous_month: { ...month, views: 95 },
            daily_views: dailyViews,
            audience,
          },
        },
      },
    })

    render(<SupplierAnalyticsCard />)

    expect(screen.getByText('120')).toBeInTheDocument()
    expect(screen.getByText('80')).toBeInTheDocument()
    expect(screen.getByText('16.7%')).toBeInTheDocument()
    expect(screen.getByText('profile.analytics.allTimeViews').parentElement).toHaveTextContent(
      '540'
    )
  })

  it('PRO — запросы прайса и клики по каждому контакту идут строками, и когда кликов не было', () => {
    mocks.useGetMyAnalyticsQuery.mockReturnValue({
      data: {
        data: {
          total_views: 540,
          analytics_locked: false,
          summary: null,
          breakdown: {
            current_month: month,
            previous_month: month,
            daily_views: dailyViews,
            audience,
          },
        },
      },
    })

    render(<SupplierAnalyticsCard />)

    expect(screen.getByText('profile.analytics.priceListRequests').parentElement).toHaveTextContent(
      '5'
    )
    expect(
      screen.getByText('profile.analytics.contactClicksBy.phone').parentElement
    ).toHaveTextContent('12')
    expect(
      screen.getByText('profile.analytics.contactClicksBy.telegram').parentElement
    ).toHaveTextContent('8')
    expect(
      screen.getByText('profile.analytics.contactClicksBy.email').parentElement
    ).toHaveTextContent('0')
    expect(
      screen.getByText('profile.analytics.contactClicksBy.website').parentElement
    ).toHaveTextContent('0')
  })

  it('PRO — под числами идут просмотры по дням, кто смотрел и список заведений', () => {
    mocks.useGetMyAnalyticsQuery.mockReturnValue({
      data: {
        data: {
          total_views: 540,
          analytics_locked: false,
          summary: null,
          breakdown: {
            current_month: month,
            previous_month: month,
            daily_views: dailyViews,
            audience,
          },
        },
      },
    })

    render(<SupplierAnalyticsCard />)

    expect(screen.getByText('daily-views:2026-12-01,2026-12-02')).toBeInTheDocument()
    expect(screen.getByText('audience:Минск,Брест')).toBeInTheDocument()
    expect(screen.getByText('visitors')).toBeInTheDocument()
  })

  it('без PRO — ни графика по дням, ни «кто смотрел», ни списка заведений', () => {
    mocks.useGetMyAnalyticsQuery.mockReturnValue({
      data: { data: { total_views: 37, analytics_locked: true, summary: null, breakdown: null } },
    })

    render(<SupplierAnalyticsCard />)

    expect(screen.queryByText(/daily-views/)).not.toBeInTheDocument()
    expect(screen.queryByText(/audience/)).not.toBeInTheDocument()
    expect(screen.queryByText('visitors')).not.toBeInTheDocument()
  })

  it('сотрудник или заведение: ни разбивки, ни признака «закрыто планом» в ответе нет — ничего', () => {
    mocks.useGetMyAnalyticsQuery.mockReturnValue({
      data: {
        data: {
          total_views: 40,
          analytics_locked: false,
          summary: { views_this_month: 15, contact_clicks_this_month: 4 },
          breakdown: null,
        },
      },
    })

    const { container } = render(<SupplierAnalyticsCard />)

    expect(container).toBeEmptyDOMElement()
  })

  it('ответа ещё нет — ничего', () => {
    mocks.useGetMyAnalyticsQuery.mockReturnValue({ data: undefined })

    const { container } = render(<SupplierAnalyticsCard />)

    expect(container).toBeEmptyDOMElement()
  })
})
