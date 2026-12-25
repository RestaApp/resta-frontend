import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import '@/shared/i18n/config'
import type { VacancyApiItem } from '@/services/api/shiftsApi'
import { useAddShiftFormState } from './useAddShiftFormState'
import { useAddShiftFormSubmission, type AddShiftSaveResult } from './useAddShiftFormSubmission'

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

    let outcome: AddShiftSaveResult | null = null
    await act(async () => {
      outcome = await result.current.handleSave()
    })

    expect(outcome).toEqual({ saved: true })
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

    let outcome: AddShiftSaveResult | null = null
    await act(async () => {
      outcome = await result.current.handleSave()
    })

    expect(outcome).toEqual({ saved: false, fieldErrors: {} })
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

describe('useAddShiftFormSubmission · отказ сервера', () => {
  it('дубль вакансии возвращается ошибкой поля специализаций, без тоста', async () => {
    mocks.createShift.mockReturnValue(
      rejected({
        status: 422,
        data: {
          success: false,
          code: 'duplicate_vacancy',
          errors: ['A vacancy with this position and overlapping specializations already exists.'],
        },
      })
    )
    const { result } = renderSubmission()

    let outcome: AddShiftSaveResult | null = null
    await act(async () => {
      outcome = await result.current.handleSave()
    })

    expect(outcome).toEqual({
      saved: false,
      fieldErrors: {
        specializations:
          'Вакансия с такой позицией и пересекающимися специализациями уже существует.',
      },
    })
    expect(mocks.showToast).not.toHaveBeenCalled()
  })

  it('отказ не про поле формы показывает текст сервера тостом', async () => {
    mocks.createShift.mockReturnValue(
      rejected({
        status: 422,
        data: { success: false, errors: ['Title is too long (maximum is 100 characters)'] },
      })
    )
    const { result } = renderSubmission()

    let outcome: AddShiftSaveResult | null = null
    await act(async () => {
      outcome = await result.current.handleSave()
    })

    expect(outcome).toEqual({ saved: false, fieldErrors: {} })
    expect(mocks.showToast).toHaveBeenCalledWith(
      'Title is too long (maximum is 100 characters)',
      'error'
    )
  })

  it('при редактировании отказ по описанию возвращается ошибкой поля описания', async () => {
    mocks.updateShift.mockReturnValue(
      rejected({ status: 422, data: { success: false, errors: ["Description can't be blank"] } })
    )
    const { result } = renderSubmission('Минск', { id: 42, title: 'Бариста' } as VacancyApiItem)

    let outcome: AddShiftSaveResult | null = null
    await act(async () => {
      outcome = await result.current.handleSave()
    })

    expect(outcome).toEqual({ saved: false, fieldErrors: { description: 'Обязательное поле.' } })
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

    let first: Promise<AddShiftSaveResult> = Promise.resolve({ saved: true })
    await act(async () => {
      first = result.current.handleSave()
      await Promise.resolve()
    })
    expect(result.current.isSaving).toBe(true)

    let second: Promise<AddShiftSaveResult> = Promise.resolve({ saved: true })
    await act(async () => {
      second = result.current.handleSave()
      finishCityUpdate({ success: true })
      await first
    })
    await expect(second).resolves.toEqual({ saved: true })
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

    let first: Promise<AddShiftSaveResult> = Promise.resolve({ saved: true })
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

    let first: Promise<AddShiftSaveResult> = Promise.resolve({ saved: true })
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
