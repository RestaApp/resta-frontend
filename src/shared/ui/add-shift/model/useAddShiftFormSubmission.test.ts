import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import '@/shared/i18n/config'
import type { VacancyApiItem } from '@/services/api/shiftsApi'
import { useAddShiftFormState } from './useAddShiftFormState'
import { useAddShiftFormSubmission } from './useAddShiftFormSubmission'

// vi.mock хойстится выше импортов — спаи создаём через vi.hoisted.
const mocks = vi.hoisted(() => ({
  createShift: vi.fn(),
  updateShift: vi.fn(),
  updateUser: vi.fn(),
  requestPurchase: vi.fn(),
  showToast: vi.fn(),
}))

vi.mock('@/services/api/shiftsApi', () => ({
  useCreateShiftMutation: () => [mocks.createShift, { isLoading: false }],
  useUpdateShiftMutation: () => [mocks.updateShift, { isLoading: false }],
}))
vi.mock('@/shared/lib/hooks/useUsers', () => ({
  useUpdateUser: () => ({ updateUser: mocks.updateUser }),
}))
vi.mock('@/store/hooks', () => ({ useAppSelector: () => ({ id: 7 }) }))
vi.mock('@/store/slices/userSlice', () => ({ selectUserData: vi.fn() }))
vi.mock('@/shared/lib/monetization/purchaseFlowContext', () => ({
  usePurchaseFlow: () => ({ requestPurchase: mocks.requestPurchase }),
}))
// Без пауз между попытками: проверяем порядок действий, а не тайминги.
vi.mock('@/shared/lib/monetization/waitWithBackoff', () => ({
  waitWithBackoff: (attempt: (index: number) => Promise<unknown>) => attempt(0),
}))
vi.mock('@/shared/lib/hooks/useToast', () => ({ useToast: () => ({ showToast: mocks.showToast }) }))
vi.mock('@/shared/utils/haptics', () => ({ triggerHapticFeedback: vi.fn() }))

const PAYMENT_REQUIRED = { status: 402, data: { purchase_type: 'vacancy_slot', price: 150 } }
const CREATED = { data: { id: 42 } }

const resolved = (value: unknown) => ({ unwrap: () => Promise.resolve(value) })
const rejected = (error: unknown) => ({ unwrap: () => Promise.reject(error) })

// Вакансия заведения из Минска; `userCity` — город, сохранённый в профиле;
// `editedVacancy` — публикация, которую редактируют (без неё форма создаёт новую).
const renderSubmission = (userCity = 'Минск', editedVacancy: VacancyApiItem | null = null) => {
  const onSave = vi.fn()
  const view = renderHook(() => {
    const state = useAddShiftFormState({
      initialShiftType: 'vacancy',
      initialValues: editedVacancy,
      initialLocation: ['пр-т Независимости, 47'],
      initialCity: 'Минск',
    })
    return useAddShiftFormSubmission({
      state,
      initialValues: editedVacancy,
      onSave,
      canSubmit: () => true,
      userCity,
    })
  })
  return { ...view, onSave }
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.updateUser.mockResolvedValue({ success: true })
})

describe('useAddShiftFormSubmission · сохранение', () => {
  it('создаёт публикацию и отдаёт её вызывающему', async () => {
    mocks.createShift.mockReturnValue(resolved(CREATED))
    const { result, onSave } = renderSubmission()

    let saved = false
    await act(async () => {
      saved = await result.current.handleSave()
    })

    expect(saved).toBe(true)
    expect(onSave).toHaveBeenCalledWith(CREATED)
    expect(result.current.isSaving).toBe(false)
  })

  it('402 → покупка слота → публикация создаётся повтором', async () => {
    mocks.createShift
      .mockReturnValueOnce(rejected(PAYMENT_REQUIRED))
      .mockReturnValueOnce(resolved(CREATED))
    mocks.requestPurchase.mockResolvedValue(true)
    const { result, onSave } = renderSubmission()

    await act(async () => {
      await result.current.handleSave()
    })

    expect(mocks.requestPurchase).toHaveBeenCalledWith(
      expect.objectContaining({ purchaseType: 'vacancy_slot' })
    )
    expect(onSave).toHaveBeenCalledWith(CREATED)
  })

  it('отказ от покупки — публикация не создана, сообщений нет', async () => {
    mocks.createShift.mockReturnValue(rejected(PAYMENT_REQUIRED))
    mocks.requestPurchase.mockResolvedValue(false)
    const { result, onSave } = renderSubmission()

    let saved = true
    await act(async () => {
      saved = await result.current.handleSave()
    })

    expect(saved).toBe(false)
    expect(onSave).not.toHaveBeenCalled()
    expect(mocks.showToast).not.toHaveBeenCalled()
  })

  it('сбой создания после оплаты — сообщение о создании, а не о редактировании', async () => {
    mocks.createShift
      .mockReturnValueOnce(rejected(PAYMENT_REQUIRED))
      .mockReturnValueOnce(rejected({ status: 500 }))
    mocks.requestPurchase.mockResolvedValue(true)
    const { result, onSave } = renderSubmission()

    await act(async () => {
      await result.current.handleSave()
    })

    expect(mocks.showToast).toHaveBeenCalledWith(
      'Не удалось создать объявление. Попробуйте еще раз.',
      'error'
    )
    expect(onSave).not.toHaveBeenCalled()
  })
})

