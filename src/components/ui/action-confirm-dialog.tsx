import { useTranslation } from 'react-i18next'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { useRetainedValue } from '@/shared/lib/hooks/useRetainedValue'

export interface ActionConfirmation {
  title: string
  description: string
  confirmLabel: string
  /** Удаление, отказ, отмена — красная кнопка подтверждения. */
  destructive?: boolean
  run: () => void
}

interface ActionConfirmDialogProps<Action extends string> {
  /** Действие, которое ждёт подтверждения; `null` — диалог закрыт. */
  pending: Action | null
  confirmations: Record<Action, ActionConfirmation>
  onClose: () => void
}

/**
 * Один диалог подтверждения на все необратимые действия экрана.
 *
 * Экран хранит, какое действие ждёт подтверждения, и описывает каждое в
 * `confirmations`; действие выполняется только после подтверждения.
 */
export function ActionConfirmDialog<Action extends string>({
  pending,
  confirmations,
  onClose,
}: ActionConfirmDialogProps<Action>) {
  const { t } = useTranslation()
  // Диалог закрывается с анимацией — на это время держим его содержимое.
  const shown = useRetainedValue(pending, pending != null)
  if (shown == null) return null

  const confirmation = confirmations[shown]

  return (
    <ConfirmDialog
      open={pending != null}
      onOpenChange={open => !open && onClose()}
      title={confirmation.title}
      description={confirmation.description}
      cancelLabel={t('common.cancel')}
      confirmLabel={confirmation.confirmLabel}
      confirmVariant={confirmation.destructive ? 'destructive' : 'gradient'}
      onConfirm={() => {
        onClose()
        confirmation.run()
      }}
    />
  )
}
