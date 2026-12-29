import type { MouseEvent, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useToast } from '@/shared/lib/hooks/useToast'
import { copyToClipboard } from '@/shared/utils/clipboard'
import { openExternalLink } from '@/shared/utils/telegram'

interface InfoRowLinkProps {
  href: string
  /** Есть у контакта (телефон, почта): что положить в буфер обмена по нажатию. */
  copyText?: string
  children: ReactNode
  className?: string
  title?: string
  onClick?: () => void
}

/**
 * Значение строки профиля, по которому можно нажать.
 *
 * Внешняя ссылка (сайт, прайс-лист) открывается во внешнем браузере средствами Telegram:
 * обычный переход заменил бы Mini App сайтом, и вернуться можно было бы, только закрыв приложение.
 * Ник в Telegram открывает чат в самом Telegram. Вне Telegram ссылку открывает браузер в новой
 * вкладке.
 *
 * Контакт (телефон, почта) копируется в буфер обмена. Ссылка `tel:` / `mailto:` остаётся, но
 * полагаться на неё нельзя: Mini App открывает такие ссылки не на всех клиентах Telegram.
 */
export const InfoRowLink = ({
  href,
  copyText,
  children,
  className,
  title,
  onClick,
}: InfoRowLinkProps) => {
  const { t } = useTranslation()
  const { showToast } = useToast()

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.()

    if (copyText) {
      void copyToClipboard(copyText).then(copied => {
        if (copied) showToast(t('common.copied'), 'success')
      })
      return
    }

    if (openExternalLink(href)) event.preventDefault()
  }

  return (
    <a
      href={href}
      target={copyText ? undefined : '_blank'}
      rel={copyText ? undefined : 'noopener noreferrer'}
      onClick={handleClick}
      className={className}
      title={title}
    >
      {children}
    </a>
  )
}