describe('useAddShiftFormSubmission · повторное нажатие «Сохранить»', () => {
  it('пока обновляется город профиля, форма занята и второе нажатие ничего не отправляет', async () => {
    let finishCityUpdate: (value: { success: boolean }) => void = () => {}
    mocks.updateUser.mockReturnValue(
      new Promise<{ success: boolean }>(resolve => (finishCityUpdate = resolve))
    )
    mocks.createShift.mockReturnValue(resolved(CREATED))
    const { result } = renderSubmission('Гродно')

    let first: Promise<boolean> = Promise.resolve(false)
    await act(async () => {
      first = result.current.handleSave()
      await Promise.resolve()
    })
    expect(result.current.isSaving).toBe(true)

    let second: Promise<boolean> = Promise.resolve(false)
    await act(async () => {
      second = result.current.handleSave()
      finishCityUpdate({ success: true })
      await first
    })
    await expect(second).resolves.toBe(true)
    expect(mocks.updateUser).toHaveBeenCalledTimes(1)
    expect(mocks.createShift).toHaveBeenCalledTimes(1)
    expect(result.current.isSaving).toBe(false)
  })

  it('при редактировании второе нажатие до ответа сервера второй запрос не шлёт', async () => {
    let finishUpdate: (value: unknown) => void = () => {}
    mocks.updateShift.mockReturnValue({
      unwrap: () => new Promise(resolve => (finishUpdate = resolve)),
    })
    const { result } = renderSubmission('Минск', { id: 42, title: 'Бариста' } as VacancyApiItem)

    let first: Promise<boolean> = Promise.resolve(false)
    await act(async () => {
      first = result.current.handleSave()
      await Promise.resolve()
    })
    expect(result.current.isSaving).toBe(true)

    await act(async () => {
      void result.current.handleSave()
      finishUpdate({ data: { id: 42 } })
      await first
    })

    expect(mocks.updateShift).toHaveBeenCalledTimes(1)
    expect(result.current.isSaving).toBe(false)
  })

  it('пока открыто окно покупки, форма занята и второе нажатие ничего не отправляет', async () => {
    let finishPurchase: (paid: boolean) => void = () => {}
    mocks.createShift
      .mockReturnValueOnce(rejected(PAYMENT_REQUIRED))
      .mockReturnValueOnce(resolved(CREATED))
    mocks.requestPurchase.mockReturnValue(
      new Promise<boolean>(resolve => (finishPurchase = resolve))
    )
    const { result } = renderSubmission()

    let first: Promise<boolean> = Promise.resolve(false)
    await act(async () => {
      first = result.current.handleSave()
      await Promise.resolve()
    })
    expect(result.current.isSaving).toBe(true)

    act(() => {
      void result.current.handleSave()
    })
    expect(mocks.createShift).toHaveBeenCalledTimes(1)
    expect(mocks.requestPurchase).toHaveBeenCalledTimes(1)

    await act(async () => {
      finishPurchase(true)
      await first
    })
    expect(mocks.createShift).toHaveBeenCalledTimes(2)
    expect(result.current.isSaving).toBe(false)
  })
})
