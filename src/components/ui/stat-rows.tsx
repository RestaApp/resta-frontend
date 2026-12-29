import { Card } from '@/components/ui/card'
import { SHIFT_CARD_CLASS } from '@/components/ui/shift-card/shift-card-styles'
import { META_MONO_CLASS } from '@/components/ui/ui-patterns'
import { cn } from '@/shared/utils/cn'

export interface StatRow {
  /** Уникальный id (используется как ключ списка). */
  id: string
  label: string
  value: React.ReactNode
}

interface StatRowsProps {
  /** О чём строки — подпись над ними; не нужна, когда карточка в блоке одна. */
  title?: string
  rows: StatRow[]
}

/**
 * Карточка показателей строками: подпись слева, значение справа. Все строки выглядят
 * одинаково — показатели, которым не хватило места в `KpiRow`, идут сюда.
 */
export const StatRows = ({ title, rows }: StatRowsProps) => (
  <Card className={cn(SHIFT_CARD_CLASS, 'flex flex-col gap-3')}>
    {title && <span className={META_MONO_CLASS}>{title}</span>}
    {rows.map(({ id, label, value }) => (
      <div key={id} className="flex items-center justify-between gap-3 text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-semibold">{value}</span>
      </div>
    ))}
  </Card>
)
