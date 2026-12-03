import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { authService } from '@/services/auth'
import { useAppSelector } from '@/store/hooks'
import { selectTelegramIsReady } from '@/store/slices/telegramSlice'
import { AuthContext, type AuthContextValue } from './auth'
import { APP_EVENTS, onAppEvent } from '@/shared/utils/appEvents'

interface AuthProviderProps {
  children: ReactNode
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const telegramReady = useAppSelector(selectTelegramIsReady)

  const [isAuthenticated, setIsAuthenticated] = useState(() => authService.isAuthenticated())
  const [isError, setIsError] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const checkAuth = () => {
    const next = authService.isAuthenticated()
    setIsAuthenticated(prev => (prev === next ? prev : next))
  }

  useEffect(() => {
    const onUnauthorized = () => {
      setIsAuthenticated(false)
      setIsError(true)
      setError(new Error('Unauthorized'))
    }

    const onAuthorized = () => {
      checkAuth()
      setIsError(false)
      setError(null)
    }

    const onFocus = () => checkAuth()

    const offUnauthorized = onAppEvent(APP_EVENTS.AUTH_UNAUTHORIZED, () => onUnauthorized())
    const offAuthorized = onAppEvent(APP_EVENTS.AUTH_AUTHORIZED, () => onAuthorized())
    window.addEventListener('focus', onFocus)

    return () => {
      offUnauthorized()
      offAuthorized()
      window.removeEventListener('focus', onFocus)
    }
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      isLoading: !telegramReady,
      isError,
      error,
      isAuthenticated,
    }),
    [telegramReady, isError, error, isAuthenticated]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
