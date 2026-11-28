import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'

const { dispatch, authTelegram, getUser } = vi.hoisted(() => ({
  dispatch: vi.fn((action: unknown) => action),
  authTelegram: vi.fn(),
  getUser: vi.fn(),
}))

vi.mock('@/store/hooks', () => ({
  useAppDispatch: () => dispatch,
  useAppSelector: () => null,
}))
vi.mock('@/shared/lib/hooks/useAuth', () => ({
  useAuthActions: () => ({ authTelegram }),
}))
vi.mock('@/services/api/usersApi', () => ({
  usersApi: { endpoints: { getUser: { initiate: getUser } } },
}))
vi.mock('@/services/auth', () => ({
  authService: { getToken: vi.fn(), isTokenValid: vi.fn(), getUserIdFromToken: vi.fn() },
}))
vi.mock('@/shared/utils/telegram', () => ({
  getTelegramWebApp: () => ({ initData: 'init-data' }),
  getTelegramLanguageCode: () => 'ru',
  isTelegramWebApp: () => true,
}))
vi.mock('@/shared/i18n/config', () => ({
  setAppLanguage: vi.fn(),
  telegramCodeToLocale: () => 'ru',
}))
vi.mock('./utils', () => ({ configureTelegram: vi.fn() }))

import { authService } from '@/services/auth'
import { APP_EVENTS, emitAppEvent } from '@/shared/utils/appEvents'
import { setReady } from '@/store/slices/telegramSlice'
import { useTelegramAuth } from './useTelegramAuth'

const auth = vi.mocked(authService)

/** Подписка RTK Query на getUser: успешный ответ с пользователем. */
const userSubscription = () => ({
  unwrap: async () => ({ data: { id: 7, role: 'employee' } }),
  unsubscribe: vi.fn(),
})

/** Состояние после authSessionExpired: токен уже удалён authService.logout(). */
const expireSession = () => {
  auth.getToken.mockReturnValue(null)
  auth.isTokenValid.mockReturnValue(false)
  act(() => emitAppEvent(APP_EVENTS.AUTH_UNAUTHORIZED))
}

beforeEach(() => {
  vi.clearAllMocks()
  authTelegram.mockResolvedValue(undefined)
  getUser.mockImplementation(userSubscription)
})

afterEach(() => cleanup())

describe('useTelegramAuth — истечение сессии', () => {
  it('сессия из сохранённого токена → повторный sign_in по initData', async () => {
    auth.getToken.mockReturnValue('stored-token')
    auth.isTokenValid.mockReturnValue(true)
    auth.getUserIdFromToken.mockReturnValue(7)

    const { result } = renderHook(() => useTelegramAuth())
    await waitFor(() => expect(result.current.isReady).toBe(true))
    expect(authTelegram).not.toHaveBeenCalled()

    expireSession()

    await waitFor(() => expect(authTelegram).toHaveBeenCalledWith({ initData: 'init-data' }))
    await waitFor(() => expect(result.current.isReady).toBe(true))
    expect(dispatch).toHaveBeenCalledWith(setReady(false))
  })

  it('сессия из initData этого запуска → повторного sign_in нет (без цикла)', async () => {
    auth.getToken.mockReturnValue(null)
    auth.isTokenValid.mockReturnValue(false)

    const { result } = renderHook(() => useTelegramAuth())
    await waitFor(() => expect(result.current.isReady).toBe(true))
    expect(authTelegram).toHaveBeenCalledTimes(1)

    expireSession()

    expect(result.current.isReady).toBe(true)
    expect(dispatch).not.toHaveBeenCalledWith(setReady(false))
    expect(authTelegram).toHaveBeenCalledTimes(1)
  })
})
