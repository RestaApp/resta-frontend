import { TrendingDown, TrendingUp } from 'lucide-react'
import { cn } from '@/shared/utils/cn'

interface DeltaBadgeProps {
  current: number
  previous: number
}

/** Стрелка роста или падения относительно прошлого месяца. Без изменений — ничего. */
export const DeltaBadge = ({ current, previous }: DeltaBadgeProps) => {
  const delta = current - previous
  if (delta === 0) return null
  const isUp = delta > 0
  const Icon = isUp ? TrendingUp : TrendingDown
  return (
    <span
      className={cn(
        'ml-1 inline-flex items-center gap-0.5 text-xs font-medium align-middle',
        isUp ? 'text-success' : 'text-destructive'
      )}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      {Math.abs(delta)}
    </span>
  )
}
