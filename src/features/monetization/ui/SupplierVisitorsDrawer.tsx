import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Drawer, DrawerBody, DrawerFrame } from '@/components/ui/drawer'
import { DrawerTitleBar } from '@/components/ui/drawer-title-bar'
import type { AnalyticsVisitor } from '@/services/api/analyticsApi'
import { SupplierVisitorsList } from './SupplierVisitorsList'

interface SupplierVisitorsDrawerProps {
  open: boolean
  onClose: () => void
  /** Шторку сменяет профиль заведения — закрываем её без анимации ухода. */
  instantClose: boolean
  /** Все уже полученные заведения. */
  visitors: AnalyticsVisitor[]
  hasNextPage: boolean
  isFetchingNextPage: boolean
  onLoadMore: () => void
  onOpenRestaurant: (restaurantId: number) => void
}

/** Все заведения, которые открывали профиль; следующую страницу подгружает «Показать ещё». */
export const SupplierVisitorsDrawer = ({
  open,
  onClose,
  instantClose,
  visitors,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  onOpenRestaurant,
}: SupplierVisitorsDrawerProps) => {
  const { t } = useTranslation()

  return (
    <Drawer open={open} onOpenChange={isOpen => !isOpen && onClose()} instantClose={instantClose}>
      <DrawerFrame>
        <DrawerTitleBar title={t('profile.analytics.visitors.title')} onClose={onClose} />

        <DrawerBody className="flex flex-col gap-3 pb-4 pt-2">
          <SupplierVisitorsList visitors={visitors} onOpenRestaurant={onOpenRestaurant} />
          {hasNextPage ? (
            <Button
              variant="ghost"
              size="sm"
              className="w-full"
              loading={isFetchingNextPage}
              onClick={onLoadMore}
            >
              {t('profile.analytics.visitors.loadMore')}
            </Button>
          ) : null}
        </DrawerBody>
      </DrawerFrame>
    </Drawer>
  )
}
