import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { setAppLanguage } from '@/shared/i18n/config'
import { UrgentBadge } from './UrgentBadge'

describe('UrgentBadge', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 4, 10, 12, 0))
  })

  afterEach(async () => {
    vi.useRealTimers()
    await setAppLanguage('ru')
  })

  it('без даты — просто SOS', () => {
    render(<UrgentBadge />)

    expect(screen.getByText('SOS')).toBeInTheDocument()
  })

  it('смена сегодня — уточняет день', () => {
    render(<UrgentBadge dateKey="2026-05-10" />)

    expect(screen.getByText('SOS · сегодня')).toBeInTheDocument()
  })

  it('смена завтра — уточняет день', () => {
    render(<UrgentBadge dateKey="2026-05-11" />)

    expect(screen.getByText('SOS · завтра')).toBeInTheDocument()
  })

  it('смена позже — день не указывает', () => {
    render(<UrgentBadge dateKey="2026-05-20" />)

    expect(screen.getByText('SOS')).toBeInTheDocument()
  })

  it('день переводится вместе с приложением', async () => {
    await setAppLanguage('en')
    render(<UrgentBadge dateKey="2026-05-10" />)

    expect(screen.getByText('SOS · today')).toBeInTheDocument()
  })
})
