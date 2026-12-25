import { useCallback, useState } from 'react'
import type { AddShiftSaveResult } from '../model/useAddShiftFormSubmission'
import {
  findFirstInvalidStep,
  isFormValid,
  type AddShiftDrawerFormState,
  type StepIndex,
} from './validation'

interface UseAddShiftDrawerSubmitOptions {
  drawerFormState: AddShiftDrawerFormState
  /** Публикация спишет месячный лимит — перед отправкой нужно подтверждение. */
  spendsLimit: boolean
  /** Сохранить форму; при отказе итог несёт ошибки полей, которые назвал сервер. */
  onSave: () => Promise<AddShiftSaveResult>
  /** Сброс step state после неудачного submit / открытие success state. */
  setStep: (step: StepIndex) => void
  setAttemptedSteps: (next: [boolean, boolean, boolean]) => void
  setDidAttemptSubmit: (next: boolean) => void
  /** Smooth scroll к первой невалидной строке внутри указанного шага. */
  scrollToFirstInvalidInStep: (step: StepIndex) => void
}

/**
 * Submit flow.
 * SRP: оркестрирует submit‑событие и его последствия (подтверждение списания лимита /
 * success state / errors / scroll).
 */
export const useAddShiftDrawerSubmit = ({
  drawerFormState,
  spendsLimit,
  onSave,
  setStep,
  setAttemptedSteps,
  setDidAttemptSubmit,
  scrollToFirstInvalidInStep,
}: UseAddShiftDrawerSubmitOptions) => {
  const [isSuccessOpen, setIsSuccessOpen] = useState(false)
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false)

  const handleSubmit = useCallback(async () => {
    setDidAttemptSubmit(true)
    const result = await onSave()
    if (result.saved) {
      setIsSuccessOpen(true)
      return
    }
    // Ошибки сервера берём из итога сохранения: `drawerFormState` здесь — форма,
    // какой она была до запроса, и ошибок сервера в ней ещё нет.
    const invalidStep = findFirstInvalidStep({
      ...drawerFormState,
      fieldErrors: result.fieldErrors,
    })
    setStep(invalidStep)
    setAttemptedSteps([true, true, true])
    // setTimeout 0 — даём рендеру обновить ошибки полей до scroll.
    setTimeout(() => scrollToFirstInvalidInStep(invalidStep), 0)
  }, [
    drawerFormState,
    onSave,
    scrollToFirstInvalidInStep,
    setAttemptedSteps,
    setDidAttemptSubmit,
    setStep,
  ])

  // Нажатие «Сохранить». Перед списанием лимита спрашиваем; незаполненную форму
  // отправляем сразу — она покажет ошибки полей и ничего не спишет.
  const requestSubmit = useCallback(() => {
    if (spendsLimit && isFormValid(drawerFormState)) setPublishConfirmOpen(true)
    else void handleSubmit()
  }, [drawerFormState, handleSubmit, spendsLimit])

  const confirmPublish = useCallback(() => {
    setPublishConfirmOpen(false)
    void handleSubmit()
  }, [handleSubmit])

  return {
    isSuccessOpen,
    setIsSuccessOpen,
    requestSubmit,
    publishConfirmOpen,
    setPublishConfirmOpen,
    confirmPublish,
  }
}
