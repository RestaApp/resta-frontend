import { useCallback, useEffect, useRef, useState } from 'react'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { setInitData, setReady } from '@/store/slices/telegramSlice'
import { selectUserData } from '@/store/slices/userSlice'
import { authService } from '@/services/auth'
import { usersApi } from '@/services/api/usersApi'
import { useAuthActions } from '@/shared/lib/hooks/useAuth'
import { updateUserDataInStore } from '@/shared/utils/userData'
import { getTelegramWebApp, getTelegramLanguageCode } from '@/shared/utils/telegram'
import { telegramCodeToLocale, setAppLanguage, type Locale } from '@/shared/i18n/config'
import { STORAGE_KEYS } from '@/shared/constants/storage'
import { getLocalStorageItem } from '@/shared/utils/localStorage'
import { APP_EVENTS, onAppEvent } from '@/shared/utils/appEvents'
import type { UserData } from '@/services/api/authApi'
import { configureTelegram, type TelegramWebApp } from './utils'

/**
 * In‑flight guard защищает от двойного логина при StrictMode и параллельных
 * вызовах. Хранится на module level — общая на все провайдеры (в нашем приложении один).
 */
let loginPromise: Promise<TelegramWebApp | null> | null = null

const applyLanguage = async (userData: UserData | null) => {
  // 1) localStorage явно выбранный пользователем язык — приоритет.
  const saved = getLocalStorageItem(STORAGE_KEYS.LOCALE)
  if (saved === 'ru' || saved === 'en') {
    await setAppLanguage(saved)
    return
  }
  // 2) Язык из профиля.
  const userLang = userData?.language
  const localeFromUser: Locale | null =
    userLang === 'ru' || userLang === 'en' ? (userLang as Locale) : null
  if (localeFromUser) {
    await setAppLanguage(localeFromUser)
    return
  }
  // 3) Telegram device language.
  await setAppLanguage(telegramCodeToLocale(getTelegramLanguageCode()))
}

const getInitData = async (): Promise<string | null> => {
  const webApp = getTelegramWebApp()
  if (webApp?.initData) return webApp.initData
  if (import.meta.env.DEV) {
    const { MOCK_INIT_DATA } = await import('@/app/config/telegram')
    return MOCK_INIT_DATA
  }
  return null
}

/**
 * Почему вход не состоялся:
 *  • `outside_telegram` — приложение открыто не в Telegram, initData взять неоткуда;
 *  • `sign_in_failed`   — initData есть, но обмен на сессию не прошёл (сеть, 5xx, 422).
 */
export type TelegramAuthFailure = 'outside_telegram' | 'sign_in_failed'

/** Вход идёт, состоялся или не состоялся: одно значение, чтобы состояния не пересекались. */
type AuthStatus = 'pending' | 'ready' | TelegramAuthFailure

class OutsideTelegramError extends Error {}

interface UseTelegramAuthResult {
  isReady: boolean
  telegram: TelegramWebApp | null
  /** Причина, по которой вход не состоялся; `null`, пока вход идёт или уже прошёл. */
  failure: TelegramAuthFailure | null
  /** Повторить вход после сбоя. */
  retry: () => void
}

/**
 * Lifecycle инициализации Telegram WebApp + sign‑in:
 *  • fast‑path — есть валидный токен и userData → ready без sign_in;
 *  • init     — sign_in через initData (или мок в dev), затем `configureTelegram`;
 *  • вход не состоялся — `failure` с причиной; `retry()` запускает init заново;
 *  • сессия истекла (AUTH_UNAUTHORIZED) — init повторяется, если сессия не была
 *    получена из initData этого запуска (иначе повторный обмен даст тот же результат).
 *
 * Возвращает только наблюдаемое состояние; lifecycle эффекты внутри.
 */
