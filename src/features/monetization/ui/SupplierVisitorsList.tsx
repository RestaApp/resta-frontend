import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  SHIFT_CARD_SUB_CLASS,
  SHIFT_CARD_TITLE_CLASS,
} from '@/components/ui/shift-card/shift-card-styles'
import i18n from '@/shared/i18n/config'
import { useLabels } from '@/shared/i18n/hooks'
import { cn } from '@/shared/utils/cn'
import { formatUserDisplayName } from '@/shared/utils/userDisplayName'
import { getUserPhotoUrl } from '@/shared/utils/userFieldNormalizers'
import type { AnalyticsVisitor } from '@/services/api/analyticsApi'

interface SupplierVisitorsListProps {
  visitors: AnalyticsVisitor[]
  /** Открыть профиль заведения. Без него строки не нажимаются — так в примере в окне PRO. */
  onOpenRestaurant?: (restaurantId: number) => void
}

const formatVisitDate = (iso: string): string => {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(i18n.language, {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

const ROW_CLASS = 'flex w-full items-center gap-2 py-3 text-left first:pt-0 last:pb-0'

const VisitorRow = ({
  visitor,
  onOpenRestaurant,
}: {
  visitor: AnalyticsVisitor
  onOpenRestaurant?: (restaurantId: number) => void
}) => {
  const { getRestaurantFormatLabel } = useLabels()
  const { restaurant } = visitor

  const name = formatUserDisplayName(restaurant)
  const photo = getUserPhotoUrl(restaurant)
  const format = restaurant.restaurant_profile?.restaurant_format
  const about = [format ? getRestaurantFormatLabel(format) : null, restaurant.city]
    .filter(Boolean)
    .join(' · ')

  const content = (
    <>
      <Avatar className="h-8 w-8 shrink-0">
        {photo ? <AvatarImage src={photo} alt={name} /> : null}
        <AvatarFallback className="bg-elevated text-xs text-foreground">
          {name.slice(0, 1).toUpperCase() || '?'}
        </AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className={cn(SHIFT_CARD_TITLE_CLASS, 'truncate')}>{name}</div>
        {about ? <div className={SHIFT_CARD_SUB_CLASS}>{about}</div> : null}
        <div className="text-xs leading-snug text-muted-foreground">
          {formatVisitDate(visitor.last_visit_at)}
        </div>
      </div>
    </>
  )

  return onOpenRestaurant ? (
    <button type="button" className={ROW_CLASS} onClick={() => onOpenRestaurant(restaurant.id)}>
      {content}
    </button>
  ) : (
    <div className={ROW_CLASS}>{content}</div>
  )
}

/**
 * Заведения, которые открывали профиль поставщика, списком — в том порядке, в каком их отдал
 * сервер (сначала те, кто был последним). В строке — кто и когда открывал профиль в последний раз.
 */
export const SupplierVisitorsList = ({ visitors, onOpenRestaurant }: SupplierVisitorsListProps) => (
  <div className="divide-y divide-border/50">
    {visitors.map(visitor => (
      <VisitorRow
        key={visitor.restaurant.id}
        visitor={visitor}
        onOpenRestaurant={onOpenRestaurant}
      />
    ))}
  </div>
)
