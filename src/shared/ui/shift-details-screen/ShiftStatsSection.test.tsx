import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import '@/shared/i18n/config'
import { ShiftStatsSection } from './ShiftStatsSection'

vi.mock('@/components/ui/help-hint', () => ({
  HelpHint: ({ topic }: { topic: string }) => <span>подсказка {topic}</span>,
}))

/** Значение плитки по её подписи: «Просмотров» → «48». */
const tileValue = (label: string) => screen.getByText(label).previousElementSibling?.textContent

describe('ShiftStatsSection', () => {
  it('показывает просмотры, отклики за всё время и долю откликов', () => {
    render(<ShiftStatsSection views={48} applications={6} />)

    expect(screen.getByRole('heading', { name: 'Показатели' })).toBeInTheDocument()
    expect(tileValue('Просмотров')).toBe('48')
    expect(tileValue('Всего откликов')).toBe('6')
    expect(tileValue('Доля откликов')).toBe('13%')
  })

  it('рядом с заголовком — подсказка о том, что считает каждая плитка', () => {
    render(<ShiftStatsSection views={48} applications={6} />)

    expect(screen.getByText('подсказка shiftStats')).toBeInTheDocument()
  })

  it('пока публикацию никто не открыл — доли откликов нет', () => {
    render(<ShiftStatsSection views={0} applications={0} />)

    expect(tileValue('Просмотров')).toBe('0')
    expect(tileValue('Всего откликов')).toBe('0')
    expect(tileValue('Доля откликов')).toBe('—')
  })

  it('просмотры есть, откликов нет — доля нулевая', () => {
    render(<ShiftStatsSection views={20} applications={0} />)

    expect(tileValue('Доля откликов')).toBe('0%')
  })

  it('откликов больше, чем просмотров, — доля не выше ста процентов', () => {
    render(<ShiftStatsSection views={1} applications={2} />)

    expect(tileValue('Доля откликов')).toBe('100%')
  })
})
