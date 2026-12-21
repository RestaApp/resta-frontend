import { describe, it, expect } from 'vitest'
import type { ProfileFormData } from './buildUpdateUserRequest'
import { findInvalidContactFields } from './findInvalidContactFields'

const form = (overrides: Partial<ProfileFormData> = {}): ProfileFormData => ({
  name: 'Веранда',
  lastName: '',
  bio: '',
  city: 'Минск',
  location: [],
  email: '',
  phone: '',
  website: '',
  businessHours: '',
  position: '',
  experienceYears: 0,
  openToWork: false,
  skills: '',
  specializations: [],
  workHistory: [],
  restaurantFormat: '',
  cuisineTypes: [],
  supplierCategory: '',
  supplierTypes: [],
  deliveryAvailable: false,
  priceListUrl: '',
  ...overrides,
})

describe('findInvalidContactFields', () => {
  it('пустые почта и ссылки — не ошибка: поля необязательные', () => {
    expect(findInvalidContactFields(form(), form())).toEqual([])
  })

  it('верно заполненные почта, сайт и прайс-лист проходят', () => {
    const filled = form({
      email: ' info@veranda.by ',
      website: 'https://veranda.by',
      priceListUrl: 'http://veranda.by/price.pdf',
    })

    expect(findInvalidContactFields(filled, form())).toEqual([])
  })

  it('сайт без схемы проходит: форма сама дополнит его до https', () => {
    expect(findInvalidContactFields(form({ website: 'veranda.by' }), form())).toEqual([])
  })

  it('называет почту, которая не похожа на адрес', () => {
    expect(findInvalidContactFields(form({ email: 'нет почты' }), form())).toEqual(['email'])
  })

  it('называет сайт и прайс-лист с пробелом внутри', () => {
    const filled = form({ website: 'veranda by', priceListUrl: 'https://veranda.by/прайс лист' })

    expect(findInvalidContactFields(filled, form())).toEqual(['website', 'priceListUrl'])
  })

  it('нетронутые старые значения не проверяет: сервер их тоже не трогает', () => {
    const stored = form({
      email: 'нет почты',
      website: 'наш сайт',
      priceListUrl: 'см. http://veranda.by',
    })

    expect(findInvalidContactFields({ ...stored, bio: 'Новое описание' }, stored)).toEqual([])
  })

  it('старое значение, изменённое на другое неверное, называет', () => {
    const stored = form({ website: 'наш сайт' })

    expect(findInvalidContactFields(form({ website: 'наш новый сайт' }), stored)).toEqual([
      'website',
    ])
  })
})
