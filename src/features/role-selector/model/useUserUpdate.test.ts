import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useUserUpdate } from './useUserUpdate'

// vi.mock хойстится выше импортов — спаи создаём через vi.hoisted.
const mocks = vi.hoisted(() => ({ updateUser: vi.fn() }))

vi.mock('@/shared/lib/hooks/useUsers', () => ({
  useUpdateUser: () => ({ updateUser: mocks.updateUser }),
}))
vi.mock('@/app/contexts/auth', () => ({ useAuth: () => ({ isAuthenticated: true }) }))
vi.mock('@/shared/utils/user', () => ({ getCurrentUserId: () => 7 }))

const request = { user: { city: 'Минск' } }
const onSuccess = vi.fn()
const onError = vi.fn()

beforeEach(() => {
  vi.clearAllMocks()
})

describe('useUserUpdate · сохранение прошло', () => {
  it('вызывает обработчик успеха и не сообщает об ошибке', async () => {
    mocks.updateUser.mockResolvedValue({ success: true })
    const { result } = renderHook(() => useUserUpdate())

    await act(() => result.current.updateUserWithData(request, onSuccess, onError))

    expect(mocks.updateUser).toHaveBeenCalledWith(7, request, { preserveSelectedRole: true })
    expect(onSuccess).toHaveBeenCalledTimes(1)
    expect(onError).not.toHaveBeenCalled()
  })
})

describe('useUserUpdate · сохранение не удалось', () => {
  it('сервер не принял поля — обработчик получает их имена и тексты сервера для журнала', async () => {
    mocks.updateUser.mockResolvedValue({
      success: false,
      errors: ['City is not included in the list', 'Phone is invalid'],
      invalid_fields: ['city', 'phone'],
    })
    const { result } = renderHook(() => useUserUpdate())

    await act(() => result.current.updateUserWithData(request, onSuccess, onError))

    expect(onError).toHaveBeenCalledWith({
      invalidFields: ['city', 'phone'],
      serverMessages: ['City is not included in the list', 'Phone is invalid'],
    })
    expect(onSuccess).not.toHaveBeenCalled()
  })

  it('отказ без поля (смена роли) — полей нет, текст сервера только для журнала', async () => {
    mocks.updateUser.mockResolvedValue({
      success: false,
      errors: ['Role cannot be changed after initial registration'],
    })
    const { result } = renderHook(() => useUserUpdate())

    await act(() => result.current.updateUserWithData(request, onSuccess, onError))

    expect(onError).toHaveBeenCalledWith({
      invalidFields: [],
      serverMessages: ['Role cannot be changed after initial registration'],
    })
  })

  it('сбой сети: ответа нет — ни полей, ни текстов', async () => {
    mocks.updateUser.mockResolvedValue({ success: false })
    const { result } = renderHook(() => useUserUpdate())

    await act(() => result.current.updateUserWithData(request, onSuccess, onError))

    expect(onError).toHaveBeenCalledWith({ invalidFields: [], serverMessages: [] })
  })

  it('сбой самого приложения — текст исключения в обработчик не попадает', async () => {
    mocks.updateUser.mockRejectedValue(
      new TypeError("Cannot read properties of undefined (reading 'id')")
    )
    const { result } = renderHook(() => useUserUpdate())

    await act(() => result.current.updateUserWithData(request, onSuccess, onError))

    expect(onError).toHaveBeenCalledWith({ invalidFields: [], serverMessages: [] })
    expect(onSuccess).not.toHaveBeenCalled()
  })

  it('после неудачи сохранение можно отправить снова', async () => {
    mocks.updateUser.mockResolvedValue({ success: false, errors: [] })
    const { result } = renderHook(() => useUserUpdate())

    await act(() => result.current.updateUserWithData(request, onSuccess, onError))
    await act(() => result.current.updateUserWithData(request, onSuccess, onError))

    expect(mocks.updateUser).toHaveBeenCalledTimes(2)
  })
})