export const useTelegramAuth = (): UseTelegramAuthResult => {
  const dispatch = useAppDispatch()
  const userDataFromStore = useAppSelector(selectUserData)
  const { authTelegram } = useAuthActions()

  const [status, setStatus] = useState<AuthStatus>('pending')
  const [telegram, setTelegram] = useState<TelegramWebApp | null>(null)
  const isReady = status === 'ready'
  const failure = status === 'pending' || status === 'ready' ? null : status

  // Держим актуальную ссылку на authTelegram, чтобы effect ниже не перезапускался.
  const authTelegramRef = useRef(authTelegram)
  authTelegramRef.current = authTelegram

  // Сессия получена sign_in'ом по initData текущего запуска. Если и она истекла,
  // тот же initData её не восстановит (тот же пользователь или протухший auth_date) —
  // повторный обмен только зациклил бы sign_in.
  const isSignedInWithInitDataRef = useRef(false)

  const loadUserById = useCallback(
    async (userId: number): Promise<UserData> => {
      const sub = dispatch(usersApi.endpoints.getUser.initiate(userId))
      try {
        const result = await sub.unwrap()
        return result.data
      } finally {
        try {
          sub.unsubscribe()
        } catch {
          /* ignore */
        }
      }
    },
    [dispatch]
  )

  const performLogin = useCallback(async (): Promise<TelegramWebApp | null> => {
    const webApp = getTelegramWebApp()

    if (!import.meta.env.DEV && !webApp) throw new OutsideTelegramError()

    // 1) Если токен валиден — пробуем подтянуть пользователя.
    const token = authService.getToken()
    if (token && authService.isTokenValid()) {
      const userIdFromToken = authService.getUserIdFromToken(token)
      const userId = userIdFromToken ?? userDataFromStore?.id
      if (userId) {
        try {
          const data = await loadUserById(userId)
          updateUserDataInStore(dispatch, data)
          await applyLanguage(data)
          return webApp
        } catch {
          /* fallback на sign_in ниже */
        }
      }
    }

    // 2) sign_in через initData.
    const initData = await getInitData()
    if (!initData) throw new OutsideTelegramError()

    dispatch(setInitData(initData))
    await authTelegramRef.current({ initData })
    isSignedInWithInitDataRef.current = true
    return webApp
  }, [dispatch, loadUserById, userDataFromStore?.id])

  const loginOnce = useCallback(async (): Promise<TelegramWebApp | null> => {
    if (!loginPromise) {
      loginPromise = performLogin().finally(() => {
        loginPromise = null
      })
    }
    return loginPromise
  }, [performLogin])

  /** Fast‑path: токен валиден + userData есть → готовы без sign_in. */
  useEffect(() => {
    if (isReady) return
    if (!authService.isTokenValid() || !userDataFromStore?.id) return

    void (async () => {
      await applyLanguage(userDataFromStore as UserData)
      const webApp = getTelegramWebApp()
      configureTelegram(webApp)
      setTelegram(webApp ?? null)
      setStatus('ready')
      dispatch(setReady(true))
    })()
  }, [dispatch, isReady, userDataFromStore])

  /** Сессия истекла (refresh не прошёл) → повторяем init: sign_in по initData. */
  useEffect(
    () =>
      onAppEvent(APP_EVENTS.AUTH_UNAUTHORIZED, () => {
        if (isSignedInWithInitDataRef.current) return
        setStatus('pending')
        dispatch(setReady(false))
      }),
    [dispatch]
  )

  /** Init/login: при старте, после истечения сессии и по `retry()` после сбоя. */
  useEffect(() => {
    if (status !== 'pending') return
    let mounted = true

    const init = async () => {
      try {
        const webApp = await loginOnce()
        if (!mounted) return

        configureTelegram(webApp)
        setTelegram(webApp ?? null)
        setStatus('ready')
        dispatch(setReady(true))
      } catch (error: unknown) {
        if (!mounted) return
        setStatus(error instanceof OutsideTelegramError ? 'outside_telegram' : 'sign_in_failed')
      }
    }

    init()

    return () => {
      mounted = false
    }
  }, [dispatch, status, loginOnce])

  const retry = useCallback(() => setStatus('pending'), [])

  return { isReady, telegram, failure, retry }
}
