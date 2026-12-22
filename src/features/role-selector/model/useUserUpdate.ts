/**
 * Сохранение данных пользователя на шагах регистрации.
 * Инкапсулирует проверку авторизации, получение userId и защиту от двойной отправки.
 */

import { useCallback, useRef } from 'react'
import { useUpdateUser } from '@/shared/lib/hooks/useUsers'
import { getCurrentUserId } from '@/shared/utils/user'
import { logger } from '@/shared/utils/logger'
import type { UpdateUserRequest } from '@/services/api/usersApi'
import { useAuth } from '@/app/contexts/auth'

/** Почему сохранение не удалось. Что показать пользователю, решает шаг: тексты сервера — английские. */
export interface UserSaveFailure {
  /** Поля, которые сервер не принял. Пусто при сбое сети и при отказе, не привязанном к полю. */
  invalidFields: string[]
  /** Тексты сервера — для журнала, не для экрана. Пусто, если ответа не было. */
  serverMessages: string[]
}

interface UseUserUpdateResult {
  updateUserWithData: (
    updateData: UpdateUserRequest,
    onSuccess: () => void,
    onError?: (failure: UserSaveFailure) => void
  ) => Promise<boolean>
}

export const useUserUpdate = (): UseUserUpdateResult => {
  const { isAuthenticated } = useAuth()
  const { updateUser } = useUpdateUser()
  const isSubmittingRef = useRef(false)

  const updateUserWithData = useCallback(
    async (
      updateData: UpdateUserRequest,
      onSuccess: () => void,
      onError?: (failure: UserSaveFailure) => void
    ): Promise<boolean> => {
      // Защита от двойного вызова
      if (isSubmittingRef.current) {
        return false
      }

      if (!isAuthenticated) {
        onSuccess()
        return true
      }

      const userId = getCurrentUserId()
      if (!userId) {
        onSuccess()
        return true
      }

      isSubmittingRef.current = true

      try {
        const result = await updateUser(userId, updateData, { preserveSelectedRole: true })

        if (!result.success) {
          onError?.({
            invalidFields: result.invalid_fields ?? [],
            serverMessages: result.errors ?? [],
          })
          return false
        }

        onSuccess()
        return true
      } catch (error) {
        // Отказы сервера приходят результатом, а не исключением: сюда попадает только сбой самого
        // приложения, и его текст пользователю ничего не скажет.
        logger.error('Ошибка обновления данных пользователя:', error)
        onError?.({ invalidFields: [], serverMessages: [] })
        return false
      } finally {
        isSubmittingRef.current = false
      }
    },
    [isAuthenticated, updateUser]
  )

  return { updateUserWithData }
}
