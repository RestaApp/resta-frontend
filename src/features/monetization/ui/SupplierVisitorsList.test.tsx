import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import '@/shared/i18n/config'
import type { AnalyticsVisitor } from '@/services/api/analyticsApi'
import { SupplierVisitorsList } from './SupplierVisitorsList'

const cafe: AnalyticsVisitor = {
  restaurant: {
    id: 7,
    name: 'Кафе Централь',
    city: 'Минск',
    photo_url: null,
    restaurant_profile: { restaurant_format: 'cafe' },
  },
  last_visit_at: '2026-12-29T18:02:30',
}

const bar: AnalyticsVisitor = {
  restaurant: { id: 9, name: 'Бар Погреб', city: null, restaurant_profile: null },
  last_visit_at: '2026-12-27T10:00:00',
}

describe('SupplierVisitorsList', () => {
  it('в строке — кто и когда открывал профиль в последний раз', () => {
    render(<SupplierVisitorsList visitors={[cafe]} />)

    expect(screen.getByText('Кафе Централь')).toBeInTheDocument()
    expect(screen.getByText('Кафе · Минск')).toBeInTheDocument()
    expect(screen.getByText('29 декабря в 18:02')).toBeInTheDocument()
  })

  it('у заведения без формата и города подписи под названием нет', () => {
    render(<SupplierVisitorsList visitors={[bar]} />)

    expect(screen.getByText('Бар Погреб').parentElement).toHaveTextContent(
      /^Бар Погреб27 декабря в 10:00$/
    )
  })

  it('заведения идут в том порядке, в каком пришли', () => {
    render(<SupplierVisitorsList visitors={[bar, cafe]} />)

    expect(screen.getAllByText(/^(Бар Погреб|Кафе Централь)$/).map(el => el.textContent)).toEqual([
      'Бар Погреб',
      'Кафе Централь',
    ])
  })

  it('нажатие на строку открывает профиль этого заведения', () => {
    const onOpenRestaurant = vi.fn()
    render(<SupplierVisitorsList visitors={[cafe, bar]} onOpenRestaurant={onOpenRestaurant} />)

    fireEvent.click(screen.getByRole('button', { name: /Бар Погреб/ }))

    expect(onOpenRestaurant).toHaveBeenCalledTimes(1)
    expect(onOpenRestaurant).toHaveBeenCalledWith(9)
  })

  it('без обработчика строки не нажимаются', () => {
    render(<SupplierVisitorsList visitors={[cafe]} />)

    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
