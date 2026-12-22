import { describe, expect, it } from 'vitest'
import { buildUsersQueryParams } from './filtersUtils'
import { DEFAULT_SUPPLIER_FILTERS } from './types'

describe('buildUsersQueryParams · поставщик смотрит заведения', () => {
  it('без фильтров запрашивает первую порцию заведений', () => {
    expect(buildUsersQueryParams(DEFAULT_SUPPLIER_FILTERS, true, 10)).toEqual({
      user_type: 'restaurant',
      city: undefined,
      restaurant_formats: undefined,
      cuisine_types: undefined,
      page: 1,
      per_page: 10,
    })
  })

  it('выбранные форматы, кухни и город уходят на сервер', () => {
    const filters = {
      ...DEFAULT_SUPPLIER_FILTERS,
      city: 'Минск',
      restaurantFormats: ['cafe', 'bar'],
      cuisineTypes: ['italian', 'japanese'],
    }

    expect(buildUsersQueryParams(filters, true, 20)).toEqual({
      user_type: 'restaurant',
      city: 'Минск',
      restaurant_formats: 'cafe,bar',
      cuisine_types: 'italian,japanese',
      page: 1,
      per_page: 20,
    })
  })

  it('фильтры каталога поставщиков в запрос заведений не попадают', () => {
    const filters = {
      ...DEFAULT_SUPPLIER_FILTERS,
      supplierType: 'products',
      serviceCategories: ['meat'],
      delivery: 'yes' as const,
    }

    expect(buildUsersQueryParams(filters, true, 10)).toEqual({
      user_type: 'restaurant',
      city: undefined,
      restaurant_formats: undefined,
      cuisine_types: undefined,
      page: 1,
      per_page: 10,
    })
  })
})

describe('buildUsersQueryParams · заведение смотрит поставщиков', () => {
  it('без фильтров запрашивает первую порцию поставщиков', () => {
    expect(buildUsersQueryParams(DEFAULT_SUPPLIER_FILTERS, false, 10)).toEqual({
      user_type: 'supplier',
      city: undefined,
      supplier_category: undefined,
      supplier_types: undefined,
      delivery_available: undefined,
      page: 1,
      per_page: 10,
    })
  })

  it('категория, её типы и доставка уходят на сервер; чужие для категории типы отброшены', () => {
    const filters = {
      ...DEFAULT_SUPPLIER_FILTERS,
      city: 'Гродно',
      supplierType: 'products',
      serviceCategories: ['meat', 'cleaning', 'dairy'],
      delivery: 'no' as const,
    }

    expect(buildUsersQueryParams(filters, false, 10)).toEqual({
      user_type: 'supplier',
      city: 'Гродно',
      supplier_category: 'products',
      supplier_types: 'meat,dairy',
      delivery_available: false,
      page: 1,
      per_page: 10,
    })
  })

  it('типы без выбранной категории в запрос не попадают', () => {
    const filters = { ...DEFAULT_SUPPLIER_FILTERS, serviceCategories: ['meat'] }

    expect(buildUsersQueryParams(filters, false, 10)).toMatchObject({
      supplier_category: undefined,
      supplier_types: undefined,
    })
  })
})
