import { Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/shared/utils/cn'

interface ProBadgeProps {
  className?: string
}

/**
 * Значок поставщика с подпиской PRO — искра цвета приложения, без слова: та же иконка, что у PRO
 * в карточке подписки и в окне перехода на PRO. Один на всё приложение: рядом с названием в
 * карточке списка поставщиков и в шапке профиля. Показывать ли его, решает сервер — поле
 * `pro_badge` пользователя.
 */
export const ProBadge = ({ className }: ProBadgeProps) => {
  const { t } = useTranslation()

  return (
    <Sparkles
      role="img"
      aria-label={t('monetization.pro.badge')}
      className={cn('h-4 w-4 shrink-0 text-primary', className)}
    />
  )
}
