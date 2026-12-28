import { Card } from '@/components/ui/card'
import { KPI_VALUE_CLASS, META_MONO_CLASS } from '@/components/ui/ui-patterns'
import { cn } from '@/shared/utils/cn'

export interface KpiItem {
  /** Уникальный id (используется как ключ списка). */
  id: string
  /** Большое число (12 / 4.9 / 1 580). */
  value: React.ReactNode
  /** Подпись маленьким моноширинным шрифтом. */
  label: string
  /** Опц. цвет значения (success / warning / danger / primary). */
  tone?: 'default' | 'success' | 'warning' | 'danger' | 'primary' | 'muted'
}

interface KpiRowProps {
  items: KpiItem[]
  className?: string
  itemClassName?: string
}

const TONE_CLASS: Record<NonNullable<KpiItem['tone']>, string> = {
  default: 'text-foreground',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-destructive',
  primary: 'text-primary',
  muted: 'text-muted-foreground',
}

/**
 * KPI-строка из спецификации (см. E08, E10, R01, R02, S03 в Resta Wireframes).
 * Универсальная сетка из равных карточек: значение крупно, подпись мелким моно.
 * Плитки ряда одной высоты; значение с подписью стоят по центру плитки — и по вертикали
 * тоже, когда у соседней плитки подпись длиннее на строку.
 *
 * SRP: единственная задача — показать KPI. Любая логика расчёта — снаружи.
 */
export const KpiRow = ({ items, className, itemClassName }: KpiRowProps) => (
  <div
    className={cn('grid gap-1', className)}
    style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
  >
    {items.map(({ id, value, label, tone = 'default' }) => (
      <Card
        key={id}
        padding="none"
        className={cn(
          'flex flex-col justify-center gap-1 rounded-lg border-border px-2 py-2.5 text-center',
          itemClassName
        )}
      >
        <div className={cn(KPI_VALUE_CLASS, TONE_CLASS[tone])}>{value}</div>
        <div className={cn(META_MONO_CLASS, 'text-balance')}>{label}</div>
      </Card>
    ))}
  </div>
)
