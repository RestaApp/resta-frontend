import { useTranslation } from 'react-i18next'
import { DeltaBadge } from '@/components/ui/delta-badge'
import { HelpHint } from '@/components/ui/help-hint'
import { KpiRow, type KpiItem } from '@/components/ui/kpi-row'
import { StatRows, type StatRow } from '@/components/ui/stat-rows'
import { PROFILE_KPI_TILE_CLASS, PROFILE_SECTION_LABEL_CLASS } from '@/components/ui/ui-patterns'
import type { AnalyticsHiring, AnalyticsHiringMonth } from '@/services/api/analyticsApi'
import { formatWaitTime } from '../../model/utils/formatWaitTime'

interface VenueHiringSectionProps {
  hiring: AnalyticsHiring
}

/**
 * Шаги воронки по порядку: публикаций → просмотров → откликов → наймов. Два ряда по две
 * плитки: четыре в ряд на узком телефоне не вмещают подписи.
 */
const FUNNEL_ROWS: (keyof AnalyticsHiringMonth)[][] = [
  ['publications', 'views'],
  ['applications', 'hires'],
]

/**
 * Сводка заведения по найму за текущий месяц (GET /analytics/my, раздел `hiring`): воронка со
 * сравнением с прошлым месяцем, отклики без ответа и среднее время до первого отклика.
 * Что считает каждое число, объясняет «?».
 */
export const VenueHiringSection = ({ hiring }: VenueHiringSectionProps) => {
  const { t } = useTranslation()
  const { current_month: current, previous_month: previous } = hiring

  const funnelTile = (step: keyof AnalyticsHiringMonth): KpiItem => ({
    id: step,
    value: (
      <span className="inline-flex items-baseline">
        {current[step]}
        <DeltaBadge current={current[step]} previous={previous[step]} />
      </span>
    ),
    label: t(`profile.hiring.funnel.${step}`),
    tone: current[step] > 0 ? 'default' : 'muted',
  })

  const rows: StatRow[] = [
    { id: 'pending', label: t('profile.hiring.pending'), value: hiring.pending_applications },
    {
      id: 'firstApplication',
      label: t('profile.hiring.firstApplication'),
      // Среднего времени нет, пока на публикации этого месяца не пришло ни одного отклика.
      value:
        hiring.first_application_seconds == null
          ? '—'
          : formatWaitTime(hiring.first_application_seconds, t),
    },
  ]

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center gap-1.5">
        <span className={PROFILE_SECTION_LABEL_CLASS}>{t('profile.hiring.title')}</span>
        <HelpHint topic="hiringStats" />
      </div>

      {FUNNEL_ROWS.map(steps => (
        <KpiRow
          key={steps.join()}
          items={steps.map(funnelTile)}
          className="gap-2"
          itemClassName={PROFILE_KPI_TILE_CLASS}
        />
      ))}

      <StatRows rows={rows} />
    </section>
  )
}
