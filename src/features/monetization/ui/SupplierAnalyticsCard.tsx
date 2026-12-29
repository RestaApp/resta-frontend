import { memo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Lock } from 'lucide-react'
import { DeltaBadge } from '@/components/ui/delta-badge'
import { KpiRow, type KpiItem } from '@/components/ui/kpi-row'
import { StatRows, type StatRow } from '@/components/ui/stat-rows'
import { PROFILE_SECTION_LABEL_CLASS } from '@/components/ui/ui-patterns'
import {
  SHIFT_CARD_CLASS,
  SHIFT_CARD_LOGO_CLASS,
  SHIFT_CARD_TITLE_CLASS,
} from '@/components/ui/shift-card/shift-card-styles'
import { cn } from '@/shared/utils/cn'
import { HelpHint } from '@/components/ui/help-hint'
import { useGetMyAnalyticsQuery, type ContactType } from '@/services/api/analyticsApi'
import { DailyViewsChart } from './DailyViewsChart'
import { SupplierAudience } from './SupplierAudience'
import { UpgradeProDrawer } from './UpgradeProDrawer'

const CONTACT_ORDER: ContactType[] = ['phone', 'telegram', 'email', 'website']

const KPI_ITEM_CLASS = 'rounded-lg border-border bg-card px-2 py-3'

/**
 * Дашборд аналитики поставщика (GET /analytics/my, раздел `breakdown`).
 *  • плитками — просмотры (со сравнением с прошлым месяцем), уникальных посетителей и CTR;
 *  • строками одного вида — запросы прайса, клики по каждому контакту (и когда их ноль)
 *    и просмотры за всё время;
 *  • графиком — просмотры по дням текущего месяца;
 *  • строками — кто смотрел в этом месяце: по формату заведения и по городу;
 *  • при `analytics_locked` (решает бэкенд: FREE-план в фазе монетизации) — только общее число
 *    просмотров и локап с CTA на PRO.
 * Роль не проверяет: рисует то, что пришло. У сотрудника и заведения нет ни разбивки,
 * ни локапа — карточки нет.
 */
export const SupplierAnalyticsCard = memo(function SupplierAnalyticsCard() {
  const { t } = useTranslation()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const { data } = useGetMyAnalyticsQuery()

  if (!data) return null

  const { total_views: allTimeViews, analytics_locked, breakdown } = data.data

  const header = (
    <div className="flex items-center gap-1.5">
      <span className={PROFILE_SECTION_LABEL_CLASS}>{t('profile.analytics.title')}</span>
      <HelpHint topic="analytics" />
    </div>
  )

  // FREE-план отдаёт только total_views без разбивки (analytics_locked: true):
  // показываем это число и локап — остальное на PRO.
  if (analytics_locked) {
    return (
      <section className="flex flex-col gap-2">
        {header}

        <KpiRow
          items={[
            {
              id: 'all-time-views',
              value: allTimeViews,
              label: t('profile.analytics.allTimeViews'),
              tone: allTimeViews > 0 ? 'primary' : 'muted',
            },
          ]}
          itemClassName={KPI_ITEM_CLASS}
        />

        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          data-haptic="light"
          className={cn(SHIFT_CARD_CLASS, 'flex w-full items-center gap-3 text-left')}
        >
          <span className={cn(SHIFT_CARD_LOGO_CLASS, 'bg-primary/15 text-primary')}>
            <Lock className="h-5 w-5" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className={cn(SHIFT_CARD_TITLE_CLASS, 'truncate')}>
              {t('profile.analytics.lockedTitle')}
            </span>
            <span className="truncate text-xs text-muted-foreground">
              {t('profile.analytics.lockedSubtitle')}
            </span>
          </div>
        </button>
        <UpgradeProDrawer open={drawerOpen} onOpenChange={setDrawerOpen} />
      </section>
    )
  }

  // Разбивки нет, а бэкенд доступ не закрывал: дашборд не построить и предлагать PRO не за что.
  if (!breakdown) return null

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
    { id: 'all-time-views', label: t('profile.analytics.allTimeViews'), value: allTimeViews },
  ]

  return (
    <section className="flex flex-col gap-2">
      {header}

      <KpiRow items={kpis} className="gap-2" itemClassName={KPI_ITEM_CLASS} />

      <StatRows rows={rows} />

      <DailyViewsChart days={breakdown.daily_views} />

      <SupplierAudience audience={breakdown.audience} />
    </section>
  )
})
