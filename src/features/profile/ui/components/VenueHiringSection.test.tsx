import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import '@/shared/i18n/config'
import type { AnalyticsHiring } from '@/services/api/analyticsApi'
import { VenueHiringSection } from './VenueHiringSection'

vi.mock('@/components/ui/help-hint', () => ({
  HelpHint: ({ topic }: { topic: string }) => <span>help:{topic}</span>,
}))

const hiring: AnalyticsHiring = {
  hires_total: 12,
  pending_applications: 3,
  current_month: { publications: 2, views: 48, applications: 6, hires: 1 },
  previous_month: { publications: 2, views: 40, applications: 9, hires: 1 },
  first_application_seconds: 10_800,
}

/** Плитка воронки или строка карточки по её подписи. */
const block = (label: string) => screen.getByText(label).parentElement as HTMLElement

describe('VenueHiringSection — сводка по найму за месяц', () => {
  it('показывает воронку текущего месяца и подсказку', () => {
    render(<VenueHiringSection hiring={hiring} />)

    expect(screen.getByText('Найм за месяц')).toBeInTheDocument()
    expect(screen.getByText('help:hiringStats')).toBeInTheDocument()
    expect(within(block('Публикаций')).getByText('2')).toBeInTheDocument()
    expect(within(block('Просмотров')).getByText('48')).toBeInTheDocument()
    expect(within(block('Откликов')).getByText('6')).toBeInTheDocument()
    expect(within(block('Наймов')).getByText('1')).toBeInTheDocument()
  })

  it('рядом с числом — разница с прошлым месяцем; без изменений её нет', () => {
    render(<VenueHiringSection hiring={hiring} />)

    expect(within(block('Просмотров')).getByText('8')).toBeInTheDocument()
    expect(within(block('Откликов')).getByText('3')).toBeInTheDocument()
    expect(block('Публикаций')).toHaveTextContent(/^2Публикаций$/)
  })

  it('показывает отклики без ответа и среднее время до первого отклика', () => {
    render(<VenueHiringSection hiring={hiring} />)

    expect(block('Ждут вашего решения')).toHaveTextContent('3')
    expect(block('До первого отклика')).toHaveTextContent('3 ч')
  })

  it('пока откликов на публикации месяца нет, вместо времени прочерк', () => {
    render(<VenueHiringSection hiring={{ ...hiring, first_application_seconds: null }} />)

    expect(block('До первого отклика')).toHaveTextContent('—')
  })
})
