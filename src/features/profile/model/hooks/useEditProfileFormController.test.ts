import { describe, it, expect, beforeEach, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useEditProfileFormController } from './useEditProfileFormController'
import type { ProfileFormData } from '../utils/buildUpdateUserRequest'

// Детерминируем телефон-утилиты (без i18n-зависимости) и гасим хаптики.
vi.mock('@/shared/utils/phone', () => ({
  validatePhone: (p: string) => ({ valid: /^\+\d{7,}$/.test(p.trim()), message: 'invalid phone' }),
  formatPhoneInput: (v: string) => v,
}))
vi.mock('@/shared/utils/haptics', () => ({ triggerHapticFeedback: vi.fn() }))

// buildUpdateUserRequest изолируем — тестируем логику контроллера (вызов updateUser,
// маппинг ошибок), а не сборку payload (у неё свои тесты).
const built = vi.hoisted(() => ({ buildUpdateUserRequest: vi.fn() }))
vi.mock('../utils/buildUpdateUserRequest', () => ({
  buildUpdateUserRequest: built.buildUpdateUserRequest,
}))

const baseEmployee = (over: Partial<ProfileFormData> = {}): ProfileFormData => ({
  name: 'Иван',
  lastName: 'Петров',
  bio: '',
  city: 'Минск',
  location: [],
  email: '',
  phone: '+375291234567',
  website: '',
  businessHours: '',
  position: 'chef',
  experienceYears: 3,
  openToWork: true,
  skills: '',
  specializations: ['sushi_chef'],
  workHistory: [],
  restaurantFormat: '',
  cuisineTypes: [],
  supplierCategory: '',
  supplierTypes: [],
  deliveryAvailable: false,
  priceListUrl: '',
  ...over,
})

const updateUser = vi.fn()
const showToast = vi.fn()
const onSuccess = vi.fn()
const t = (key: string) => key

const setup = (over: { baseFormData?: ProfileFormData; initialStep?: 0 | 1 | 2 | null } = {}) =>
  renderHook(() =>
    useEditProfileFormController({
      apiRole: 'employee',
      userId: 1,
      baseFormData: over.baseFormData ?? baseEmployee(),
      initialStep: over.initialStep ?? null,
      onSuccess,
      updateUser,
      showToast,
      t,
    })
  )

beforeEach(() => {
  vi.clearAllMocks()
  updateUser.mockResolvedValue({ success: true })
  // По умолчанию — есть изменения (непустой user) → идёт вызов updateUser.
  built.buildUpdateUserRequest.mockReturnValue({ user: { name: 'changed' } })
})

describe('useEditProfileFormController — навигация по шагам', () => {
  it('handleNext не пускает дальше при невалидном шаге 0', () => {
    const { result } = setup({ baseFormData: baseEmployee({ name: '  ' }) })

    act(() => result.current.handleNext())

    expect(result.current.step).toBe(0)
    expect(result.current.fieldErrors.name).toBeTruthy()
    expect(showToast).toHaveBeenCalledWith('validation.fillRequired', 'warning')
  })

  it('handleNext переходит на шаг 1 при валидном шаге 0', () => {
    const { result } = setup()

    act(() => result.current.handleNext())

    expect(result.current.step).toBe(1)
    expect(result.current.fieldErrors).toEqual({})
  })

  it('пустая фамилия не блокирует переход на следующий шаг', () => {
    const { result } = setup({ baseFormData: baseEmployee({ lastName: '' }) })

    act(() => result.current.handleNext())

    expect(result.current.step).toBe(1)
    expect(result.current.fieldErrors.lastName).toBeUndefined()
  })

  it('неверная почта с последнего шага не мешает переходить между шагами', () => {
    const { result } = setup()

    act(() => result.current.updateField('email', 'нет почты'))
    act(() => result.current.handleNext())

    expect(result.current.step).toBe(1)
    expect(result.current.fieldErrors).toEqual({})
  })

  it('handleBack уменьшает шаг и сбрасывает ошибки', () => {
    const { result } = setup({ initialStep: 1 })

    act(() => result.current.handleBack())

    expect(result.current.step).toBe(0)
    expect(result.current.fieldErrors).toEqual({})
  })
})

