import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Card } from '@/components/ui/card'
import { SHIFT_CARD_CLASS } from '@/components/ui/shift-card/shift-card-styles'
import { META_MONO_CLASS } from '@/components/ui/ui-patterns'
import i18n from '@/shared/i18n/config'
import { cn } from '@/shared/utils/cn'
import type { AnalyticsDay } from '@/services/api/analyticsApi'

interface DailyViewsChartProps {
  /** Дни месяца с первого числа по сегодня, без пропусков. */
  days: AnalyticsDay[]
}

/** Подпись под осью — у каждого седьмого дня: 1, 8, 15, 22, 29. */
const AXIS_LABEL_STEP = 7

/** На сколько дней сдвигает выбор клавиша-стрелка. */
const STEP_BY_KEY: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 }

/**
 * Заливка столбца. Чистый основной цвет на тёмной карточке светлее, чем годится для заливки
 * графика, поэтому 90%.
 */
const BAR_CLASS = 'min-h-0.5 w-full max-w-6 rounded-t-[4px] bg-primary/90'

/** Место одного дня во всю высоту графика; у выбранного дня — подложка. */
const SLOT_CLASS = 'flex h-full items-end justify-center data-[selected=true]:bg-foreground/10'

const AXIS_TEXT_CLASS = cn(META_MONO_CLASS, 'leading-none')

const toDate = (isoDate: string): Date => new Date(`${isoDate}T00:00:00`)

const formatDay = (isoDate: string): string =>
  new Intl.DateTimeFormat(i18n.language, { day: 'numeric', month: 'long' }).format(toDate(isoDate))

const daysInMonth = (isoDate: string): number => {
  const date = toDate(isoDate)
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
}

/**
 * Просмотры профиля по дням текущего месяца — столбцы. Ширина графика — весь месяц: дни,
 * которые ещё не наступили, остаются пустым местом справа, и столбцы не растягиваются в начале
 * месяца. Над графиком — число за выбранный день; пока день не выбран, это сегодня. День
 * выбирают нажатием, движением по графику или стрелками. Те же числа таблицей — для программ
 * чтения с экрана.
 */
export const DailyViewsChart = ({ days }: DailyViewsChartProps) => {
  const { t } = useTranslation()
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)

  const lastIndex = days.length - 1
  const activeIndex = Math.min(selectedIndex ?? lastIndex, lastIndex)
  const active = days[activeIndex]

  if (!active) return null

  const slotCount = daysInMonth(active.date)
  const gridTemplateColumns = `repeat(${slotCount}, minmax(0, 1fr))`
  // Высота столбца — доля от самого большого дня; без просмотров шкала от нуля до единицы.
  const peak = Math.max(...days.map(day => day.views), 1)
  const axisDays = Array.from(
    { length: Math.ceil(slotCount / AXIS_LABEL_STEP) },
    (_, index) => index * AXIS_LABEL_STEP + 1
  )

  const title = t('profile.analytics.dailyViews.title')
  const activeDay = formatDay(active.date)
  const activeViews = t('profile.analytics.dailyViews.count', { count: active.views })

  const select = (index: number) => setSelectedIndex(Math.min(Math.max(index, 0), lastIndex))

  const selectUnderPointer = (event: PointerEvent<HTMLDivElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect()
    select(Math.floor(((event.clientX - left) / width) * slotCount))
  }

  const selectByKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = STEP_BY_KEY[event.key]
    if (!step) return

    event.preventDefault()
    select(activeIndex + step)
  }

  return (
    <Card className={cn(SHIFT_CARD_CLASS, 'flex flex-col gap-3')}>
      <span className={META_MONO_CLASS}>{title}</span>

      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-muted-foreground">{activeDay}</span>
        <span className="font-semibold">{activeViews}</span>
      </div>

      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1.5">
        <div
          className={cn(AXIS_TEXT_CLASS, 'flex flex-col justify-between text-right')}
          aria-hidden="true"
        >
          <span>{peak}</span>
          <span>0</span>
        </div>

        <div
          role="slider"
          tabIndex={0}
          aria-label={title}
          aria-valuemin={1}
          aria-valuemax={days.length}
          aria-valuenow={activeIndex + 1}
          aria-valuetext={`${activeDay}: ${activeViews}`}
          onPointerDown={selectUnderPointer}
          onPointerMove={selectUnderPointer}
          onKeyDown={selectByKey}
          className="grid h-16 touch-pan-y gap-x-0.5 border-y border-border outline-none focus-visible:border-primary"
          style={{ gridTemplateColumns }}
        >
          {days.map((day, index) => (
            <div key={day.date} data-selected={index === activeIndex} className={SLOT_CLASS}>
              {day.views > 0 && (
                <div className={BAR_CLASS} style={{ height: `${(day.views / peak) * 100}%` }} />
              )}
            </div>
          ))}
        </div>

        <div
          className={cn(AXIS_TEXT_CLASS, 'col-start-2 grid')}
          style={{ gridTemplateColumns }}
          aria-hidden="true"
        >
          {axisDays.map(day => (
            <span
              key={day}
              className="flex justify-center whitespace-nowrap"
              style={{ gridColumnStart: day }}
            >
              {day}
            </span>
          ))}
        </div>
      </div>

      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>
          {days.map(day => (
            <tr key={day.date}>
              <th scope="row">{formatDay(day.date)}</th>
              <td>{day.views}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}
