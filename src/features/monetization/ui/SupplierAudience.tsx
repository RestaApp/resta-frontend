import { useTranslation } from 'react-i18next'
import { Card } from '@/components/ui/card'
import { SHIFT_CARD_CLASS } from '@/components/ui/shift-card/shift-card-styles'
import { StatRows, type StatRow } from '@/components/ui/stat-rows'
import { META_MONO_CLASS } from '@/components/ui/ui-patterns'
import { useLabels } from '@/shared/i18n/hooks'
import { cn } from '@/shared/utils/cn'
import type { AnalyticsAudience } from '@/services/api/analyticsApi'

interface SupplierAudienceProps {
  audience: AnalyticsAudience
}

interface AudienceGroup {
  label: string
  views: number
}

/** Сколько групп показываем строками; остальные складываются в одну строку «Остальные». */
const TOP_GROUPS = 5

const OTHERS_ROW_ID = 'others'

const toRows = (groups: AudienceGroup[], othersLabel: string): StatRow[] => {
  const rows = groups
    .slice(0, TOP_GROUPS)
    .map(({ label, views }) => ({ id: label, label, value: views }))
  const others = groups.slice(TOP_GROUPS)

  if (others.length === 0) return rows

  const othersViews = others.reduce((sum, { views }) => sum + views, 0)
  return [...rows, { id: OTHERS_ROW_ID, label: othersLabel, value: othersViews }]
}

/**
 * «Кто смотрел» в аналитике поставщика (GET /analytics/my, `breakdown.audience`): сколько раз
 * за месяц профиль открывали заведения каждого формата и из каждого города. Группы приходят
 * уже по убыванию. Профиль в этом месяце никто не открывал — одна строка об этом.
 */
export const SupplierAudience = ({ audience }: SupplierAudienceProps) => {
  const { t } = useTranslation()
  const { getRestaurantFormatLabel } = useLabels()

  if (audience.formats.length === 0) {
    return (
      <Card className={cn(SHIFT_CARD_CLASS, 'flex flex-col gap-3')}>
        <span className={META_MONO_CLASS}>{t('profile.analytics.audience.title')}</span>
        <span className="text-sm text-muted-foreground">
          {t('profile.analytics.audience.empty')}
        </span>
      </Card>
    )
  }

  const othersLabel = t('profile.analytics.audience.others')
  const formats = audience.formats.map(({ restaurant_format: format, views }) => ({
    label: getRestaurantFormatLabel(format),
    views,
  }))
  const cities = audience.cities.map(({ city, views }) => ({
    label: city ?? t('profile.analytics.audience.noCity'),
    views,
  }))

  return (
    <>
      <StatRows
        title={t('profile.analytics.audience.byFormat')}
        rows={toRows(formats, othersLabel)}
      />
      <StatRows title={t('profile.analytics.audience.byCity')} rows={toRows(cities, othersLabel)} />
    </>
  )
}