describe('useEditProfileFormController — валидация и сохранение', () => {
  it('handleSave блокирует при пустом обязательном поле (не city)', async () => {
    const { result } = setup({ baseFormData: baseEmployee({ phone: 'abc' }) })

    await act(async () => {
      await result.current.handleSave()
    })

    expect(result.current.fieldErrors.phone).toBeTruthy()
    expect(showToast).toHaveBeenCalledWith('validation.fillRequired', 'warning')
    expect(updateUser).not.toHaveBeenCalled()
  })

  it('handleSave не требует телефон: пустой phone не даёт ошибки валидации', async () => {
    const { result } = setup({ baseFormData: baseEmployee({ phone: '' }) })

    await act(async () => {
      await result.current.handleSave()
    })

    expect(result.current.fieldErrors.phone).toBeUndefined()
    expect(showToast).not.toHaveBeenCalledWith('validation.fillRequired', 'warning')
  })

  it('handleSave при пустом только city показывает city-warning, не сохраняет', async () => {
    const { result } = setup({ baseFormData: baseEmployee({ city: '' }) })

    await act(async () => {
      await result.current.handleSave()
    })

    expect(result.current.showCityWarning).toBe(true)
    expect(updateUser).not.toHaveBeenCalled()
    expect(showToast).not.toHaveBeenCalledWith('validation.fillRequired', 'warning')
  })

  it('handleSave при валидных данных и непустом payload — вызывает updateUser + onSuccess', async () => {
    const { result } = setup()

    await act(async () => {
      await result.current.handleSave()
    })

    expect(updateUser).toHaveBeenCalledTimes(1)
    expect(showToast).toHaveBeenCalledWith('errors.profileUpdateSuccess', 'success')
    expect(onSuccess).toHaveBeenCalled()
  })

  it('handleSave при пустом payload — onSuccess без вызова updateUser', async () => {
    built.buildUpdateUserRequest.mockReturnValue({ user: {} })
    const { result } = setup()

    await act(async () => {
      await result.current.handleSave()
    })

    expect(updateUser).not.toHaveBeenCalled()
    expect(onSuccess).toHaveBeenCalled()
  })

  it('handleSave не сохраняет профиль с почтой, которая не похожа на адрес', async () => {
    const { result } = setup()

    act(() => result.current.updateField('email', 'нет почты'))
    await act(async () => {
      await result.current.handleSave()
    })

    expect(result.current.fieldErrors.email).toBe('validation.invalidEmail')
    expect(showToast).toHaveBeenCalledWith('validation.checkContacts', 'warning')
    expect(updateUser).not.toHaveBeenCalled()
  })

  it('handleSave не сохраняет профиль со ссылкой с пробелом', async () => {
    const { result } = setup()

    act(() => result.current.updateField('website', 'veranda by'))
    act(() => result.current.updateField('priceListUrl', 'https://veranda.by/прайс лист'))
    await act(async () => {
      await result.current.handleSave()
    })

    expect(result.current.fieldErrors.website).toBe('validation.invalidLink')
    expect(result.current.fieldErrors.priceListUrl).toBe('validation.invalidLink')
    expect(showToast).toHaveBeenCalledWith('validation.checkContacts', 'warning')
    expect(updateUser).not.toHaveBeenCalled()
  })

  it('вместе с пустым обязательным полем просит заполнить обязательные поля', async () => {
    const { result } = setup({ baseFormData: baseEmployee({ name: '  ' }) })

    act(() => result.current.updateField('email', 'нет почты'))
    await act(async () => {
      await result.current.handleSave()
    })

    expect(result.current.fieldErrors.email).toBe('validation.invalidEmail')
    expect(showToast).toHaveBeenCalledWith('validation.fillRequired', 'warning')
  })

  it('ошибка телефона снимается, как только номер исправлен', async () => {
    const { result } = setup({ baseFormData: baseEmployee({ phone: 'abc' }) })

    await act(async () => {
      await result.current.handleSave()
    })
    act(() => result.current.updateField('phone', '+375291234567'))

    expect(result.current.fieldErrors.phone).toBeUndefined()
  })

  it('ошибка почты снимается, как только адрес исправлен', async () => {
    const { result } = setup()

    act(() => result.current.updateField('email', 'нет почты'))
    await act(async () => {
      await result.current.handleSave()
    })
    act(() => result.current.updateField('email', 'chef@example.by'))

    expect(result.current.fieldErrors.email).toBeUndefined()
  })

  it('сохранение без города тоже останавливается на неверной ссылке', async () => {
    const { result } = setup({ baseFormData: baseEmployee({ city: '' }) })

    act(() => result.current.updateField('website', 'veranda by'))
    await act(async () => {
      await result.current.handleSaveWithoutCity()
    })

    expect(result.current.fieldErrors.website).toBe('validation.invalidLink')
    expect(showToast).toHaveBeenCalledWith('validation.checkContacts', 'warning')
    expect(updateUser).not.toHaveBeenCalled()
  })

  it('нетронутая почта старого вида сохранению не мешает', async () => {
    const { result } = setup({ baseFormData: baseEmployee({ email: 'нет почты' }) })

    await act(async () => {
      await result.current.handleSave()
    })

    expect(result.current.fieldErrors.email).toBeUndefined()
    expect(updateUser).toHaveBeenCalledTimes(1)
  })

  it('маппит серверную ошибку "phone has already been taken" в fieldErrors.phone', async () => {
    updateUser.mockResolvedValue({ success: false, errors: ['Phone has already been taken'] })
    const { result } = setup()

    await act(async () => {
      await result.current.handleSave()
    })

    expect(result.current.fieldErrors.phone).toBe('phone.alreadyTaken')
    expect(updateUser).toHaveBeenCalled()
  })
})

describe('useEditProfileFormController — updateField', () => {
  it('смена position сбрасывает специализации', () => {
    const { result } = setup()

    act(() => result.current.updateField('position', 'waiter'))

    expect(result.current.formData.position).toBe('waiter')
    expect(result.current.formData.specializations).toEqual([])
  })

  it('сортирует места от ранних к поздним и пересчитывает стаж', () => {
    const { result } = setup()
    const later = {
      id: 'later',
      company: 'Б',
      position: 'Повар',
      startedAt: '2020-01',
      endedAt: '2024-01',
      isCurrent: false,
      city: '',
      description: '',
    }
    const earlier = {
      ...later,
      id: 'earlier',
      company: 'А',
      startedAt: '2016-01',
      endedAt: '2020-01',
    }

    act(() => result.current.updateField('workHistory', [later, earlier]))

    expect(result.current.formData.workHistory.map(item => item.id)).toEqual(['earlier', 'later'])
    expect(result.current.formData.experienceYears).toBe(8)
  })
})
