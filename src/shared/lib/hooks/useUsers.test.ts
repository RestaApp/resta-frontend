import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useUpdateUser } from './useUsers'

// vi.mock хойстится выше импортов — спаи создаём через vi.hoisted.
const mocks = vi.hoisted(() => ({ unwrap: vi.fn(), updateUserDataInStore: vi.fn() }))

vi.mock('@/services/api/usersApi', () => ({
  useUpdateUserMutation: () => [() => ({ unwrap: mocks.unwrap }), { isLoading: false }],
}))
vi.mock('@/store/hooks', () => ({ useAppDispatch: () => vi.fn() }))
vi.mock('@/shared/utils/userData', () => ({ updateUserDataInStore: mocks.updateUserDataInStore }))

const request = { user: { city: 'Атлантида' } }

beforeEach(() => {
  vi.clearAllMocks()
})

describe('useUpdateUser · сервер отклонил сохранение', () => {
  it('отдаёт тексты сервера и непринятые поля, данные пользователя не трогает', async () => {
    mocks.unwrap.mockRejectedValue({
      status: 422,
      data: {
        success: false,
        errors: ['City is not included in the list'],
        invalid_fields: ['city'],
      },
    })
    const { result } = renderHook(() => useUpdateUser())

    await expect(result.current.updateUser(7, request)).resolves.toEqual({
      success: false,
      errors: ['City is not included in the list'],
      invalid_fields: ['city'],
    })
    expect(mocks.updateUserDataInStore).not.toHaveBeenCalled()
  })

  it('сбой сети — ни текстов, ни полей', async () => {
    mocks.unwrap.mockRejectedValue({ status: 'FETCH_ERROR', error: 'TypeError: Failed to fetch' })
    const { result } = renderHook(() => useUpdateUser())

    await expect(result.current.updateUser(7, request)).resolves.toEqual({
      success: false,
      errors: [],
      invalid_fields: [],
    })
  })
})

describe('useUpdateUser · сохранение прошло', () => {
  it('кладёт обновлённого пользователя в хранилище', async () => {
    const response = { success: true, data: { id: 7, city: 'Минск' } }
    mocks.unwrap.mockResolvedValue(response)
    const { result } = renderHook(() => useUpdateUser())

    await expect(result.current.updateUser(7, request)).resolves.toEqual(response)
    expect(mocks.updateUserDataInStore).toHaveBeenCalledWith(
      expect.any(Function),
      { id: 7, city: 'Минск' },
      undefined
    )
  })
})
