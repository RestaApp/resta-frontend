import { useTranslation } from 'react-i18next'
import { ErrorState } from '@/components/ui/states'
import type { TelegramAuthFailure } from '@/app/contexts/telegram/useTelegramAuth'

interface AuthFailedScreenProps {
  failure: TelegramAuthFailure
  onRetry: () => void
}

/**
 * Экран вместо загрузки, когда вход не состоялся. Вне Telegram повторять нечего:
 * initData не появится, пока приложение не откроют из Telegram.
 */
export const AuthFailedScreen = ({ failure, onRetry }: AuthFailedScreenProps) => {
  const { t } = useTranslation()

  if (failure === 'outside_telegram') {
    return (
      <ErrorState
        className="min-h-screen"
        title={t('authFailed.outsideTelegramTitle')}
        description={t('authFailed.outsideTelegramDescription')}
      />
    )
  }

  return (
    <ErrorState
      className="min-h-screen"
      title={t('authFailed.signInTitle')}
      description={t('authFailed.signInDescription')}
      onRetry={onRetry}
    />
  )
}
