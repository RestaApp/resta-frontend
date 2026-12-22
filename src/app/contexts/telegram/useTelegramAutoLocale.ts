import { useEffect } from 'react'
import { getTelegramLanguageCode } from '@/shared/utils/telegram'
import { telegramCodeToLocale, setAppLanguage } from '@/shared/i18n/config'
import { STORAGE_KEYS } from '@/shared/constants/storage'
import { getLocalStorageItem } from '@/shared/utils/localStorage'

/**
 * Язык для того, кто не смог войти: профиля с языком нет, поэтому, если язык не
 * зафиксирован в `localStorage`, берём язык устройства Telegram. Пока вход идёт или
 * состоялся, язык задаёт `useTelegramAuth` по профилю.
 */
export const useTelegramAutoLocale = (hasAuthFailed: boolean): void => {
  useEffect(() => {
    if (!hasAuthFailed) return
    if (getLocalStorageItem(STORAGE_KEYS.LOCALE)) return

    void setAppLanguage(telegramCodeToLocale(getTelegramLanguageCode()))
  }, [hasAuthFailed])
}
