import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SupplierAudience } from './SupplierAudience'

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock('@/shared/i18n/hooks', () => ({
  useLabels: () => ({ getRestaurantFormatLabel: (format: string) => `format:${format}` }),
}))

describe('SupplierAudience', () => {
  it('показывает просмотры по формату заведения и по городу — в том порядке, как пришли', () => {
    render(
      <SupplierAudience
        audience={{
          formats: [
            { restaurant_format: 'cafe', views: 7 },
            { restaurant_format: 'bar', views: 3 },
          ],
          cities: [
            { city: 'Минск', views: 8 },
            { city: 'Брест', views: 2 },
          ],
        }}
      />
    )

    expect(screen.getByText('profile.analytics.audience.byFormat').parentElement).toHaveTextContent(
      'format:cafe7format:bar3'
    )
    expect(screen.getByText('profile.analytics.audience.byCity').parentElement).toHaveTextContent(
      'Минск8Брест2'
    )
  })

  it('заведения без города подписаны словами', () => {
    render(
      <SupplierAudience
        audience={{
          formats: [{ restaurant_format: 'cafe', views: 4 }],
          cities: [{ city: null, views: 4 }],
        }}
      />
    )

    expect(screen.getByText('profile.analytics.audience.noCity').parentElement).toHaveTextContent(
      'profile.analytics.audience.noCity4'
    )
  })

  it('групп больше пяти — первые пять строками, остальные одной строкой с их суммой', () => {
    render(
      <SupplierAudience
        audience={{
          formats: [{ restaurant_format: 'cafe', views: 30 }],
          cities: [
            { city: 'Минск', views: 9 },
            { city: 'Брест', views: 8 },
            { city: 'Гомель', views: 7 },
            { city: 'Гродно', views: 6 },
            { city: 'Витебск', views: 5 },
            { city: 'Могилёв', views: 4 },
            { city: null, views: 3 },
          ],
        }}
      />
    )

    expect(screen.getByText('profile.analytics.audience.byCity').parentElement).toHaveTextContent(
      'Минск9Брест8Гомель7Гродно6Витебск5profile.analytics.audience.others7'
    )
    expect(screen.queryByText('Могилёв')).not.toBeInTheDocument()
    expect(screen.queryByText('profile.analytics.audience.noCity')).not.toBeInTheDocument()
  })

  it('профиль в этом месяце никто не открывал — одна строка об этом, списков нет', () => {
    render(<SupplierAudience audience={{ formats: [], cities: [] }} />)

    expect(screen.getByText('profile.analytics.audience.title')).toBeInTheDocument()
    expect(screen.getByText('profile.analytics.audience.empty')).toBeInTheDocument()
    expect(screen.queryByText('profile.analytics.audience.byFormat')).not.toBeInTheDocument()
    expect(screen.queryByText('profile.analytics.audience.byCity')).not.toBeInTheDocument()
  })
})
