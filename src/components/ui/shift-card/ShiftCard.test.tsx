import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Shift } from '@/shared/shifts/types'
import { FeedCard } from './ShiftCard'

vi.mock('@/shared/shifts/useCurrentUserId', () => ({
  useCurrentUserId: () => null,
}))

const shift: Shift = {
  id: 1,
  title: 'Нужен повар',
  restaurant: 'Ресторан Элит',
  rating: 0,
  position: 'chef',
  date: '',
  time: '',
  pay: 180,
  currency: 'BYN',
  payPeriod: 'shift',
  shiftType: 'replacement',
}

describe('FeedCard', () => {
  it('не показывает предупреждение об отсутствии откликов даже со старым флагом в данных', () => {
    const legacyShift = { ...shift, isMine: true, activeApplicationsCount: 0, showStaleAlert: true }
    render(<FeedCard shift={legacyShift} onOpenDetails={vi.fn()} />)

    expect(
      screen.queryByText(/нет откликов|no applications|noApplicationsStale/i)
    ).not.toBeInTheDocument()
    expect(screen.getByText('Нужен повар')).toBeInTheDocument()
  })

  it('показывает заведение, когда у смены есть свой заголовок', () => {
    render(<FeedCard shift={shift} onOpenDetails={vi.fn()} />)

    expect(screen.getByText(/Ресторан Элит/)).toBeInTheDocument()
  })

  it('помечает значком просьбу сотрудника о замене', () => {
    render(<FeedCard shift={{ ...shift, isReplacementRequest: true }} onOpenDetails={vi.fn()} />)

    expect(screen.getByText('Замена')).toBeInTheDocument()
  })

  it('смену заведения оставляет без значка', () => {
    render(<FeedCard shift={shift} onOpenDetails={vi.fn()} />)

    expect(screen.queryByText('Замена')).not.toBeInTheDocument()
  })

  it('автору его собственную просьбу о замене значком не помечает', () => {
    render(
      <FeedCard
        shift={{ ...shift, isReplacementRequest: true, isMine: true }}
        onOpenDetails={vi.fn()}
      />
    )

    expect(screen.queryByText('Замена')).not.toBeInTheDocument()
  })

  it('срочную публикацию помечает значком SOS, обычную — нет', () => {
    const { rerender } = render(
      <FeedCard shift={{ ...shift, urgent: true }} onOpenDetails={vi.fn()} />
    )
    expect(screen.getByText(/SOS/)).toBeInTheDocument()

    rerender(<FeedCard shift={shift} onOpenDetails={vi.fn()} />)
    expect(screen.queryByText(/SOS/)).not.toBeInTheDocument()
  })

  it('владельцу срочной публикации показывает, до какого момента она срочная', () => {
    const boostedUntil = new Date(2026, 11, 5, 14, 30).toISOString()
    render(
      <FeedCard
        shift={{ ...shift, isMine: true, urgent: true, listingStatus: 'urgent', boostedUntil }}
        onOpenDetails={vi.fn()}
      />
    )

    expect(screen.getByText('Срочная до 5 дек., 14:30')).toBeInTheDocument()
  })

  it('соискателю срок буста не показывает', () => {
    const boostedUntil = new Date(2026, 11, 5, 14, 30).toISOString()
    render(<FeedCard shift={{ ...shift, urgent: true, boostedUntil }} onOpenDetails={vi.fn()} />)

    expect(screen.getByText(/SOS/)).toBeInTheDocument()
    expect(screen.queryByText(/Срочная до/)).not.toBeInTheDocument()
  })

  it.each([
    ['pending', 'В обработке'],
    ['accepted', 'Подтверждена'],
    ['rejected', 'Отклонена'],
    ['closed', 'Закрыта'],
  ])('отклик в статусе %s помечает значком «%s»', (applicationStatus, pill) => {
    render(
      <FeedCard shift={{ ...shift, applicationId: 5, applicationStatus }} onOpenDetails={vi.fn()} />
    )

    expect(screen.getByText(pill)).toBeInTheDocument()
  })

  it('показывает заведение в вакансии', () => {
    render(<FeedCard shift={{ ...shift, shiftType: 'vacancy' }} onOpenDetails={vi.fn()} />)

    expect(screen.getByText(/Ресторан Элит/)).toBeInTheDocument()
  })
})
