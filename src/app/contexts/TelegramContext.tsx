import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { useTelegramAuth, type TelegramAuthFailure } from './telegram/useTelegramAuth'
import { useTelegramFullscreen } from './telegram/useTelegramFullscreen'
import { useTelegramScrollLock } from './telegram/useTelegramScrollLock'
import { useTelegramAutoLocale } from './telegram/useTelegramAutoLocale'
import type { TelegramWebApp } from './telegram/utils'

interface TelegramContextValue {
  isReady: boolean
  /** Причина, по которой вход не состоялся; `null`, пока вход идёт или уже прошёл. */
  authFailure: TelegramAuthFailure | null
  /** Повторить вход после сбоя. */
  retryAuth: () => void
  telegram: TelegramWebApp | null
  isVerticalSwipesEnabled: boolean
  isFullscreen: boolean
  isOrientationLocked: boolean
  requestFullscreen: () => void
}

const TelegramContext = createContext<TelegramContextValue | undefined>(undefined)

interface TelegramProviderProps {
  children: ReactNode
}

/**
 * Provider оркестрирует subsystem hooks:
 *  • `useTelegramAuth`        — login lifecycle, `isReady`, сбой входа и его повтор, инстанс WebApp;
 *  • `useTelegramFullscreen`  — fullscreen state + `requestFullscreen` API;
 *  • `useTelegramScrollLock`  — блокировка scroll body/html в fullscreen;
 *  • `useTelegramAutoLocale`  — язык устройства Telegram для того, кто не смог войти.
 *
 */
export const TelegramProvider = ({ children }: TelegramProviderProps) => {
  const { isReady, telegram, failure: authFailure, retry: retryAuth } = useTelegramAuth()
  const { isFullscreen, requestFullscreen } = useTelegramFullscreen(telegram)

  useTelegramScrollLock(isFullscreen)
  useTelegramAutoLocale(authFailure !== null)

  const isVerticalSwipesEnabled = telegram?.isVerticalSwipesEnabled ?? true
  const isOrientationLocked = telegram?.isOrientationLocked ?? false

  const value = useMemo<TelegramContextValue>(
    () => ({
      isReady,
      authFailure,
      retryAuth,
      telegram,
      isVerticalSwipesEnabled,
      isFullscreen,
      isOrientationLocked,
      requestFullscreen,
    }),
    [
      isReady,
      authFailure,
      retryAuth,
      telegram,
      isVerticalSwipesEnabled,
      isFullscreen,
      isOrientationLocked,
      requestFullscreen,
    ]
  )

  return <TelegramContext.Provider value={value}>{children}</TelegramContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export const useTelegram = (): TelegramContextValue => {
  const ctx = useContext(TelegramContext)
  if (!ctx) throw new Error('useTelegram должен использоваться внутри TelegramProvider')
  return ctx
}
