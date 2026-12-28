import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import { Star } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { ExpandableText } from '@/components/ui/expandable-text'
import {
  SHIFT_CARD_SUB_CLASS,
  SHIFT_CARD_TITLE_CLASS,
} from '@/components/ui/shift-card/shift-card-styles'
import { cn } from '@/shared/utils/cn'
import i18n from '@/shared/i18n/config'
import { getUserPhotoUrl } from '@/shared/utils/userFieldNormalizers'
import type { ReviewItem } from '@/services/api/reviewsApi'

const MAX_RATING = 5

const formatReviewDate = (iso: string): string => {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(i18n.language, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
}

const ReadOnlyStars = memo(function ReadOnlyStars({ rating }: { rating: number }) {
  return (
    <div className="flex shrink-0 items-center gap-0.5" aria-label={`${rating}`}>
      {Array.from({ length: MAX_RATING }, (_, index) => (
        <Star
          key={index}
          className={cn(
            'h-3 w-3',
            index < rating ? 'fill-current text-warning' : 'text-muted-foreground/30'
          )}
          aria-hidden="true"
        />
      ))}
    </div>
  )
})

const ReviewRow = memo(function ReviewRow({ review }: { review: ReviewItem }) {
  const { t } = useTranslation()
  // Автора анонимного отзыва сервер не отдаёт, а вместо имени присылает английскую
  // заглушку — подпись своя, на языке интерфейса.
  const name = review.anonymous
    ? t('reviews.anonymousAuthor')
    : review.reviewer_name || review.reviewer?.full_name || review.reviewer?.name || ''
  const date = review.created_at ? formatReviewDate(review.created_at) : ''
  const photo = review.anonymous || !review.reviewer ? null : getUserPhotoUrl(review.reviewer)

  return (
    <div className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Avatar className="h-8 w-8 shrink-0">
            {photo ? <AvatarImage src={photo} alt={name} /> : null}
            <AvatarFallback className="bg-elevated text-xs text-foreground">
              {name.slice(0, 1).toUpperCase() || '?'}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <div className={cn(SHIFT_CARD_TITLE_CLASS, 'truncate')}>{name}</div>
            {date ? <div className={SHIFT_CARD_SUB_CLASS}>{date}</div> : null}
          </div>
        </div>
        <ReadOnlyStars rating={review.rating} />
      </div>
      {review.comment ? <ExpandableText text={review.comment} /> : null}
    </div>
  )
})

/** Отзывы о пользователе списком — в том порядке, в каком их отдал сервер (новые сверху). */
export const ProfileReviewsList = memo(function ProfileReviewsList({
  reviews,
}: {
  reviews: ReviewItem[]
}) {
  return (
    <div className="divide-y divide-border/50">
      {reviews.map(review => (
        <ReviewRow key={review.id} review={review} />
      ))}
    </div>
  )
})
