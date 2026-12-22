import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import '@/shared/i18n/config'
import { useTelegramConfirmStep } from './useTelegramConfirmStep'

// vi.mock хойстится выше импортов — спаи создаём через vi.hoisted.
const mocks = vi.hoisted(() => ({ updateUserWithData: vi.fn(), showToast: vi.fn() }))

vi.mock('./useUserUpdate', () => ({
  useUserUpdate: () => ({ updateUserWithData: mocks.updateUserWithData }),
}))
vi.mock('@/shared/lib/hooks/useToast', () => ({ useToast: () => ({ showToast: mocks.showToast }) }))
vi.mock('@/store/hooks', () => ({
  useAppSelector: () => ({ id: 7, full_name: 'Анна', phone: '+375291234567', city: 'Минск' }),
}))
vi.mock('@/services/api/usersApi', () => ({ useGetUserQuery: () => ({ refetch: vi.fn() }) }))
vi.mock('@/shared/lib/hooks/useGeolocation', () => ({
  useGeolocation: () => ({ getLocation: vi.fn() }),
  getCityByCoordinates: vi.fn(),
}))

const onContinue = vi.fn()

const renderStep = () =>
  renderHook(() => useTelegramConfirmStep({ onContinue, onBack: vi.fn(), selectedRole: 'chef' }))

beforeEach(() => {
  vi.clearAllMocks()
})

describe('useTelegramConfirmStep · шаг контактов не сохранился', () => {
  it('сбой сети — уведомление с просьбой повторить, поля без ошибок, шаг не пройден', async () => {
    mocks.updateUserWithData.mockImplementation(async (_request, _onSuccess, onError) => {
      onError({ invalidFields: [], serverMessages: [] })
      return false
    })
    const { result } = renderStep()

    await act(() => result.current.handleContinue())

    expect(mocks.showToast).toHaveBeenCalledWith(
      'Произошла ошибка при сохранении данных. Попробуйте еще раз.',
      'error'
    )
    expect(result.current.phoneError).toBeNull()
    expect(result.current.cityError).toBeNull()
    expect(onContinue).not.toHaveBeenCalled()
  })

  it('сервер не принял телефон и город — русский текст под каждым полем, уведомления нет', async () => {
    mocks.updateUserWithData.mockImplementation(async (_request, _onSuccess, onError) => {
      onError({
        invalidFields: ['phone', 'city'],
        serverMessages: ['Phone is invalid', 'City is not included in the list'],
      })
      return false
    })
    const { result } = renderStep()

    await act(() => result.current.handleContinue())

    expect(result.current.phoneError).toBe('Неверный формат телефона')
    expect(result.current.cityError).toBe('Выберите город из списка')
    expect(mocks.showToast).not.toHaveBeenCalled()
  })

  it('кроме города сервер не принял поле, которого на шаге нет, — и текст под городом, и уведомление', async () => {
    mocks.updateUserWithData.mockImplementation(async (_request, _onSuccess, onError) => {
      onError({
        invalidFields: ['city', 'name'],
        serverMessages: ['City is not included in the list', "Name can't be blank"],
      })
      return false
    })
    const { result } = renderStep()

    await act(() => result.current.handleContinue())

    expect(result.current.cityError).toBe('Выберите город из списка')
    expect(mocks.showToast).toHaveBeenCalledWith(
      'Произошла ошибка при сохранении данных. Попробуйте еще раз.',
      'error'
    )
  })

  it('отказ без поля — английский текст сервера на экран не попадает', async () => {
    mocks.updateUserWithData.mockImplementation(async (_request, _onSuccess, onError) => {
      onError({
        invalidFields: [],
        serverMessages: ['Role cannot be changed after initial registration'],
      })
      return false
    })
    const { result } = renderStep()

    await act(() => result.current.handleContinue())

    expect(mocks.showToast).toHaveBeenCalledWith(
      'Произошла ошибка при сохранении данных. Попробуйте еще раз.',
      'error'
    )
    expect(result.current.phoneError).toBeNull()
  })
})

describe('useTelegramConfirmStep · шаг контактов сохранён', () => {
  it('переходит к следующему шагу', async () => {
    mocks.updateUserWithData.mockImplementation(async (_request, onSuccess) => {
      onSuccess()
      return true
    })
    const { result } = renderStep()

    await act(() => result.current.handleContinue())

    expect(mocks.updateUserWithData).toHaveBeenCalledWith(
      { user: { phone: '+375291234567', city: 'Минск' } },
      expect.any(Function),
      expect.any(Function)
    )
    expect(onContinue).toHaveBeenCalledTimes(1)
  })
})
