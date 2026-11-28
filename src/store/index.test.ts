import { describe, expect, it, vi } from 'vitest'
import { store } from './index'
import { authSessionExpired } from '@/shared/api/authEvents'
import { APP_EVENTS, onAppEvent } from '@/shared/utils/appEvents'
import { selectUserData, setUserData } from '@/store/slices/userSlice'
import type { UserData } from '@/services/api/authApi'

describe('authSessionMiddleware', () => {
  it('authSessionExpired чистит пользователя и шлёт AUTH_UNAUTHORIZED', () => {
    const onUnauthorized = vi.fn()
    const off = onAppEvent(APP_EVENTS.AUTH_UNAUTHORIZED, onUnauthorized)
    store.dispatch(setUserData({ id: 7, role: 'employee' } as UserData))

    store.dispatch(authSessionExpired())

    expect(selectUserData(store.getState())).toBeNull()
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
    off()
  })
})
