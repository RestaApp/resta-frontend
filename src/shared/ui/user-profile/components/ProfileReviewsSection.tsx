import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Star } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Loader } from '@/components/ui/loader'
import { ErrorState } from '@/components/ui/states'
import { useGetReviewsQuery } from '@/services/api/reviewsApi'
import type { ProfileReviewSummary, ProfileViewModel } from '../buildProfileViewModel'
import { CollapsibleProfileSection } from './profileOverviewPrimitives'
import { ProfileReviewsDrawer } from './ProfileReviewsDrawer'
import { ProfileReviewsList } from './ProfileReviewsList'

/** Сколько последних отзывов видно в секции; остальные — в шторке «Все отзывы». */
const PREVIEW_COUNT = 3

/** Сводка в шапке секции: средняя оценка числом (когда она есть) и сколько отзывов. */
const ReviewsRating = ({ summary }: { summary: ProfileReviewSummary }) => {
  const { t } = useTranslation()

  return (
    <span className="flex shrink-0 items-center gap-1 text-sm text-muted-foreground">
      {summary.rating ? (
        <>
          <Star className="h-3.5 w-3.5 fill-current text-warning" aria-hidden="true" />
          <span className="font-semibold text-foreground">{summary.rating}</span>
          <span aria-hidden="true">·</span>
        </>
      ) : null}
      {t('common.reviewsCount', { count: summary.reviews })}
    </span>
  )
}

const ReviewsPreview = ({ userId }: { userId: number }) => {
  const { t } = useTranslation()
  const [isAllOpen, setIsAllOpen] = useState(false)
  // `currentData`: при смене пользователя `data` ещё держит отзывы прошлого.
  const { currentData: data, isError } = useGetReviewsQuery({
    reviewed_id: userId,
    per_page: PREVIEW_COUNT,
  })

  if (!data) {
    return isError ? (
      <ErrorState title={t('errors.loadError')} className="min-h-0 py-6" />
    ) : (
      <Loader size="sm" className="py-4" />
    )
  }

  const reviews = data.data
  // Число в шапке секции и сам список приходят разными запросами: отзыв могли удалить между ними.
  if (reviews.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('profile.reviews.empty')}</p>
  }

  const hasMore = (data.pagination?.total_count ?? reviews.length) > reviews.length

  return (
    <div className="flex flex-col gap-3">
      <ProfileReviewsList reviews={reviews} />
      {hasMore ? (
        <>
          <Button variant="outline" size="md" className="w-full" onClick={() => setIsAllOpen(true)}>
            {t('profile.reviews.all')}
          </Button>
          <ProfileReviewsDrawer
            userId={userId}
            open={isAllOpen}
            onClose={() => setIsAllOpen(false)}
          />
        </>
      ) : null}
    </div>
  )
}

/**
 * Отзывы о пользователе: в шапке — оценка и число отзывов, внутри — последние отзывы
 * и переход ко всем. Секции нет, пока нет ни оценки, ни отзывов. Отзывы запрашиваются,
 * когда секцию открыли.
 */
export const ProfileReviewsSection = ({
  profile,
  variant,
}: {
  profile: ProfileViewModel
  variant: 'page' | 'drawer'
}) => {
  const { t } = useTranslation()
  const summary = profile.reviewSummary
  if (!summary) return null

  return (
    <CollapsibleProfileSection
      title={t('profile.reviews.title')}
      aside={<ReviewsRating summary={summary} />}
      variant={variant}
    >
      <ReviewsPreview userId={profile.userProfile.id} />
    </CollapsibleProfileSection>
  )
}
