import { useTranslation } from 'react-i18next'
import { DeltaBadge } from '@/components/ui/delta-badge'
import { KpiRow, type KpiItem } from '@/components/ui/kpi-row'
import { StatRows, type StatRow } from '@/components/ui/stat-rows'
import type { AnalyticsBreakdown, ContactType } from '@/services/api/analyticsApi'
import { ANALYTICS_KPI_ITEM_CLASS } from './analyticsStyles'
import { DailyViewsChart } from './DailyViewsChart'
import { SupplierAudience } from './SupplierAudience'

const CONTACT_ORDER: ContactType[] = ['phone', 'telegram', 'email', 'website']

interface SupplierAnalyticsDashboardProps {
  /** Просмотры профиля за всё время. */
  totalViews: number
  breakdown: AnalyticsBreakdown
}

/**
 * Панель аналитики поставщика с PRO (раздел `breakdown` ответа GET /analytics/my):
 *  • плитками — просмотры (со сравнением с прошлым месяцем), уникальных посетителей и CTR;
 *  • строками одного вида — запросы прайса, клики по каждому контакту (и когда их ноль)
 *    и просмотры за всё время;
 *  • графиком — просмотры по дням текущего месяца;
 *  • строками — кто смотрел в этом месяце: по формату заведения и по городу.
 * Рисует то, что дали: свои числа — в профиле (`SupplierAnalyticsCard`), примерные — в окне
 * «Перейти на PRO» (`UpgradeProDrawer`), поэтому пример не расходится с настоящей панелью.
 */
export const SupplierAnalyticsDashboard = ({
  totalViews,
  breakdown,
}: SupplierAnalyticsDashboardProps) => {
  const { t } = useTranslation()
  const { current_month: current, previous_month: previous } = breakdown

  const kpis: KpiItem[] = [
    {
      id: 'views',
      value: (
        <span className="inline-flex items-baseline">
          {current.views}
          <DeltaBadge current={current.views} previous={previous.views} />
        </span>
      ),
      label: t('profile.analytics.views'),
      tone: 'primary',
    },
    {
      id: 'unique',
      value: current.unique_viewers,
      label: t('profile.analytics.uniqueViewers'),
    },
    {
      id: 'ctr',
      value: `${current.ctr.toFixed(1)}%`,
      label: t('profile.analytics.ctr'),
      tone: current.ctr > 0 ? 'success' : 'muted',
    },
  ]

  const rows: StatRow[] = [
    {
      id: 'price-list-requests',
      label: t('profile.analytics.priceListRequests'),
      value: current.price_list_requests,
    },
    ...CONTACT_ORDER.map(type => ({
      id: type,
      label: t(`profile.analytics.contactClicksBy.${type}`),
      value: current.contact_clicks[type] ?? 0,
    })),
    { id: 'all-time-views', label: t('profile.analytics.allTimeViews'), value: totalViews },
  ]

  return (
    <>
      <KpiRow items={kpis} className="gap-2" itemClassName={ANALYTICS_KPI_ITEM_CLASS} />

      <StatRows rows={rows} />

      <DailyViewsChart days={breakdown.daily_views} />

      <SupplierAudience audience={breakdown.audience} />
    </>
  )
}
