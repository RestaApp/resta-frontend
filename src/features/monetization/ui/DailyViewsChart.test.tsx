import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { DailyViewsChart } from './DailyViewsChart'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { count: number }) =>
      options ? `просмотров: ${options.count}` : key,
  }),
}))
vi.mock('@/shared/i18n/config', () => ({ default: { language: 'ru' } }))

// 4 декабря: в месяце 31 день, пришли первые четыре. Места дней — дети графика по порядку:
// `children[0]` — 1 декабря; шкала стоит перед графиком, подписи оси — после него.
const days = [
  { date: '2026-12-01', views: 2 },
  { date: '2026-12-02', views: 0 },
  { date: '2026-12-03', views: 4 },
  { date: '2026-12-04', views: 1 },
]

describe('DailyViewsChart', () => {
  // График шириной 310 px начинается с 20-го пикселя: на день приходится 10 px.
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 20,
      width: 310,
    } as DOMRect)
  })

  it('пока день не выбран, над графиком число за сегодня — последний день', () => {
    render(<DailyViewsChart days={days} />)

    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', '4 декабря: просмотров: 1')
    expect(screen.getByText('просмотров: 1')).toBeVisible()
    expect(screen.getByRole('slider').children[3]).toHaveAttribute('data-selected', 'true')
  })

  it('нажатие на столбец показывает число за этот день', () => {
    render(<DailyViewsChart days={days} />)

    fireEvent.pointerDown(screen.getByRole('slider'), { clientX: 45 })

    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', '3 декабря: просмотров: 4')
    expect(screen.getByText('просмотров: 4')).toBeVisible()
    expect(screen.getByRole('slider').children[2]).toHaveAttribute('data-selected', 'true')
    expect(screen.getByRole('slider').children[3]).toHaveAttribute('data-selected', 'false')
  })

  it('движение по графику переводит выбор на день под пальцем', () => {
    render(<DailyViewsChart days={days} />)

    fireEvent.pointerMove(screen.getByRole('slider'), { clientX: 25 })
    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', '1 декабря: просмотров: 2')

    fireEvent.pointerMove(screen.getByRole('slider'), { clientX: 35 })
    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', '2 декабря: просмотров: 0')
  })

  it('нажатие на место дней, которые ещё не наступили, выбирает сегодня', () => {
    render(<DailyViewsChart days={days} />)
    fireEvent.pointerDown(screen.getByRole('slider'), { clientX: 25 })

    fireEvent.pointerDown(screen.getByRole('slider'), { clientX: 300 })

    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', '4 декабря: просмотров: 1')
  })

  it('стрелка влево выбирает предыдущий день и не уходит раньше первого', () => {
    render(<DailyViewsChart days={days} />)

    fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowLeft' })
    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', '3 декабря: просмотров: 4')

    fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowLeft' })
    fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowLeft' })
    fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowLeft' })
    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', '1 декабря: просмотров: 2')
  })

  it('стрелка вправо выбирает следующий день и не уходит дальше сегодняшнего', () => {
    render(<DailyViewsChart days={days} />)
    fireEvent.pointerDown(screen.getByRole('slider'), { clientX: 35 })

    fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' })
    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', '3 декабря: просмотров: 4')

    fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' })
    fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' })
    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', '4 декабря: просмотров: 1')
  })

  it('другая клавиша выбор не меняет', () => {
    render(<DailyViewsChart days={days} />)

    fireEvent.keyDown(screen.getByRole('slider'), { key: 'Enter' })

    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', '4 декабря: просмотров: 1')
  })

  it('высота столбца — доля от самого большого дня; у дня без просмотров столбца нет', () => {
    render(<DailyViewsChart days={days} />)

    expect(screen.getByRole('slider').children[2]?.firstElementChild).toHaveStyle({
      height: '100%',
    })
    expect(screen.getByRole('slider').children[0]?.firstElementChild).toHaveStyle({ height: '50%' })
    expect(screen.getByRole('slider').children[3]?.firstElementChild).toHaveStyle({ height: '25%' })
    expect(screen.getByRole('slider').children[1]).toBeEmptyDOMElement()
  })

  it('шкала — от самого большого дня до нуля, под осью — каждый седьмой день месяца', () => {
    render(<DailyViewsChart days={days} />)

    expect(screen.getByRole('slider').previousElementSibling).toHaveTextContent('40')
    expect(screen.getByRole('slider').nextElementSibling).toHaveTextContent('18152229')
  })

  it('в коротком месяце подписей под осью меньше', () => {
    render(<DailyViewsChart days={[{ date: '2026-02-01', views: 3 }]} />)

    expect(screen.getByRole('slider').nextElementSibling).toHaveTextContent('181522')
  })

  it('просмотров не было — столбцов нет, шкала от единицы до нуля', () => {
    render(
      <DailyViewsChart
        days={[
          { date: '2026-12-01', views: 0 },
          { date: '2026-12-02', views: 0 },
        ]}
      />
    )

    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', '2 декабря: просмотров: 0')
    expect(screen.getByRole('slider').children[0]).toBeEmptyDOMElement()
    expect(screen.getByRole('slider').children[1]).toBeEmptyDOMElement()
    expect(screen.getByRole('slider').previousElementSibling).toHaveTextContent('10')
  })

  it('те же числа отданы таблицей — для чтения с экрана', () => {
    render(<DailyViewsChart days={days} />)

    const rows = within(screen.getByRole('table')).getAllByRole('row')

    expect(rows.map(row => row.textContent)).toEqual([
      '1 декабря2',
      '2 декабря0',
      '3 декабря4',
      '4 декабря1',
    ])
  })

  it('дней нет — ничего', () => {
    const { container } = render(<DailyViewsChart days={[]} />)

    expect(container).toBeEmptyDOMElement()
  })
})
