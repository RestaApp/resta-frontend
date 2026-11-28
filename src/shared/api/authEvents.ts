import { createAction } from '@reduxjs/toolkit'

/**
 * Сигнал, что refresh токена не прошел и пользователь должен быть разлогинен.
 * Обрабатывается на уровне store middleware: чистит данные пользователя и кэш API,
 * затем шлёт APP_EVENTS.AUTH_UNAUTHORIZED для AuthContext и повторного sign_in.
 */
export const authSessionExpired = createAction('auth/sessionExpired')
