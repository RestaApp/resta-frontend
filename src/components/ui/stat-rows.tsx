import { Card } from '@/components/ui/card'
import { SHIFT_CARD_CLASS } from '@/components/ui/shift-card/shift-card-styles'
import { cn } from '@/shared/utils/cn'

export interface StatRow {
  /** Уникальный id (используется как ключ списка). */
  id: string
  label: string
  value: React.ReactNode
}

interface StatRowsProps {
  rows: StatRow[]
}

/**
 * Карточка показателей строками: подпись слева, значение справа. Все строки выглядят
 * одинаково — показатели, которым не хватило места в `KpiRow`, идут сюда.
 */
export const StatRows = ({ rows }: StatRowsProps) => (
  <Card className={cn(SHIFT_CARD_CLASS, 'flex flex-col gap-3')}>
    {rows.map(({ id, label, value }) => (
      <div key={id} className="flex items-center justify-between gap-3 text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-semibold">{value}</span>
      </div>
    ))}
  </Card>
)
