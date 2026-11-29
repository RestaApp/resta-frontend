import { Flame } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { ICON_SM_CLASS } from '@/shared/constants/role-icons'
import { addDaysToISODate, toLocalISODateKey } from '@/shared/utils/datetime'
import { cn } from '@/shared/utils/cn'

interface UrgentBadgeProps {
  /** YYYY-MM-DD старта смены: для «сегодня» и «завтра» значок уточняет, когда. */
  dateKey?: string | null
  className?: string
}

/**
 * Ключ надписи. Фраза переводится целиком («SOS · сегодня»), а не склеивается
 * из частей: порядок слов и разделитель в другом языке могут быть иными.
 */
const getUrgentLabelKey = (dateKey?: string | null): string => {
  if (!dateKey) return 'shift.sosBadge'
  const todayKey = toLocalISODateKey(new Date())
  if (dateKey === todayKey) return 'shift.sosBadgeToday'
  if (dateKey === addDaysToISODate(todayKey, 1)) return 'shift.sosBadgeTomorrow'
  return 'shift.sosBadge'
}

/**
 * Единый значок срочной публикации — «SOS», при необходимости с днём.
 * Один на всё приложение: карточка в ленте, экран деталей, пример в справке.
 */
export const UrgentBadge = ({ dateKey, className }: UrgentBadgeProps) => {
  const { t } = useTranslation()

  return (
    <Badge variant="sos" className={cn('shrink-0', className)}>
      <Flame className={ICON_SM_CLASS} aria-hidden />
      {t(getUrgentLabelKey(dateKey))}
    </Badge>
  )
}
