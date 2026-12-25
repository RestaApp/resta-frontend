import type { AddShiftFieldErrors } from '../model/addShiftValidation'

export type StepIndex = 0 | 1 | 2

/** Переход к следующему/предыдущему шагу с клампом в [0, 2] — без приведения типов (`as`). */
export const nextStep = (s: StepIndex): StepIndex => (s === 0 ? 1 : 2)
export const prevStep = (s: StepIndex): StepIndex => (s === 2 ? 1 : 0)

export type DrawerFieldErrors = AddShiftFieldErrors

export interface AddShiftDrawerFormState {
  title: string
  date: string | null
  startTime: string
  endTime: string
  location: string[]
  city: string
  description: string
  requirements: string
  shiftType: 'vacancy' | 'replacement'
  position: string
  specializations: string[]
  submitError: string | null
  fieldErrors: DrawerFieldErrors
  payError: string | null
  timeRangeError: string | null
  dateError: string | null
  positionError: string | null
}

const normalizeRequiredText = (error: string | undefined, requiredFieldError: string) => {
  if (error === requiredFieldError) return ' '
  return error
}

export const hasLocation = (location: string[]): boolean =>
  location.some(line => line.trim().length > 0)

export const isStepValid = (form: AddShiftDrawerFormState, targetStep: StepIndex): boolean => {
  if (targetStep === 0) {
    if (!form.title.trim()) return false
    if (form.shiftType === 'replacement') {
      return (
        !!form.date &&
        !!form.startTime &&
        !!form.endTime &&
        !form.timeRangeError &&
        !form.dateError &&
        !form.payError
      )
    }
    return !form.payError
  }

  if (targetStep === 1) {
    if (!form.city.trim()) return false
    if (!hasLocation(form.location)) return false
    if (!form.position || !!form.positionError) return false
    return form.specializations.length > 0
  }

  if (targetStep === 2) {
    return !!form.description.trim() && !!form.requirements.trim()
  }

  return true
}

const STEPS: readonly StepIndex[] = [0, 1, 2]

/** Все шаги формы заполнены: отправка не упрётся в ошибки полей. */
export const isFormValid = (form: AddShiftDrawerFormState): boolean =>
  STEPS.every(step => isStepValid(form, step))

type EarlierStep = Exclude<StepIndex, 2>

/** Поля шагов до последнего, по которым сервер может вернуть свою ошибку. */
const SERVER_ERROR_FIELDS: Record<EarlierStep, readonly (keyof DrawerFieldErrors)[]> = {
  0: ['pay'],
  1: ['city', 'location', 'specializations'],
}

const needsFixing = (form: AddShiftDrawerFormState, step: EarlierStep): boolean =>
  !isStepValid(form, step) || SERVER_ERROR_FIELDS[step].some(field => !!form.fieldErrors[field])

/**
 * Шаг, который нужно показать после неудачного сохранения: первый, на котором есть что
 * исправить, — незаполненное поле или ошибка сервера. Если на шагах до последнего
 * исправлять нечего, остаёмся на последнем: сохраняют с него, и его ошибки видны на нём.
 */
export const findFirstInvalidStep = (form: AddShiftDrawerFormState): StepIndex => {
  if (needsFixing(form, 0)) return 0
  if (needsFixing(form, 1)) return 1
  return 2
}

export const buildDrawerErrorState = (params: {
  form: AddShiftDrawerFormState
  attemptedSteps: [boolean, boolean, boolean]
  didAttemptSubmit: boolean
  requiredFieldError: string
  t: (key: string, options?: Record<string, unknown>) => string
}) => {
  const { form, attemptedSteps, didAttemptSubmit, requiredFieldError, t } = params
  const requiredMarker = ' '
  const showErrors =
    didAttemptSubmit || !!form.submitError || Object.keys(form.fieldErrors ?? {}).length > 0
  const showStep0Errors = showErrors || attemptedSteps[0]
  const showStep1Errors = showErrors || attemptedSteps[1]
  const showStep2Errors = showErrors || attemptedSteps[2]

  const titleError = showStep0Errors && !form.title.trim() ? requiredMarker : undefined
  const dateFieldError =
    form.dateError ?? (showStep0Errors && !form.date ? requiredMarker : undefined)
  const startTimeError = showStep0Errors && !form.startTime ? requiredMarker : undefined
  const endTimeError =
    form.timeRangeError ?? (showStep0Errors && !form.endTime ? requiredMarker : undefined)
  const payFieldError = showStep0Errors && form.payError ? form.payError : undefined
  const cityFieldError =
    normalizeRequiredText(form.fieldErrors.city, requiredFieldError) ??
    (showStep1Errors && !form.city.trim() ? requiredMarker : undefined)
  const locationFieldError =
    normalizeRequiredText(form.fieldErrors.location, requiredFieldError) ??
    (showStep1Errors && !hasLocation(form.location) ? requiredMarker : undefined)
  const positionFieldError =
    form.positionError ?? (showStep1Errors && !form.position ? requiredMarker : undefined)

  const canValidateSpecializations = !!form.position && !form.positionError
  const specializationFieldError =
    normalizeRequiredText(form.fieldErrors.specializations, requiredFieldError) ??
    (canValidateSpecializations && showStep1Errors && form.specializations.length === 0
      ? requiredMarker
      : undefined)
  const descriptionFieldError =
    normalizeRequiredText(form.fieldErrors.description, requiredFieldError) ??
    (showStep2Errors && !form.description.trim() ? requiredMarker : undefined)
  const requirementsFieldError =
    normalizeRequiredText(form.fieldErrors.requirements, requiredFieldError) ??
    (showStep2Errors && !form.requirements.trim() ? requiredMarker : undefined)

  const hasMissingRequiredInStep =
    (showStep0Errors &&
      (!form.title.trim() ||
        (form.shiftType === 'replacement' && (!form.date || !form.startTime || !form.endTime)))) ||
    (showStep1Errors &&
      (!form.city.trim() ||
        !hasLocation(form.location) ||
        !form.position ||
        form.specializations.length === 0)) ||
    (showStep2Errors && (!form.description.trim() || !form.requirements.trim()))

  const bannerError =
    form.submitError ??
    (showErrors && hasMissingRequiredInStep ? t('validation.fillRequired') : null)

  return {
    showErrors,
    showStep0Errors,
    showStep1Errors,
    showStep2Errors,
    bannerError,
    errors: {
      titleError,
      dateFieldError,
      startTimeError,
      endTimeError,
      payFieldError,
      cityFieldError,
      locationFieldError,
      positionFieldError,
      specializationFieldError,
      descriptionFieldError,
      requirementsFieldError,
    },
  }
}
