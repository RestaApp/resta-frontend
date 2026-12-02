import { describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useExternalProfileViewModel } from './useExternalProfileViewModel'

const query = vi.hoisted(() => ({ result: {} as Record<string, unknown> }))

vi.mock('@/services/api/usersApi', () => ({ useGetUserQuery: () => query.result }))
vi.mock('@/store/hooks', () => ({ useAppSelector: () => 'venue' }))
vi.mock('@/shared/i18n/hooks', () => ({
  useLabels: () => ({
    getUiRoleLabel: (role: string) => role,
    getEmployeePositionLabel: (position: string) => position,
    getRestaurantFormatLabel: (format: string) => format,
    getCuisineTypeLabel: (cuisine: string) => cuisine,
    getSpecializationLabel: (specialization: string) => specialization,
    getSupplierTypeLabel: (type: string) => type,
  }),
}))

const previousUser = { data: { id: 1, role: 'employee', name: 'Прошлый' } }

describe('useExternalProfileViewModel', () => {
  it('пока грузится другой пользователь, не отдаёт профиль прошлого', () => {
    // Так RTK Query отвечает сразу после смены аргумента: `data` — ещё прошлый
    // пользователь, `currentData` пуст, `isLoading` при этом false.
    query.result = {
      data: previousUser,
      currentData: undefined,
      isLoading: false,
      isFetching: true,
      isError: false,
    }

    const { result } = renderHook(() => useExternalProfileViewModel({ userId: 2 }))

    expect(result.current.profileViewModel).toBeNull()
    expect(result.current.isLoading).toBe(true)
  })

  it('фоновое обновление уже показанного профиля не возвращает скелет', () => {
    query.result = {
      data: previousUser,
      currentData: previousUser,
      isLoading: false,
      isFetching: true,
      isError: false,
    }

    const { result } = renderHook(() => useExternalProfileViewModel({ userId: 1 }))

    expect(result.current.profileViewModel).not.toBeNull()
    expect(result.current.isLoading).toBe(false)
  })
})
