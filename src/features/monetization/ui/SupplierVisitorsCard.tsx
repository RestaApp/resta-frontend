import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Card } from '@/components/ui/card'
import { SHIFT_CARD_CLASS } from '@/components/ui/shift-card/shift-card-styles'
import { META_MONO_CLASS } from '@/components/ui/ui-patterns'
import { cn } from '@/shared/utils/cn'

/** Карточка «Кто смотрел профиль» в аналитике поставщика: подпись и то, что под ней. */
export const SupplierVisitorsCard = ({ children }: { children: ReactNode }) => {
  const { t } = useTranslation()

  return (
    <Card className={cn(SHIFT_CARD_CLASS, 'flex flex-col gap-3')}>
      <span className={META_MONO_CLASS}>{t('profile.analytics.visitors.title')}</span>
      {children}
    </Card>
  )
}
