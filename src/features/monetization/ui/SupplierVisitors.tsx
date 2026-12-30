import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Loader } from '@/components/ui/loader'
import { ErrorState } from '@/components/ui/states'
import { useDetailOverlay } from '@/shared/navigation/overlayContextHooks'
import { useGetVisitorPagesInfiniteQuery } from '@/services/api/analyticsApi'
import { SupplierVisitorsCard } from './SupplierVisitorsCard'
import { SupplierVisitorsDrawer } from './SupplierVisitorsDrawer'
import { SupplierVisitorsList } from './SupplierVisitorsList'

/** Сколько заведений видно в карточке; остальные — в шторке по кнопке «Показать все». */
const PREVIEW_COUNT = 3

/**
 * «Кто смотрел профиль» в аналитике поставщика с PRO (GET /analytics/visitors): заведения,
 * которые за последние 30 дней открывали профиль, и когда каждое было в последний раз. В
 * карточке — последние, все — в шторке. Нажатие на заведение открывает его профиль.
 */
export const SupplierVisitors = () => {
  const { t } = useTranslation()
  const { openGlobalUserProfile } = useDetailOverlay()
  const [isAllOpen, setIsAllOpen] = useState(false)
  const [isReplacedByProfile, setIsReplacedByProfile] = useState(false)
  const { data, isError, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useGetVisitorPagesInfiniteQuery()
  const visitors = useMemo(() => data?.pages.flatMap(page => page.data), [data])

  if (!visitors) {
    return (
      <SupplierVisitorsCard>
        {isError ? (
          <ErrorState title={t('errors.loadError')} className="min-h-0 py-6" />
        ) : (
          <Loader size="sm" className="py-4" />
        )}
      </SupplierVisitorsCard>
    )
  }

  if (visitors.length === 0) {
    return (
      <SupplierVisitorsCard>
        <span className="text-sm text-muted-foreground">
          {t('profile.analytics.visitors.empty')}
        </span>
      </SupplierVisitorsCard>
    )
  }

  const openAll = () => {
    setIsReplacedByProfile(false)
    setIsAllOpen(true)
  }
  // Профиль заведения открывается поверх страницы, шторка со списком ему уступает.
  const openRestaurantFromAll = (restaurantId: number) => {
    setIsReplacedByProfile(true)
    setIsAllOpen(false)
    openGlobalUserProfile(restaurantId)
  }

  return (
    <SupplierVisitorsCard>
      <SupplierVisitorsList
        visitors={visitors.slice(0, PREVIEW_COUNT)}
        onOpenRestaurant={openGlobalUserProfile}
      />
      {visitors.length > PREVIEW_COUNT ? (
        <>
          <Button variant="outline" size="md" className="w-full" onClick={openAll}>
            {t('profile.analytics.visitors.all')}
          </Button>
          <SupplierVisitorsDrawer
            open={isAllOpen}
            onClose={() => setIsAllOpen(false)}
            instantClose={isReplacedByProfile}
            visitors={visitors}
            hasNextPage={hasNextPage}
            isFetchingNextPage={isFetchingNextPage}
            onLoadMore={() => void fetchNextPage()}
            onOpenRestaurant={openRestaurantFromAll}
          />
        </>
      ) : null}
    </SupplierVisitorsCard>
  )
}
