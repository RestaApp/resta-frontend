import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import '@/shared/i18n/config'
import { useSubRoleSubmission } from './useSubRoleSubmission'

// vi.mock хойстится выше импортов — спаи создаём через vi.hoisted.
const mocks = vi.hoisted(() => ({ updateUserWithData: vi.fn(), showToast: vi.fn() }))

vi.mock('./useUserUpdate', () => ({
  useUserUpdate: () => ({ updateUserWithData: mocks.updateUserWithData }),
}))
vi.mock('@/shared/lib/hooks/useToast', () => ({ useToast: () => ({ showToast: mocks.showToast }) }))

const onSelectRole = vi.fn()
const onError = vi.fn()

const renderSubmission = (businessName = 'Централь') =>
  renderHook(() => useSubRoleSubmission({ businessName, onSelectRole, onError }))

beforeEach(() => {
  vi.clearAllMocks()
})

describe('useSubRoleSubmission · сервер отклонил последний шаг регистрации', () => {
  beforeEach(() => {
    mocks.updateUserWithData.mockImplementation(async (_request, _onSuccess, onSaveError) => {
      onSaveError({
        invalidFields: ['location'],
        serverMessages: ["Location can't be blank"],
      })
      return false
    })
  })

  it('поставщик видит уведомление на своём языке и остаётся на шаге; текст сервера уходит в журнал', async () => {
    const { result } = renderSubmission()

    await act(() =>
      result.current.handleSupplierContinue({ category: 'products', types: ['meat'] })
    )

    expect(mocks.showToast).toHaveBeenCalledWith(
      'Произошла ошибка при сохранении данных. Попробуйте еще раз.',
      'error'
    )
    expect(onError).toHaveBeenCalledWith("Location can't be blank")
    expect(result.current.completedRole).toBeNull()
  })

  it('заведение видит уведомление на своём языке и остаётся на шаге', async () => {
    const { result } = renderSubmission()

    await act(() => result.current.handleRestaurantFormatContinue({ format: 'cafe' }))

    expect(mocks.showToast).toHaveBeenCalledWith(
      'Произошла ошибка при сохранении данных. Попробуйте еще раз.',
      'error'
    )
    expect(result.current.completedRole).toBeNull()
  })

  it('сотрудник видит уведомление на своём языке и остаётся на шаге', async () => {
    const { result } = renderSubmission()
    act(() => result.current.handleSubRoleSelect('chef', 'chef'))

    await act(() => result.current.handleSubRoleContinue({ specializations: ['sous_chef'] }))

    expect(mocks.showToast).toHaveBeenCalledWith(
      'Произошла ошибка при сохранении данных. Попробуйте еще раз.',
      'error'
    )
    expect(result.current.completedRole).toBeNull()
  })
})

describe('useSubRoleSubmission · последний шаг сохранён', () => {
  it('открывает экран завершения регистрации без уведомления об ошибке', async () => {
    mocks.updateUserWithData.mockImplementation(async (_request, onSuccess) => {
      onSuccess()
      return true
    })
    const { result } = renderSubmission()

    await act(() =>
      result.current.handleSupplierContinue({ category: 'products', types: ['meat'] })
    )

    expect(result.current.completedRole).toBe('supplier')
    expect(mocks.showToast).not.toHaveBeenCalled()
  })
})

describe('useSubRoleSubmission · название заведения и компании', () => {
  beforeEach(() => {
    mocks.updateUserWithData.mockResolvedValue(true)
  })

  it('заведение: название уходит именем профиля тем же запросом, что и роль', async () => {
    const { result } = renderSubmission(' Централь ')

    await act(() => result.current.handleRestaurantFormatContinue({ format: 'cafe' }))

    expect(mocks.updateUserWithData).toHaveBeenCalledWith(
      {
        user: {
          role: 'restaurant',
          name: 'Централь',
          restaurant_format: 'cafe',
          restaurant_profile_attributes: { restaurant_format: 'cafe' },
        },
      },
      expect.any(Function),
      expect.any(Function)
    )
  })

  it('поставщик: название уходит именем профиля тем же запросом, что и роль', async () => {
    const { result } = renderSubmission('Овощная база')

    await act(() =>
      result.current.handleSupplierContinue({ category: 'products', types: ['meat'] })
    )

    expect(mocks.updateUserWithData).toHaveBeenCalledWith(
      {
        user: {
          role: 'supplier',
          name: 'Овощная база',
          supplier_category: 'products',
          supplier_types: ['meat'],
          delivery_available: false,
          supplier_profile_attributes: {
            supplier_category: 'products',
            supplier_types: ['meat'],
            delivery_available: false,
          },
        },
      },
      expect.any(Function),
      expect.any(Function)
    )
  })

  it('сотрудник: название, оставшееся от другой роли, в запрос не попадает', async () => {
    const { result } = renderSubmission('Централь')
    act(() => result.current.handleSubRoleSelect('chef', 'chef'))

    await act(() => result.current.handleSubRoleContinue())

    expect(mocks.updateUserWithData).toHaveBeenCalledWith(
      {
        user: {
          role: 'employee',
          position: 'chef',
          employee_profile_attributes: { position: 'chef' },
        },
      },
      expect.any(Function),
      expect.any(Function)
    )
  })
})
