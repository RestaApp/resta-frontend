import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { UsageIndicator } from './UsageIndicator'

// vi.mock хойстится выше импортов — спаи создаём через vi.hoisted.
const mocks = vi.hoisted(() => ({ useMonetization: vi.fn() }))

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: { remaining?: number; limit?: number }) =>
      params ? `${key}:${params.remaining}/${params.limit}` : key,
  }),
}))
vi.mock('@/store/hooks', () => ({ useAppSelector: () => 'venue' }))
vi.mock('@/shared/lib/monetization/useMonetization', () => ({
  useMonetization: mocks.useMonetization,
}))
vi.mock('@/components/ui/help-hint', () => ({ HelpHint: () => null }))

describe('UsageIndicator', () => {
  beforeEach(() => {
    mocks.useMonetization.mockReset()
  })

  it('бэкенд не отдал usage (полная монетизация или ответа ещё нет) — ничего', () => {
    mocks.useMonetization.mockReturnValue({ usage: null })

    const { container } = render(<UsageIndicator shiftType="vacancy" />)

    expect(container).toBeEmptyDOMElement()
  })

  it('показывает остаток бесплатного лимита из usage', () => {
    mocks.useMonetization.mockReturnValue({
      usage: { monthly_vacancies: { used: 1, limit: 3, remaining: 2 } },
    })

    render(<UsageIndicator shiftType="vacancy" />)

    expect(screen.getByText('monetization.usage.vacancies:2/3')).toBeInTheDocument()
  })

  it('лимит исчерпан — предупреждение', () => {
    mocks.useMonetization.mockReturnValue({
      usage: { monthly_vacancies: { used: 3, limit: 3, remaining: 0 } },
    })

    render(<UsageIndicator shiftType="vacancy" />)

    expect(screen.getByText('monetization.usage.exhausted')).toBeInTheDocument()
  })

  it('в usage нет записи для этого типа публикации — ничего', () => {
    mocks.useMonetization.mockReturnValue({ usage: {} })

    const { container } = render(<UsageIndicator shiftType="vacancy" />)

    expect(container).toBeEmptyDOMElement()
  })
})
