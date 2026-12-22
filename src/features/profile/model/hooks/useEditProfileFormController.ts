import { useCallback, useState } from 'react'
import { triggerHapticFeedback } from '@/shared/utils/haptics'
import { formatPhoneInput, validatePhone } from '@/shared/utils/phone'
import { logger } from '@/shared/utils/logger'
import { sanitizeLocations } from '@/shared/utils/location'
import { isBusinessApiRole } from '@/shared/utils/roles'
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
  | 'supplierTypes'
  | 'location'
  | ProfileContactField

export type EditProfileErrors = Partial<Record<EditProfileField, string>>
export type EditProfileStep = 0 | 1 | 2

interface UseEditProfileFormControllerParams {
  apiRole: ApiRole | null
  userId: number | undefined
  baseFormData: ProfileFormData
  /** Справочник городов. Пуст, пока не загружен: тогда город проверит сервер. */
  cities: string[]
  initialStep: EditProfileStep | null
  onSuccess?: () => void
  updateUser: (
    id: number,
    data: ReturnType<typeof buildUpdateUserRequest>
  ) => Promise<{ success: boolean; invalid_fields?: string[] }>
  showToast: (message: string, variant?: 'success' | 'error' | 'warning' | 'info') => void
  t: (key: string, options?: { defaultValue?: string }) => string
}

const CONTACT_ERROR_KEYS: Record<ProfileContactField, string> = {
  email: 'validation.invalidEmail',
  website: 'validation.invalidLink',
  priceListUrl: 'validation.invalidLink',
}

/**
 * Обязательные поля и признак того, что поле пусто. Ошибка пустого обязательного поля — «не
 * заполнено», любая другая ошибка — «заполнено неверно».
 */
const REQUIRED_FIELD_IS_EMPTY = {
  name: (data: ProfileFormData) => !data.name.trim(),
  city: (data: ProfileFormData) => !data.city.trim(),
  position: (data: ProfileFormData) => !data.position.trim(),
  specializations: (data: ProfileFormData) => data.specializations.length === 0,
  supplierTypes: (data: ProfileFormData) => data.supplierTypes.length === 0,
  location: (data: ProfileFormData) => sanitizeLocations(data.location).length === 0,
}

const isRequiredFieldEmpty = (field: string, data: ProfileFormData) =>
  Object.hasOwn(REQUIRED_FIELD_IS_EMPTY, field) &&
  REQUIRED_FIELD_IS_EMPTY[field as keyof typeof REQUIRED_FIELD_IS_EMPTY](data)

/**
 * Сообщение, с которым форма не пускает дальше. «Заполните обязательные поля» верно, только когда
 * обязательное поле пусто; иначе поля заполнены неверно — отдельно для почты и ссылок.
 */
