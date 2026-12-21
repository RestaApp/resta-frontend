import { useCallback, useState } from 'react'
import { triggerHapticFeedback } from '@/shared/utils/haptics'
import { formatPhoneInput, validatePhone } from '@/shared/utils/phone'
import { getErrorMessage } from '@/shared/utils/getErrorMessage'
import {
  calculateExperienceYears,
  hasInvalidWorkHistory,
  sortWorkHistoryByStartDate,
} from '@/shared/utils/workHistory'
import { buildUpdateUserRequest, type ProfileFormData } from '../utils/buildUpdateUserRequest'
import {
  findInvalidContactFields,
  type ProfileContactField,
} from '../utils/findInvalidContactFields'
import type { ApiRole } from '@/shared/types/roles.types'

export type EditProfileField =
  | 'name'
  | 'lastName'
  | 'phone'
  | 'city'
  | 'position'
  | 'specializations'
  | ProfileContactField

export type EditProfileErrors = Partial<Record<EditProfileField, string>>
export type EditProfileStep = 0 | 1 | 2

interface UseEditProfileFormControllerParams {
  apiRole: ApiRole | null
  userId: number | undefined
  baseFormData: ProfileFormData
  initialStep: EditProfileStep | null
  onSuccess?: () => void
  updateUser: (
    id: number,
    data: ReturnType<typeof buildUpdateUserRequest>
  ) => Promise<{ success: boolean; errors?: string[] }>
  showToast: (message: string, variant?: 'success' | 'error' | 'warning' | 'info') => void
  t: (key: string, options?: { defaultValue?: string }) => string
}

const CONTACT_ERROR_KEYS: Record<ProfileContactField, string> = {
  email: 'validation.invalidEmail',
  website: 'validation.invalidLink',
  priceListUrl: 'validation.invalidLink',
}

/**
 * Сообщение, с которым сохранение останавливается: «заполните обязательные поля» не подходит,
 * когда неверно заполнены только необязательные почта и ссылки.
 */
const saveBlockedMessageKey = (fields: string[]) =>
  fields.every(field => Object.hasOwn(CONTACT_ERROR_KEYS, field))
    ? 'validation.checkContacts'
    : 'validation.fillRequired'

/** Данные формы после изменения поля — вместе с тем, что это изменение тянет за собой. */
const applyFieldChange = <K extends keyof ProfileFormData>(
  base: ProfileFormData,
  field: K,
  value: ProfileFormData[K]
): ProfileFormData => {
  const next: ProfileFormData = { ...base, [field]: value }
  if (field === 'phone' && typeof value === 'string') {
    next.phone = formatPhoneInput(value)
  }
  if (field === 'position' && value !== base.position) {
    next.specializations = []
  }
  if (field === 'workHistory' && Array.isArray(value)) {
    next.workHistory = sortWorkHistoryByStartDate(value)
    const calculatedExperience = calculateExperienceYears(next.workHistory)
    if (calculatedExperience !== null) next.experienceYears = calculatedExperience
  }
  return next
}

const getTotalSteps = (apiRole: ApiRole | null) => {
  if (apiRole === 'employee' || apiRole === 'restaurant' || apiRole === 'supplier') return 3
  return 1
}

