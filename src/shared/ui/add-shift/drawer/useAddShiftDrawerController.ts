import { useCallback, useMemo, useRef, useState } from 'react'
import type { ShiftType } from '@/shared/shifts/types'
import {
  buildDrawerErrorState,
  findFirstInvalidStep,
  hasLocation,
  isStepValid,
  nextStep,
  prevStep,
  type AddShiftDrawerFormState,
  type StepIndex,
} from './validation'
import { useAddShiftDrawerHandlers } from './useAddShiftDrawerHandlers'
import { useAddShiftDrawerSubmit } from './useAddShiftDrawerSubmit'
import type { AddShiftSaveResult } from '../model/useAddShiftFormSubmission'
import { triggerHapticFeedback } from '@/shared/utils/haptics'

type UseAddShiftDrawerControllerParams = {
  onOpenChange: (open: boolean) => void
  /** Режим редактирования существующей смены — гард несохранённых данных применяем только при создании. */
  isEditing?: boolean
  /** Новая публикация спишет месячный лимит (см. `useAddShiftDrawerSubmit`). */
  spendsLimit: boolean
  t: (key: string, options?: Record<string, unknown>) => string
  form: {
    title: string
    setTitle: (value: string) => void
    description: string
    setDescription: (value: string) => void
    date: string | null
    setDate: (value: string | null) => void
    startTime: string
    setStartTime: (value: string) => void
    endTime: string
    setEndTime: (value: string) => void
    pay: string
    setPay: (value: string) => void
    location: string[]
    setLocation: (value: string[]) => void
    city: string
    setCity: (value: string) => void
    requirements: string
    setRequirements: (value: string) => void
    shiftType: ShiftType
    setShiftType: (value: ShiftType) => void
    position: string
    setPosition: (value: string) => void
    specializations: string[]
    setSpecializations: (value: string[]) => void
    submitError: string | null
    clearSubmitError: () => void
    isSaving: boolean
    payError: string | null
    timeRangeError: string | null
    dateError: string | null
    positionError: string | null
    fieldErrors: Partial<
      Record<
        'location' | 'city' | 'requirements' | 'description' | 'specializations' | 'pay',
        string
      >
    >
    handleSave: () => Promise<AddShiftSaveResult>
    resetForm: () => void
  }
}

/**
 * Контроллер add‑shift drawer'а: оркестрирует step state, валидацию,
 * input handlers и submit flow. Public API сохранён 1:1 с предыдущей версией.
 *
 * Композиция:
 *  • `useAddShiftDrawerHandlers` — wrapped setters (clear errors before write);
 *  • `useAddShiftDrawerSubmit`   — submit + auto‑close success + scroll on fail;
 *  • shape возврата (`refs/state/derived/actions`) — без изменений.
 */
