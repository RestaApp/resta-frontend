import { useTranslation } from 'react-i18next'
import { HelpHint } from '@/components/ui/help-hint'
import { KpiRow, type KpiItem } from '@/components/ui/kpi-row'
import { SUBSECTION_TITLE_CLASS } from '@/components/ui/ui-patterns'

interface ShiftStatsSectionProps {
  /** Сколько раз публикацию открывали; сам автор не в счёт. */
  views: number
  /** Сколько откликов она получила за всё время, вместе с отклонёнными и отозванными. */
  applications: number
}

const FULL_PERCENT = 100

/**
 * Доля просмотров, закончившихся откликом, в процентах. Без просмотров её нет. Больше ста
 * не бывает: отозвав отклик и откликнувшись снова, человек даёт два отклика на один просмотр.
 */
const getResponseRate = (views: number, applications: number): number | null =>
  views > 0 ? Math.min(FULL_PERCENT, Math.round((applications / views) * FULL_PERCENT)) : null

/** Показатели своей публикации: «просмотры → отклики». Что считает каждая плитка, объясняет «?». */
export const ShiftStatsSection = ({ views, applications }: ShiftStatsSectionProps) => {
  const { t } = useTranslation()
  const responseRate = getResponseRate(views, applications)

  const items: KpiItem[] = [
    {
      id: 'views',
      value: views,
      label: t('shift.stats.views'),
      tone: views > 0 ? 'default' : 'muted',
    },
    {
      id: 'applications',
      value: applications,
      label: t('shift.stats.applications'),
      tone: applications > 0 ? 'default' : 'muted',
    },
    {
      id: 'response-rate',
      value: responseRate != null ? `${responseRate}%` : '—',
      label: t('shift.stats.responseRate'),
      tone: responseRate != null ? 'default' : 'muted',
    },
  ]

  return (
    <section className="flex flex-col gap-2 border-t border-border pt-4">
      <div className="flex items-center gap-1.5">
        <h2 className={SUBSECTION_TITLE_CLASS}>{t('shift.stats.title')}</h2>
        <HelpHint topic="shiftStats" />
      </div>
      <KpiRow items={items} className="gap-2" />
    </section>
  )
}