export const useEditProfileFormController = ({
  apiRole,
  userId,
  baseFormData,
  initialStep,
  onSuccess,
  updateUser,
  showToast,
  t,
}: UseEditProfileFormControllerParams) => {
  const [step, setStep] = useState<EditProfileStep>(initialStep ?? 0)
  const [draftFormData, setDraftFormData] = useState<ProfileFormData | null>(null)
  const [showCityWarning, setShowCityWarning] = useState(false)
  const [hasAttemptedSave, setHasAttemptedSave] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<EditProfileErrors>({})

  const formData = draftFormData ?? baseFormData
  const totalSteps = getTotalSteps(apiRole)

  const mapApiErrorsToFieldErrors = useCallback(
    (errors: string[] | undefined): EditProfileErrors => {
      if (!errors?.length) return {}

      const joined = errors.join(' ').toLowerCase()
      const nextErrors: EditProfileErrors = {}

      if (joined.includes('phone has already been taken')) {
        nextErrors.phone = t('phone.alreadyTaken')
      }

      return nextErrors
    },
    [t]
  )

  const buildValidationErrors = useCallback(
    (data: ProfileFormData, allowEmptyCity: boolean): EditProfileErrors => {
      const nextErrors: EditProfileErrors = {}

      if (!data.name.trim()) {
        nextErrors.name = t('validation.requiredField')
      }

      // Телефон не обязателен для сохранения профиля (бэкенд допускает пустой):
      // он нужен только для отклика/публикации — там его запрашивает баннер
      // готовности профиля / ошибка profile_incomplete. Проверяем лишь формат.
      const phoneRaw = data.phone.trim()
      if (phoneRaw) {
        const phoneValidation = validatePhone(phoneRaw)
        if (!phoneValidation.valid) {
          nextErrors.phone = phoneValidation.message ?? t('phone.invalidFormat')
        }
      }

      if (!allowEmptyCity && !data.city.trim()) {
        nextErrors.city = t('validation.requiredField')
      }

      if (apiRole === 'employee') {
        if (!data.position.trim()) {
          nextErrors.position = t('validation.requiredField')
        }
        if (data.specializations.length === 0) {
          nextErrors.specializations = t('validation.specializationRequired')
        }
      }

      return nextErrors
    },
    [apiRole, t]
  )

  // Ошибки, с которыми профиль не сохранить: обязательные поля и формат почты и ссылок.
  // Почта и ссылки стоят на последнем шаге, поэтому переходу между шагами не мешают.
  const buildSaveErrors = useCallback(
    (data: ProfileFormData, allowEmptyCity: boolean): EditProfileErrors => {
      const nextErrors = buildValidationErrors(data, allowEmptyCity)

      findInvalidContactFields(data, baseFormData).forEach(field => {
        nextErrors[field] = t(CONTACT_ERROR_KEYS[field])
      })

      return nextErrors
    },
    [baseFormData, buildValidationErrors, t]
  )

  const buildStepValidationErrors = useCallback(
    (targetStep: EditProfileStep, data: ProfileFormData): EditProfileErrors => {
      if (targetStep === 0) {
        return buildValidationErrors(data, false)
      }

      if (apiRole === 'employee' && targetStep === 1) {
        const nextErrors: EditProfileErrors = {}
        if (!data.position.trim()) {
          nextErrors.position = t('validation.requiredField')
        }
        if (data.specializations.length === 0) {
          nextErrors.specializations = t('validation.specializationRequired')
        }
        return nextErrors
      }

      return {}
    },
    [apiRole, buildValidationErrors, t]
  )

  const performSave = useCallback(async () => {
    if (!userId) {
      showToast(t('errors.userNotFound'), 'error')
      return
    }

    const nextErrors = buildSaveErrors(formData, true)
    setFieldErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      showToast(t(saveBlockedMessageKey(Object.keys(nextErrors))), 'warning')
      return
    }

    if (apiRole === 'employee' && hasInvalidWorkHistory(formData.workHistory)) {
      triggerHapticFeedback('warning')
      showToast(t('profile.workHistory.invalidEntry'), 'warning')
      return
    }

    try {
      const updateData = buildUpdateUserRequest(formData, apiRole, baseFormData)
      if (Object.keys(updateData.user).length === 0) {
        onSuccess?.()
        return
      }

      const result = await updateUser(userId, updateData)
      if (result.success) {
        showToast(t('errors.profileUpdateSuccess'), 'success')
        onSuccess?.()
        return
      }

      const apiFieldErrors = mapApiErrorsToFieldErrors(result.errors)
      if (Object.keys(apiFieldErrors).length > 0) {
        setFieldErrors(prev => ({ ...prev, ...apiFieldErrors }))
        showToast(
          apiFieldErrors.phone || result.errors?.join(', ') || t('errors.profileUpdateError'),
          'error'
        )
        return
      }

      showToast(result.errors?.join(', ') || t('errors.profileUpdateError'), 'error')
    } catch (error) {
      showToast(getErrorMessage(error) ?? t('errors.profileUpdateError'), 'error')
    }
  }, [
    apiRole,
    baseFormData,
    buildSaveErrors,
    formData,
    mapApiErrorsToFieldErrors,
    onSuccess,
    showToast,
    t,
    updateUser,
    userId,
  ])

  const handleSave = useCallback(async () => {
    setHasAttemptedSave(true)
    const nextErrors = buildSaveErrors(formData, false)
    setFieldErrors(nextErrors)

    const fieldsExceptCity = Object.keys(nextErrors).filter(key => key !== 'city')
    if (fieldsExceptCity.length > 0) {
      showToast(t(saveBlockedMessageKey(fieldsExceptCity)), 'warning')
      return
    }

    if (nextErrors.city) {
      triggerHapticFeedback('warning')
      setShowCityWarning(true)
      return
    }

    await performSave()
  }, [buildSaveErrors, formData, performSave, showToast, t])

  const handleNext = useCallback(() => {
    const nextErrors = buildStepValidationErrors(step, formData)
    setFieldErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      triggerHapticFeedback('warning')
      showToast(t('validation.fillRequired'), 'warning')
      return
    }

    if (apiRole === 'employee' && step === 1 && hasInvalidWorkHistory(formData.workHistory)) {
      triggerHapticFeedback('warning')
      showToast(t('profile.workHistory.invalidEntry'), 'warning')
      return
    }

    setStep(prev => Math.min(prev + 1, totalSteps - 1) as EditProfileStep)
  }, [apiRole, buildStepValidationErrors, formData, showToast, step, t, totalSteps])

  const handleBack = useCallback(() => {
    setFieldErrors({})
    setStep(prev => Math.max(prev - 1, 0) as EditProfileStep)
  }, [])

  const updateField = useCallback(
    <K extends keyof ProfileFormData>(field: K, value: ProfileFormData[K]) => {
      setDraftFormData(prev => applyFieldChange(prev ?? baseFormData, field, value))

      // После попытки сохранить ошибки пересчитываются на каждое изменение. Считаем их от
      // данных формы, а не из функции обновления состояния: React вызывает её позже.
      if (hasAttemptedSave) {
        setFieldErrors(buildSaveErrors(applyFieldChange(formData, field, value), false))
      }
    },
    [baseFormData, buildSaveErrors, formData, hasAttemptedSave]
  )

  const handleSaveWithoutCity = useCallback(async () => {
    setHasAttemptedSave(true)
    setShowCityWarning(false)
    await performSave()
  }, [performSave])

  const resetForm = useCallback(() => {
    setDraftFormData(null)
    setShowCityWarning(false)
    setHasAttemptedSave(false)
    setFieldErrors({})
    setStep(0)
  }, [])

  const openForm = useCallback(() => {
    setStep(initialStep ?? 0)
  }, [initialStep])

  return {
    formData,
    step,
    totalSteps,
    showCityWarning,
    setShowCityWarning,
    fieldErrors,
    handleNext,
    handleBack,
    handleSave,
    updateField,
    handleSaveWithoutCity,
    resetForm,
    openForm,
  }
}