const blockedMessageKey = (fields: string[], data: ProfileFormData) => {
  if (fields.some(field => isRequiredFieldEmpty(field, data))) return 'validation.fillRequired'

  return fields.every(field => Object.hasOwn(CONTACT_ERROR_KEYS, field))
    ? 'validation.checkContacts'
    : 'validation.checkFields'
}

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
  cities,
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

  // Шаг «Основное»: имя, телефон, город.
  const buildBasicErrors = useCallback(
    (data: ProfileFormData, allowEmptyCity: boolean): EditProfileErrors => {
      const nextErrors: EditProfileErrors = {}

      if (REQUIRED_FIELD_IS_EMPTY.name(data)) {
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

      if (REQUIRED_FIELD_IS_EMPTY.city(data)) {
        if (!allowEmptyCity) nextErrors.city = t('validation.requiredField')
      } else if (cities.length > 0 && !cities.includes(data.city.trim())) {
        nextErrors.city = t('selectCityFromList')
      }

      return nextErrors
    },
    [cities, t]
  )

  // Шаг «Профессия» сотрудника: должность и специализации.
  const buildProfessionalErrors = useCallback(
    (data: ProfileFormData): EditProfileErrors => {
      const nextErrors: EditProfileErrors = {}
      if (apiRole !== 'employee') return nextErrors

      if (REQUIRED_FIELD_IS_EMPTY.position(data)) {
        nextErrors.position = t('validation.requiredField')
      }
      if (REQUIRED_FIELD_IS_EMPTY.specializations(data)) {
        nextErrors.specializations = t('validation.specializationRequired')
      }

      return nextErrors
    },
    [apiRole, t]
  )

  // Всё, с чем профиль не сохранить: ошибки обоих шагов и полей последнего шага — почты и ссылок,
  // типов поставщика, адреса заведения и поставщика.
  const buildSaveErrors = useCallback(
    (data: ProfileFormData, allowEmptyCity: boolean): EditProfileErrors => {
      const nextErrors: EditProfileErrors = {
        ...buildBasicErrors(data, allowEmptyCity),
        ...buildProfessionalErrors(data),
      }

      findInvalidContactFields(data, baseFormData).forEach(field => {
        nextErrors[field] = t(CONTACT_ERROR_KEYS[field])
      })

      if (apiRole === 'supplier' && REQUIRED_FIELD_IS_EMPTY.supplierTypes(data)) {
        nextErrors.supplierTypes = t('validation.supplierTypeRequired')
      }

      if (isBusinessApiRole(apiRole) && REQUIRED_FIELD_IS_EMPTY.location(data)) {
        nextErrors.location = t('validation.requiredField')
      }

      return nextErrors
    },
    [apiRole, baseFormData, buildBasicErrors, buildProfessionalErrors, t]
  )

  // «Далее» проверяет только поля своего шага: ошибку на другом шаге пользователь не увидит.
  const buildStepValidationErrors = useCallback(
    (targetStep: EditProfileStep, data: ProfileFormData): EditProfileErrors => {
      if (targetStep === 0) return buildBasicErrors(data, false)
      if (targetStep === 1) return buildProfessionalErrors(data)
      return {}
    },
    [buildBasicErrors, buildProfessionalErrors]
  )

  const performSave = useCallback(async () => {
    if (!userId) {
      showToast(t('errors.userNotFound'), 'error')
      return
    }

    const nextErrors = buildSaveErrors(formData, true)
    setFieldErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      showToast(t(blockedMessageKey(Object.keys(nextErrors), formData)), 'warning')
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

      // Текст сервера английский, на экран его не выводим. У телефона и города причина отказа на
      // сервере одна (формат; город не из справочника), поэтому по имени поля текст ясен.
      const invalidFields = result.invalid_fields ?? []
      const serverErrors: EditProfileErrors = {}
      if (invalidFields.includes('phone')) serverErrors.phone = t('phone.invalidFormat')
      if (invalidFields.includes('city')) serverErrors.city = t('selectCityFromList')

      setFieldErrors(prev => ({ ...prev, ...serverErrors }))
      showToast(Object.values(serverErrors).join('. ') || t('errors.profileUpdateError'), 'error')
    } catch (error) {
      // Отказы сервера приходят результатом, а не исключением: сюда попадает только сбой самого
      // приложения, и его текст пользователю ничего не скажет.
      logger.error('Ошибка сохранения профиля:', error)
      showToast(t('errors.profileUpdateError'), 'error')
    }
  }, [
    apiRole,
    baseFormData,
    buildSaveErrors,
    formData,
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

    // Пустой город сохранению не мешает — о нём только спрашиваем; город не из списка мешает.
    const isCityMissing = REQUIRED_FIELD_IS_EMPTY.city(formData)
    const blockingFields = Object.keys(nextErrors).filter(
      field => field !== 'city' || !isCityMissing
    )
    if (blockingFields.length > 0) {
      showToast(t(blockedMessageKey(blockingFields, formData)), 'warning')
      return
    }

    if (isCityMissing) {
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
      showToast(t(blockedMessageKey(Object.keys(nextErrors), formData)), 'warning')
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
        return
      }

      // До неё ошибки ставит «Далее»: исправленное поле свою ошибку теряет сразу, а не висит с ней
      // до следующего нажатия.
      setFieldErrors(prev =>
        Object.fromEntries(Object.entries(prev).filter(([name]) => name !== field))
      )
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
