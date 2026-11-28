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
    const legacyShift = { ...shift, isMine: true, applicationsCount: 0, showStaleAlert: true }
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

  it('показывает заведение в вакансии', () => {
    render(<FeedCard shift={{ ...shift, shiftType: 'vacancy' }} onOpenDetails={vi.fn()} />)

    expect(screen.getByText(/Ресторан Элит/)).toBeInTheDocument()
  })
})
