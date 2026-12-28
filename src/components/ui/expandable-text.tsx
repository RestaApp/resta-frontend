import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FORMATTED_USER_TEXT_CLASS } from '@/components/ui/ui-patterns'
import { cn } from '@/shared/utils/cn'

/**
 * Текст, написанный пользователем: виден тремя строками, длинный разворачивается на месте
 * по «Читать далее». Переносы строк автора сохраняются, длинное слово или ссылка
 * переносится, а не уходит за край.
 *
 * Обрезан ли текст, замеряется один раз — когда абзац появился на экране. Если текст у того
 * же места может смениться, вызывающий передаёт `key`.
 */
export const ExpandableText = ({ text }: { text: string }) => {
  const { t } = useTranslation()
  const [isExpanded, setIsExpanded] = useState(false)
  const [isClipped, setIsClipped] = useState(false)
  const measureRef = useCallback((paragraph: HTMLParagraphElement | null) => {
    if (paragraph) setIsClipped(paragraph.scrollHeight > paragraph.clientHeight)
  }, [])

  return (
    <div className="flex flex-col gap-1.5">
      <p
        ref={measureRef}
        className={cn(
          'text-sm text-muted-foreground',
          FORMATTED_USER_TEXT_CLASS,
          !isExpanded && 'line-clamp-3'
        )}
      >
        {text}
      </p>
      {isClipped ? (
        <button
          type="button"
          onClick={() => setIsExpanded(value => !value)}
          aria-expanded={isExpanded}
          data-haptic="selection"
          className="inline-flex w-fit text-sm font-semibold text-primary transition-opacity hover:opacity-80"
        >
          {isExpanded ? t('common.showLess') : t('common.readMore')}
        </button>
      ) : null}
    </div>
  )
}
