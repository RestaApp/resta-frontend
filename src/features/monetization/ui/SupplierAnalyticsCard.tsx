import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import { KpiRow } from '@/components/ui/kpi-row'
import { PROFILE_SECTION_LABEL_CLASS } from '@/components/ui/ui-patterns'
import { HelpHint } from '@/components/ui/help-hint'
import { useGetMyAnalyticsQuery } from '@/services/api/analyticsApi'
import { ANALYTICS_KPI_ITEM_CLASS } from './analyticsStyles'
import { SupplierAnalyticsDashboard } from './SupplierAnalyticsDashboard'
import { SupplierVisitors } from './SupplierVisitors'

/**
 * Блок «Аналитика профиля» у поставщика (GET /analytics/my):
 *  • есть раздел `breakdown` (PRO) — панель `SupplierAnalyticsDashboard` и список заведений,
 *    которые открывали профиль (`SupplierVisitors`);
 *  • при `analytics_locked` (решает бэкенд: FREE-план в фазе монетизации) — только общее число
 *    просмотров. PRO здесь не предлагаем: рядом стоит карточка подписки (`SubscriptionCard`),
 *    а что закрыто планом, говорит подсказка у заголовка.
 * Роль не проверяет: рисует то, что пришло. У сотрудника и заведения нет ни разбивки,
 * ни признака `analytics_locked` — карточки нет.
 */
export const SupplierAnalyticsCard = memo(function SupplierAnalyticsCard() {
  const { t } = useTranslation()
  const { data } = useGetMyAnalyticsQuery()

  if (!data) return null

  const { total_views: allTimeViews, analytics_locked, breakdown } = data.data

  const header = (
    <div className="flex items-center gap-1.5">
      <span className={PROFILE_SECTION_LABEL_CLASS}>{t('profile.analytics.title')}</span>
      <HelpHint topic="analytics" />
    </div>
  )

  // FREE-план отдаёт только total_views без разбивки (analytics_locked: true) — показываем это число.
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
          itemClassName={ANALYTICS_KPI_ITEM_CLASS}
        />
      </section>
    )
  }

  // Разбивки нет, а бэкенд доступ не закрывал: дашборд не построить и предлагать PRO не за что.
  if (!breakdown) return null

  return (
    <section className="flex flex-col gap-2">
      {header}

      <SupplierAnalyticsDashboard totalViews={allTimeViews} breakdown={breakdown} />

      <SupplierVisitors />
    </section>
  )
})
