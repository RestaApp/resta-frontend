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

const setup = (
  over: {
    apiRole?: 'employee' | 'restaurant' | 'supplier'
    baseFormData?: ProfileFormData
    cities?: string[]
    initialStep?: 0 | 1 | 2 | null
  } = {}
) =>
  renderHook(() =>
    useEditProfileFormController({
      apiRole: over.apiRole ?? 'employee',
      userId: 1,
      baseFormData: over.baseFormData ?? baseEmployee(),
      cities: over.cities ?? ['Минск', 'Гродно'],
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

  it('сотрудник без специализаций уходит с шага «Основное» — о них скажет шаг «Профессия»', () => {
    const { result } = setup({ baseFormData: baseEmployee({ specializations: [] }) })

    act(() => result.current.handleNext())

    expect(result.current.step).toBe(1)
    expect(result.current.fieldErrors).toEqual({})
    expect(showToast).not.toHaveBeenCalled()
  })

  it('шаг «Профессия» без специализаций не пройти: ошибка под специализациями', () => {
    const { result } = setup({
      baseFormData: baseEmployee({ specializations: [] }),
      initialStep: 1,
    })

    act(() => result.current.handleNext())

    expect(result.current.step).toBe(1)
    expect(result.current.fieldErrors).toEqual({
      specializations: 'validation.specializationRequired',
    })
    expect(showToast).toHaveBeenCalledExactlyOnceWith('validation.fillRequired', 'warning')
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
  it('пустое обязательное поле: профиль не сохраняется, просим заполнить обязательные поля', async () => {
    const { result } = setup({ baseFormData: baseEmployee({ name: '' }) })

    await act(async () => {
      await result.current.handleSave()
    })

    expect(result.current.fieldErrors.name).toBe('validation.requiredField')
    expect(showToast).toHaveBeenCalledExactlyOnceWith('validation.fillRequired', 'warning')
    expect(updateUser).not.toHaveBeenCalled()
  })

  it('телефон заполнен неверно: профиль не сохраняется, просим проверить поля с ошибками', async () => {
    const { result } = setup({ baseFormData: baseEmployee({ phone: 'abc' }) })

    await act(async () => {
      await result.current.handleSave()
    })

    expect(result.current.fieldErrors.phone).toBe('invalid phone')
    expect(showToast).toHaveBeenCalledExactlyOnceWith('validation.checkFields', 'warning')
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
})

describe('useEditProfileFormController — город из справочника', () => {
  it('город не из списка: «Далее» не пускает, под полем — просьба выбрать из списка', () => {
    const { result } = setup({ baseFormData: baseEmployee({ city: 'Атлантида' }) })

    act(() => result.current.handleNext())

    expect(result.current.step).toBe(0)
    expect(result.current.fieldErrors.city).toBe('selectCityFromList')
    expect(showToast).toHaveBeenCalledExactlyOnceWith('validation.checkFields', 'warning')
  })

  it('ошибка под городом снимается, как только город выбран из списка', () => {
    const { result } = setup({ baseFormData: baseEmployee({ city: 'Атлантида' }) })
    act(() => result.current.handleNext())

    act(() => result.current.updateField('city', 'Гродно'))

    expect(result.current.fieldErrors.city).toBeUndefined()
  })

  it('правка одного поля не снимает ошибку другого', () => {
    const { result } = setup({ baseFormData: baseEmployee({ name: '', city: 'Атлантида' }) })
    act(() => result.current.handleNext())

    act(() => result.current.updateField('city', 'Гродно'))

    expect(result.current.fieldErrors).toEqual({ name: 'validation.requiredField' })
  })

  it('город не из списка при сохранении: запрос не уходит, о сохранении без города не спрашиваем', async () => {
    const { result } = setup({
      baseFormData: baseEmployee({ city: 'Атлантида' }),
      initialStep: 2,
    })

    await act(async () => {
      await result.current.handleSave()
    })

    expect(updateUser).not.toHaveBeenCalled()
    expect(result.current.showCityWarning).toBe(false)
    expect(result.current.fieldErrors.city).toBe('selectCityFromList')
    expect(showToast).toHaveBeenCalledExactlyOnceWith('validation.checkFields', 'warning')
  })

  it('справочник не загрузился: сверять не с чем, город проверит сервер', async () => {
    const { result } = setup({ baseFormData: baseEmployee({ city: 'Атлантида' }), cities: [] })

    await act(async () => {
      await result.current.handleSave()
    })

    expect(result.current.fieldErrors.city).toBeUndefined()
    expect(updateUser).toHaveBeenCalledTimes(1)
  })
})

describe('useEditProfileFormController — типы поставщика', () => {
  const supplierWithoutTypes = baseEmployee({
    position: '',
    specializations: [],
    location: ['Минск, ул. Немига, 5'],
    supplierCategory: 'products',
    supplierTypes: [],
  })

  it('поставщик без типов не сохраняется: ошибка под типами, запрос не уходит', async () => {
    const { result } = setup({
      apiRole: 'supplier',
      baseFormData: supplierWithoutTypes,
      initialStep: 2,
    })

    await act(async () => {
      await result.current.handleSave()
    })

    expect(result.current.fieldErrors.supplierTypes).toBe('validation.supplierTypeRequired')
    expect(showToast).toHaveBeenCalledWith('validation.fillRequired', 'warning')
    expect(updateUser).not.toHaveBeenCalled()
  })

  it('типы стоят на последнем шаге и перейти к нему не мешают', () => {
    const { result } = setup({ apiRole: 'supplier', baseFormData: supplierWithoutTypes })

    act(() => result.current.handleNext())

    expect(result.current.step).toBe(1)
    expect(result.current.fieldErrors.supplierTypes).toBeUndefined()
  })

  it('с выбранным типом профиль сохраняется', async () => {
    const { result } = setup({
      apiRole: 'supplier',
      baseFormData: { ...supplierWithoutTypes, supplierTypes: ['meat'] },
      initialStep: 2,
    })

    await act(async () => {
      await result.current.handleSave()
    })

    expect(updateUser).toHaveBeenCalledTimes(1)
    expect(onSuccess).toHaveBeenCalledTimes(1)
  })
})

describe('useEditProfileFormController — адрес заведения и поставщика', () => {
  const venue = baseEmployee({
    position: '',
    specializations: [],
    location: ['Минск, ул. Немига, 5'],
    restaurantFormat: 'cafe',
  })

  it('заведение стёрло единственный адрес: профиль не сохраняется, ошибка под адресом', async () => {
    const { result } = setup({
      apiRole: 'restaurant',
      baseFormData: { ...venue, location: ['  '] },
      initialStep: 2,
    })

    await act(async () => {
      await result.current.handleSave()
    })

    expect(result.current.fieldErrors).toEqual({ location: 'validation.requiredField' })
    expect(showToast).toHaveBeenCalledExactlyOnceWith('validation.fillRequired', 'warning')
    expect(updateUser).not.toHaveBeenCalled()
  })

  it('адрес стоит на последнем шаге и перейти к нему не мешает', () => {
    const { result } = setup({
      apiRole: 'restaurant',
      baseFormData: { ...venue, location: [] },
    })

    act(() => result.current.handleNext())

    expect(result.current.step).toBe(1)
    expect(result.current.fieldErrors).toEqual({})
  })

  it('с адресом заведение сохраняется', async () => {
    const { result } = setup({ apiRole: 'restaurant', baseFormData: venue, initialStep: 2 })

    await act(async () => {
      await result.current.handleSave()
    })

    expect(updateUser).toHaveBeenCalledTimes(1)
  })

  it('сотруднику адрес не нужен', async () => {
    const { result } = setup({ baseFormData: baseEmployee({ location: [] }) })

    await act(async () => {
      await result.current.handleSave()
    })

    expect(result.current.fieldErrors).toEqual({})
    expect(updateUser).toHaveBeenCalledTimes(1)
  })
})

describe('useEditProfileFormController — сервер отклонил сохранение', () => {
  it('сервер не принял город: текст приложения под полем и в уведомлении, английского текста нет', async () => {
    updateUser.mockResolvedValue({
      success: false,
      errors: ['City is not included in the list'],
      invalid_fields: ['city'],
    })
    const { result } = setup({ cities: [] })

    await act(async () => {
      await result.current.handleSave()
    })

    expect(result.current.fieldErrors.city).toBe('selectCityFromList')
    expect(showToast).toHaveBeenCalledExactlyOnceWith('selectCityFromList', 'error')
    expect(onSuccess).not.toHaveBeenCalled()
  })

  it('сервер не принял телефон и город: текст под каждым полем, в уведомлении оба', async () => {
    updateUser.mockResolvedValue({
      success: false,
      errors: ['Phone is invalid', 'City is not included in the list'],
      invalid_fields: ['phone', 'city'],
    })
    const { result } = setup({ cities: [] })

    await act(async () => {
      await result.current.handleSave()
    })

    expect(result.current.fieldErrors.phone).toBe('phone.invalidFormat')
    expect(result.current.fieldErrors.city).toBe('selectCityFromList')
    expect(showToast).toHaveBeenCalledExactlyOnceWith(
      'phone.invalidFormat. selectCityFromList',
      'error'
    )
  })

  it('отказ по полю без своего текста: общее сообщение, английского текста нет', async () => {
    updateUser.mockResolvedValue({
      success: false,
      errors: ['Supplier profile supplier types не соответствуют категории products: wine'],
      invalid_fields: ['supplier_profile.supplier_types'],
    })
    const { result } = setup()

    await act(async () => {
      await result.current.handleSave()
    })

    expect(showToast).toHaveBeenCalledExactlyOnceWith('errors.profileUpdateError', 'error')
    expect(result.current.fieldErrors).toEqual({})
  })

  it('сбой сети: ответа нет — общее сообщение', async () => {
    updateUser.mockResolvedValue({ success: false, errors: [], invalid_fields: [] })
    const { result } = setup()

    await act(async () => {
      await result.current.handleSave()
    })

    expect(showToast).toHaveBeenCalledExactlyOnceWith('errors.profileUpdateError', 'error')
  })

  it('сбой самого приложения: общее сообщение, текст исключения на экран не попадает', async () => {
    built.buildUpdateUserRequest.mockImplementation(() => {
      throw new TypeError("Cannot read properties of undefined (reading 'trim')")
    })
    const { result } = setup()

    await act(async () => {
      await result.current.handleSave()
    })

    expect(showToast).toHaveBeenCalledExactlyOnceWith('errors.profileUpdateError', 'error')
    expect(updateUser).not.toHaveBeenCalled()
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
