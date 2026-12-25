import { describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useAddShiftDrawerSubmit } from './useAddShiftDrawerSubmit'
import type { AddShiftSaveResult } from '../model/useAddShiftFormSubmission'
import type { AddShiftDrawerFormState } from './validation'

const validForm: AddShiftDrawerFormState = {
  title: 'Бариста',
  date: '2026-07-01',
  startTime: '10:00',
  endTime: '18:00',
  location: ['ул. Ленина, 1'],
  city: 'Минск',
  description: 'Описание смены',
  requirements: 'Требования',
  shiftType: 'replacement',
  position: 'barista',
  specializations: ['coffee'],
  submitError: null,
  fieldErrors: {},
  dateError: null,
  timeRangeError: null,
  payError: null,
  positionError: null,
}

const renderSubmit = (options: { spendsLimit: boolean; form?: AddShiftDrawerFormState }) => {
  const onSave = vi.fn(async (): Promise<AddShiftSaveResult> => ({ saved: true }))
  const view = renderHook(() =>
    useAddShiftDrawerSubmit({
      drawerFormState: options.form ?? validForm,
      spendsLimit: options.spendsLimit,
      onSave,
      setStep: vi.fn(),
      setAttemptedSteps: vi.fn(),
      setDidAttemptSubmit: vi.fn(),
      scrollToFirstInvalidInStep: vi.fn(),
    })
  )
  return { ...view, onSave }
}

describe('useAddShiftDrawerSubmit — подтверждение списания лимита', () => {
  it('публикация, которая спишет лимит, сначала спрашивает и не сохраняет', async () => {
    const { result, onSave } = renderSubmit({ spendsLimit: true })

    await act(async () => result.current.requestSubmit())

    expect(result.current.publishConfirmOpen).toBe(true)
    expect(onSave).not.toHaveBeenCalled()
  })

  it('после подтверждения сохраняет и закрывает вопрос', async () => {
    const { result, onSave } = renderSubmit({ spendsLimit: true })
    await act(async () => result.current.requestSubmit())

    await act(async () => result.current.confirmPublish())

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(result.current.publishConfirmOpen).toBe(false)
    expect(result.current.isSuccessOpen).toBe(true)
  })

  it('без списания лимита сохраняет сразу', async () => {
    const { result, onSave } = renderSubmit({ spendsLimit: false })

    await act(async () => result.current.requestSubmit())

    expect(result.current.publishConfirmOpen).toBe(false)
    expect(onSave).toHaveBeenCalledTimes(1)
  })

  it('незаполненную форму не спрашивает: отправка покажет ошибки полей', async () => {
    const { result, onSave } = renderSubmit({
      spendsLimit: true,
      form: { ...validForm, title: '' },
    })

    await act(async () => result.current.requestSubmit())

    expect(result.current.publishConfirmOpen).toBe(false)
    expect(onSave).toHaveBeenCalledTimes(1)
  })
})
