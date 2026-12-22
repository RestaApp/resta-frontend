import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useRoles } from './useRoles'

const mocks = vi.hoisted(() => ({
  isAuthenticated: true,
  rolesQuery: vi.fn(),
  refetch: vi.fn(),
}))

vi.mock('@/app/contexts/auth', () => ({
  useAuth: () => ({ isAuthenticated: mocks.isAuthenticated }),
}))
vi.mock('@/services/api/rolesApi', () => ({ useGetAvailableUiRolesQuery: mocks.rolesQuery }))

beforeEach(() => {
  vi.clearAllMocks()
  mocks.isAuthenticated = true
})

describe('useRoles', () => {
  it('запрос выполнялся — его можно повторить', () => {
    mocks.rolesQuery.mockReturnValue({
      data: undefined,
      isLoading: false,
      isFetching: false,
      isUninitialized: false,
      error: { status: 500 },
      refetch: mocks.refetch,
    })

    const { result } = renderHook(() => useRoles())

    expect(result.current.refetch).toBe(mocks.refetch)
  })

  it('запрос пропущен — повторять нечего', () => {
    mocks.rolesQuery.mockReturnValue({
      data: undefined,
      isLoading: false,
      isFetching: false,
      isUninitialized: true,
      error: undefined,
      refetch: mocks.refetch,
    })

    const { result } = renderHook(() => useRoles({ skip: true }))

    expect(result.current.refetch).toBeUndefined()
    expect(mocks.rolesQuery).toHaveBeenCalledWith(undefined, {
      skip: true,
      refetchOnMountOrArgChange: false,
    })
  })

  it('пока пользователь не вошёл, роли не запрашиваются', () => {
    mocks.isAuthenticated = false
    mocks.rolesQuery.mockReturnValue({ isUninitialized: true, refetch: mocks.refetch })

    renderHook(() => useRoles())

    expect(mocks.rolesQuery).toHaveBeenCalledWith(undefined, {
      skip: true,
      refetchOnMountOrArgChange: false,
    })
  })
})
