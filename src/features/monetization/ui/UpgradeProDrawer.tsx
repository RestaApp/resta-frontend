import { memo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BarChart3, Bell, FileText, Sparkles, Check, Users } from 'lucide-react'
import { Drawer, DrawerBody, DrawerFooter, DrawerFrame } from '@/components/ui/drawer'
import { DrawerTitleBar } from '@/components/ui/drawer-title-bar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ErrorState } from '@/components/ui/states'
import { ICON_MD_CLASS } from '@/shared/constants/role-icons'
import { useMonetization } from '@/shared/lib/monetization/useMonetization'
import { buildProAnalyticsExample } from '../model/proAnalyticsExample'
import { useSubscriptionCheckout } from '../model/useSubscriptionCheckout'
import { SupplierAnalyticsDashboard } from './SupplierAnalyticsDashboard'
import { SupplierVisitorsCard } from './SupplierVisitorsCard'
import { SupplierVisitorsList } from './SupplierVisitorsList'

interface UpgradeProDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * Что даёт PRO. `hasHint` — под названием есть строка «что это даёт» (`featureHints.<key>`):
 * она нужна там, где название само не объясняет. Аналитику показывает пример ниже.
 * `visitors` — часть аналитики (на сервере одна фича плана `analytics`), но продаёт её отдельная
 * строка: «видно, кто смотрел» понятнее, чем «аналитика».
 */
const PRO_FEATURES = [
  { key: 'analytics', Icon: BarChart3, hasHint: false },
  { key: 'visitors', Icon: Users, hasHint: true },
  { key: 'priority', Icon: Sparkles, hasHint: true },
  { key: 'price_list', Icon: FileText, hasHint: true },
  { key: 'new_restaurant_notifications', Icon: Bell, hasHint: true },
] as const

export const UpgradeProDrawer = memo(function UpgradeProDrawer({
  open,
  onOpenChange,
}: UpgradeProDrawerProps) {
  const { t } = useTranslation()
  const { upgrade, isProcessing } = useSubscriptionCheckout()
  // Что покупаем и за сколько — `terms.pro` с бэкенда; запрашиваем только при открытом drawer.
  // Пока условий нет, оплатить нельзя: запасной цены на фронте нет.
  const { terms, isLoading, isError, refetch } = useMonetization({ skip: !open })
  const pro = terms?.pro
  // Пример аналитики — та же панель, что в профиле с PRO, на выдуманных числах.
  const [analyticsExample] = useState(() => buildProAnalyticsExample(new Date()))

  const handlePay = async () => {
    if (!pro) return
    const ok = await upgrade(pro.plan_name)
    if (ok) onOpenChange(false)
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange} preventClose={isProcessing}>
      <DrawerFrame>
        <DrawerTitleBar
          title={t('monetization.pro.drawerTitle')}
          onClose={() => onOpenChange(false)}
        />

        <DrawerBody className="flex flex-col gap-4 pb-4 pt-2">
          <div className="flex flex-col items-center gap-1 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/15 text-primary">
              <Sparkles className={ICON_MD_CLASS} aria-hidden="true" />
            </span>
            <p className="text-base font-semibold text-foreground">
              {t('monetization.pro.upgradeTitle')}
            </p>
            <p className="text-sm text-muted-foreground">{t('monetization.pro.upgradeSubtitle')}</p>
          </div>

          <ul className="flex flex-col gap-2">
            {PRO_FEATURES.map(({ key, Icon, hasHint }) => (
              <li
                key={key}
                className="flex items-center gap-3 rounded-lg border border-border/50 bg-card/40 p-3"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-sm font-medium text-foreground">
                    {t(`monetization.pro.features.${key}`)}
                  </span>
                  {hasHint ? (
                    <span className="text-xs text-muted-foreground">
                      {t(`monetization.pro.featureHints.${key}`)}
                    </span>
                  ) : null}
                </div>
                <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              </li>
            ))}
          </ul>

          {isError ? <ErrorState className="min-h-0 p-0" onRetry={() => void refetch()} /> : null}

          <section className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-foreground">
                {t('monetization.pro.analyticsExample.title')}
              </p>
              <Badge variant="outline">{t('monetization.pro.analyticsExample.badge')}</Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {t('monetization.pro.analyticsExample.note')}
            </p>
            <SupplierAnalyticsDashboard
              totalViews={analyticsExample.totalViews}
              breakdown={analyticsExample.breakdown}
            />
            <SupplierVisitorsCard>
              <SupplierVisitorsList visitors={analyticsExample.visitors} />
            </SupplierVisitorsCard>
          </section>
        </DrawerBody>

        <DrawerFooter>
          <Button
            type="button"
            onClick={handlePay}
            variant="gradient"
            size="md"
            className="w-full"
            loading={isProcessing || isLoading}
            disabled={isProcessing || !pro}
          >
            {pro
              ? `${t('monetization.pro.payButton')} · ${t('monetization.pro.pricePerMonth', { count: pro.price })}`
              : t('monetization.pro.payButton')}
          </Button>
        </DrawerFooter>
      </DrawerFrame>
    </Drawer>
  )
})