export const useAddShiftDrawerController = ({
  onOpenChange,
  isEditing = false,
  spendsLimit,
  t,
  form,
}: UseAddShiftDrawerControllerParams) => {
  const titleRef = useRef<HTMLDivElement | null>(null)
  const dateRef = useRef<HTMLDivElement | null>(null)
  const timeRef = useRef<HTMLDivElement | null>(null)
  const payRef = useRef<HTMLDivElement | null>(null)
  const locationRef = useRef<HTMLDivElement | null>(null)
  const positionRef = useRef<HTMLDivElement | null>(null)
  const specializationRef = useRef<HTMLDivElement | null>(null)
  const descriptionRef = useRef<HTMLDivElement | null>(null)
  const requirementsRef = useRef<HTMLDivElement | null>(null)

  const [step, setStep] = useState<StepIndex>(0)
  const [attemptedSteps, setAttemptedSteps] = useState<[boolean, boolean, boolean]>([
    false,
    false,
    false,
  ])
  const [didAttemptSubmit, setDidAttemptSubmit] = useState(false)
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false)

  // «Грязная» форма: при создании защищаем от случайного закрытия, если заполнены
  // ручные поля (авто-подставляемые city/location/position/specializations исключены).
  const isDirty =
    !isEditing &&
    Boolean(
      form.title.trim() ||
        form.description.trim() ||
        form.requirements.trim() ||
        form.pay.trim() ||
        form.date ||
        form.startTime ||
        form.endTime
    )

  const requiredFieldError = t('validation.requiredField')
  const drawerFormState = form as AddShiftDrawerFormState
  const derivedState = useMemo(
    () =>
      buildDrawerErrorState({
        form: drawerFormState,
        attemptedSteps,
        didAttemptSubmit,
        requiredFieldError,
        t,
      }),
    [attemptedSteps, didAttemptSubmit, drawerFormState, requiredFieldError, t]
  )

  const clearAllErrorsAfterChange = useCallback(() => {
    form.clearSubmitError()
    if (didAttemptSubmit) setDidAttemptSubmit(false)
    if (attemptedSteps[0] || attemptedSteps[1] || attemptedSteps[2]) {
      setAttemptedSteps([false, false, false])
    }
  }, [attemptedSteps, didAttemptSubmit, form])

  const handlers = useAddShiftDrawerHandlers({ form, clearAllErrorsAfterChange })

  const scrollToFirstInvalidInStep = useCallback(
    (targetStep: StepIndex) => {
      const scrollTo = (ref: React.RefObject<HTMLDivElement | null>) => {
        ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
      if (targetStep === 0) {
        if (!form.title.trim()) return scrollTo(titleRef)
        if (form.shiftType === 'replacement') {
          if (!form.date || form.dateError) return scrollTo(dateRef)
          if (!form.startTime || !form.endTime || form.timeRangeError) return scrollTo(timeRef)
        }
        if (form.payError) return scrollTo(payRef)
      }
      if (targetStep === 1) {
        if (!hasLocation(form.location)) return scrollTo(locationRef)
        if (!form.position || form.positionError) return scrollTo(positionRef)
        if (form.position && form.specializations.length === 0) return scrollTo(specializationRef)
      }
      if (targetStep === 2) {
        if (!form.description.trim()) return scrollTo(descriptionRef)
        if (!form.requirements.trim()) return scrollTo(requirementsRef)
      }
    },
    [form]
  )

  const findInvalidStep = useCallback(
    () => findFirstInvalidStep(drawerFormState),
    [drawerFormState]
  )
  const isCurrentStepValid = useCallback(
    (targetStep: StepIndex) => isStepValid(drawerFormState, targetStep),
    [drawerFormState]
  )

  const handleDrawerOpenChange = useCallback(
    (next: boolean) => {
      if (!next) {
        setStep(0)
        setAttemptedSteps([false, false, false])
        setDidAttemptSubmit(false)
        setIsSuccessOpen(false)
        form.resetForm()
      }
      onOpenChange(next)
    },
    // setIsSuccessOpen ниже — стабильная ссылка из useState внутри useAddShiftDrawerSubmit;
    // включён в deps для ESLint exhaustive-deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [form, onOpenChange]
  )

  const close = useCallback(() => handleDrawerOpenChange(false), [handleDrawerOpenChange])

  const {
    isSuccessOpen,
    setIsSuccessOpen,
    requestSubmit,
    publishConfirmOpen,
    setPublishConfirmOpen,
    confirmPublish,
  } = useAddShiftDrawerSubmit({
    drawerFormState,
    spendsLimit,
    onSave: form.handleSave,
    setStep,
    setAttemptedSteps,
    setDidAttemptSubmit,
    scrollToFirstInvalidInStep,
  })

  // Закрытие через гард: при грязной форме сначала подтверждение, иначе — обычное закрытие.
  const requestClose = useCallback(
    (next: boolean) => {
      if (!next && isDirty && !isSuccessOpen) {
        setConfirmDiscardOpen(true)
        return
      }
      handleDrawerOpenChange(next)
    },
    [handleDrawerOpenChange, isDirty, isSuccessOpen]
  )

  const confirmDiscard = useCallback(() => {
    setConfirmDiscardOpen(false)
    handleDrawerOpenChange(false)
  }, [handleDrawerOpenChange])

  const handleContinue = useCallback(() => {
    setAttemptedSteps(prev => {
      const next: [boolean, boolean, boolean] = [...prev] as [boolean, boolean, boolean]
      next[step] = true
      return next
    })

    if (isCurrentStepValid(step)) {
      setStep(nextStep)
      return
    }

    triggerHapticFeedback('warning')
    scrollToFirstInvalidInStep(step)
  }, [isCurrentStepValid, scrollToFirstInvalidInStep, step])

  const handleBackOrCancel = useCallback(() => {
    if (step === 0) {
      requestClose(false)
      return
    }
    clearAllErrorsAfterChange()
    setStep(prevStep)
  }, [clearAllErrorsAfterChange, requestClose, step])

  const handleCreateAnother = useCallback(() => {
    setIsSuccessOpen(false)
    setStep(0)
    setAttemptedSteps([false, false, false])
    setDidAttemptSubmit(false)
  }, [setIsSuccessOpen])

  return {
    refs: {
      titleRef,
      dateRef,
      timeRef,
      payRef,
      locationRef,
      positionRef,
      specializationRef,
      descriptionRef,
      requirementsRef,
    },
    state: {
      step,
      isSuccessOpen,
      attemptedSteps,
      didAttemptSubmit,
      confirmDiscardOpen,
      publishConfirmOpen,
    },
    derived: {
      showErrors: derivedState.showErrors,
      showStep0Errors: derivedState.showStep0Errors,
      showStep1Errors: derivedState.showStep1Errors,
      showStep2Errors: derivedState.showStep2Errors,
      bannerError: derivedState.bannerError,
      errors: derivedState.errors,
    },
    actions: {
      setStep,
      setIsSuccessOpen,
      setAttemptedSteps,
      setDidAttemptSubmit,
      clearAllErrorsAfterChange,
      handleDrawerOpenChange,
      requestClose,
      confirmDiscard,
      setConfirmDiscardOpen,
      close,
      handleContinue,
      handleBackOrCancel,
      requestSubmit,
      confirmPublish,
      setPublishConfirmOpen,
      handleCreateAnother,
      scrollToFirstInvalidInStep,
      findFirstInvalidStep: findInvalidStep,
      isStepValid: isCurrentStepValid,
      ...handlers,
    },
  } as const
}
