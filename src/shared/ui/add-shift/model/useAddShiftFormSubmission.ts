import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import {
  useCreateShiftMutation,
  useUpdateShiftMutation,
  type CreateShiftResponse,
  type VacancyApiItem,
} from '@/services/api/shiftsApi'
import { useToast } from '@/shared/lib/hooks/useToast'
import { toMinutes, buildDateTime, addDaysToISODate } from '@/shared/utils/datetime'
import { triggerHapticFeedback } from '@/shared/utils/haptics'
import { parseMoneyInput } from '@/shared/shifts/formatting'
import { normalizeCatalogPosition } from '@/shared/utils/roles'
import { sanitizeLocations } from '@/shared/utils/location'
import { useUpdateUser } from '@/shared/lib/hooks/useUsers'
import { useAppSelector } from '@/store/hooks'
import {
  mapServerErrorsToFields,
  translateServerError,
  type AddShiftFieldErrors,
} from './addShiftValidation'
import { selectUserData } from '@/store/slices/userSlice'
import { useSingleFlight } from '@/shared/lib/hooks/useSingleFlight'
import { usePaidAction } from '@/shared/lib/monetization/usePaidAction'
import { extractServerErrors } from './addShiftServerErrors'
import type { AddShiftFormState } from './useAddShiftFormState'

/**
 * Итог сохранения. При отказе — ошибки полей, которые назвал сервер; их нет, если отказ
 * не про поля (форма не заполнена, отказ от покупки, сбой запроса).
 */
export type AddShiftSaveResult =
  | { saved: true }
  | { saved: false; fieldErrors: AddShiftFieldErrors }

const NOT_SAVED: AddShiftSaveResult = { saved: false, fieldErrors: {} }

interface UseAddShiftFormSubmissionOptions {
  state: AddShiftFormState
  initialValues: VacancyApiItem | null
  onSave?: (shift: CreateShiftResponse | null) => void
  /** Pre-flight чек: false → submit отменён (не валидно). */
  canSubmit: () => boolean
  /** Текущий city пользователя — если форменный отличается, заранее обновляем user.city. */
  userCity?: string | null
}

/**
 * Submission flow для AddShift:
 *  • build payload из state;
 *  • вызов create или update мутации (RTK Query);
 *  • маппинг серверных ошибок в field errors / general message;
 *  • toast + reset form при успехе.
 *
 * Public surface — `{ handleSave, isSaving }`. Любые derived валидации,
 * которые блокируют submit, передаются через `canSubmit()` колбэк.
 * `handleSave` возвращает `AddShiftSaveResult`: вызывающий узнаёт ошибки полей из итога,
 * не дожидаясь, пока они дойдут до него через состояние формы.
 *
 * `isSaving` держится весь сценарий: предварительное обновление города, сам запрос, окно
 * покупки и ожидание платежа. Повторное нажатие в это время получает результат идущего сохранения.
 */
export const useAddShiftFormSubmission = ({
  state,
  initialValues,
  onSave,
  canSubmit,
  userCity,
}: UseAddShiftFormSubmissionOptions) => {
  const { t } = useTranslation()
  const { showToast } = useToast()
  const [createShift] = useCreateShiftMutation()
  const [updateShiftMutation] = useUpdateShiftMutation()
  const { updateUser } = useUpdateUser()
  const runPaid = usePaidAction()
  const currentUser = useAppSelector(selectUserData)

  // Отказ сервера: ошибки полей — в форму, общее сообщение — баннером и тостом.
  // Без общего сообщения остаётся вибрация: причину назовёт само поле.
  const rejectWithServerErrors = useCallback(
    (errors: string[]): AddShiftSaveResult => {
      const { fieldErrors, generalMessage } = mapServerErrorsToFields(errors, t)
      state.setFieldErrors(fieldErrors)
      state.setSubmitError(generalMessage || null)
      if (generalMessage) showToast?.(generalMessage, 'error')
      else triggerHapticFeedback('warning')
      return { saved: false, fieldErrors }
    },
    [showToast, state, t]
  )

  const save = useCallback(async (): Promise<AddShiftSaveResult> => {
    state.setSubmitError(null)
    state.setFieldErrors({})
    if (!canSubmit()) {
      triggerHapticFeedback('warning')
      return NOT_SAVED
    }

    const requiresSchedule = state.shiftType === 'replacement'
    const startM = toMinutes(state.startTime)
    const endM = toMinutes(state.endTime)
    const isNightShift = startM !== null && endM !== null && endM <= startM
    const endDate = state.date
      ? isNightShift
        ? addDaysToISODate(state.date, 1)
        : state.date
      : null

    const payload = {
      shift: {
        title: state.title,
        description: state.description,
        ...(requiresSchedule
          ? {
              start_time: buildDateTime(state.date!, state.startTime),
              end_time: buildDateTime(endDate!, state.endTime),
            }
          : {}),
        payment: parseMoneyInput(state.pay) ?? undefined,
        location: sanitizeLocations(state.location),
        city: state.city.trim() || undefined,
        requirements: state.requirements,
        shift_type: state.shiftType,
        position: normalizeCatalogPosition(state.position),
        specializations: state.specializations.length > 0 ? state.specializations : undefined,
      },
    }

    // Если форменный city отличается от сохранённого user.city — обновляем пользователя
    // первым, чтобы бэкенд мог использовать его для фильтрации/валидации смены.
    const formCity = state.city.trim()
    const normalizedUserCity = (userCity ?? '').trim()
    if (formCity && formCity !== normalizedUserCity && currentUser?.id) {
      await updateUser(currentUser.id, { user: { city: formCity } })
    }

    try {
      let response: CreateShiftResponse | null = null

      if (initialValues?.id) {
        await updateShiftMutation({
          id: String(initialValues.id),
          body: payload.shift,
        }).unwrap()
        triggerHapticFeedback('success')
        response = null
      } else {
        try {
          // 402 Payment Required → покупка слота, затем повтор создания.
          const outcome = await runPaid(() => createShift(payload).unwrap())
          if (outcome.status === 'declined') return NOT_SAVED
          if (outcome.status === 'processing') {
            const message = t('monetization.purchase.processing')
            state.setSubmitError(message)
            showToast?.(message, 'error')
            return NOT_SAVED
          }
          response = outcome.value
          triggerHapticFeedback('success')
        } catch (error: unknown) {
          const { messages, single } = extractServerErrors(error)
          const serverMessages = messages ?? (single ? [single] : [])
          if (serverMessages.length > 0) return rejectWithServerErrors(serverMessages)
          const errorMessage = translateServerError(t('shift.createError'), t)
          state.setSubmitError(errorMessage)
          showToast?.(errorMessage, 'error')
          return NOT_SAVED
        }
      }

      onSave?.(response ?? null)
      state.resetForm()
      return { saved: true }
    } catch (error: unknown) {
      const { messages, single } = extractServerErrors(error)
      const serverMessages = messages ?? (single ? [single] : [])
      if (serverMessages.length > 0) return rejectWithServerErrors(serverMessages)
      const errorMessage = translateServerError(t('shift.updateError'), t)
      state.setSubmitError(errorMessage)
      showToast?.(errorMessage, 'error')
      return NOT_SAVED
    }
  }, [
    state,
    canSubmit,
    initialValues,
    updateShiftMutation,
    createShift,
    onSave,
    showToast,
    rejectWithServerErrors,
    t,
    userCity,
    currentUser,
    updateUser,
    runPaid,
  ])

  const { isRunning: isSaving, run: handleSave } = useSingleFlight(save)

  return { handleSave, isSaving }
}
