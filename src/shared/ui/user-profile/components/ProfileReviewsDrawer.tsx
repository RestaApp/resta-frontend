import { memo, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Drawer, DrawerBody, DrawerFrame } from '@/components/ui/drawer'
import { DrawerTitleBar } from '@/components/ui/drawer-title-bar'
import { Loader } from '@/components/ui/loader'
import { ErrorState } from '@/components/ui/states'
import { useGetReviewPagesInfiniteQuery } from '@/services/api/reviewsApi'
import { ProfileReviewsList } from './ProfileReviewsList'

interface ProfileReviewsDrawerProps {
  /** О ком отзывы. */
  userId: number
  open: boolean
  onClose: () => void
}

/**
 * Все отзывы о пользователе. Запрос идёт, только пока шторка открыта; отзывы приходят
 * страницами, следующую подгружает «Показать ещё».
 */
export const ProfileReviewsDrawer = memo(function ProfileReviewsDrawer({
  userId,
  open,
  onClose,
}: ProfileReviewsDrawerProps) {
  const { t } = useTranslation()
  // `currentData`: при смене пользователя `data` ещё держит отзывы прошлого.
  const {
    currentData: data,
    isError,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useGetReviewPagesInfiniteQuery(userId, { skip: !open })
  const reviews = useMemo(() => data?.pages.flatMap(page => page.data), [data])

  return (
    <Drawer open={open} onOpenChange={isOpen => !isOpen && onClose()}>
      <DrawerFrame>
        <DrawerTitleBar title={t('profile.reviews.all')} onClose={onClose} />

        <DrawerBody className="pb-4 pt-2">
          {reviews ? (
            <div className="flex flex-col gap-3">
              <ProfileReviewsList reviews={reviews} />
              {hasNextPage ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full"
                  loading={isFetchingNextPage}
                  onClick={() => void fetchNextPage()}
                >
                  {t('profile.reviews.loadMore')}
                </Button>
              ) : null}
            </div>
          ) : isError ? (
            <ErrorState title={t('errors.loadError')} className="min-h-0 py-10" />
          ) : (
            <Loader className="py-10" />
          )}
        </DrawerBody>
      </DrawerFrame>
    </Drawer>
  )
})
