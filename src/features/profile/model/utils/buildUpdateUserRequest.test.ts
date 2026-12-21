import { describe, expect, it } from 'vitest'
import { buildUpdateUserRequest, type ProfileFormData } from './buildUpdateUserRequest'

const baseForm = (overrides: Partial<ProfileFormData> = {}): ProfileFormData => ({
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
  skills: 'нож, HACCP',
  specializations: ['sous_chef'],
  workHistory: [],
  restaurantFormat: '',
  cuisineTypes: [],
  supplierCategory: '',
  supplierTypes: [],
  deliveryAvailable: false,
  priceListUrl: '',
  ...overrides,
})

describe('buildUpdateUserRequest', () => {
  it('без изменений отдаёт пустой user', () => {
    const base = baseForm()
    expect(buildUpdateUserRequest(base, 'employee', base).user).toEqual({})
  })

  it('никогда не шлёт work_experience_summary (удалено на бэке)', () => {
    const base = baseForm()
    const changed = baseForm({ bio: 'новое' })
    const req = buildUpdateUserRequest(changed, 'employee', base)
    expect('work_experience_summary' in req.user).toBe(false)
  })

  it('employee: изменённые skills уходят и плоско, и в nested', () => {
    const base = baseForm()
    const req = buildUpdateUserRequest(baseForm({ skills: 'нож' }), 'employee', base).user
    expect(req.skills).toEqual(['нож'])
    expect(req.employee_profile_attributes?.skills).toEqual(['нож'])
  })

  it('employee: work_history санитизируется и шлётся целиком', () => {
    const base = baseForm()
    const changed = baseForm({
      workHistory: [
        {
          id: 'wh-1',
          company: 'Урюк',
          position: 'Су-шеф',
          startedAt: '2022-03',
          endedAt: '',
          isCurrent: true,
          city: '',
          description: '',
        },
      ],
    })
    const req = buildUpdateUserRequest(changed, 'employee', base).user
    expect(req.work_history).toEqual([
      { company: 'Урюк', position: 'Су-шеф', started_at: '2022-03' },
    ])
  })

  it('employee: стаж рассчитывается из истории работы и заменяет устаревшее значение', () => {
    const base = baseForm({ experienceYears: 3 })
    const changed = baseForm({
      experienceYears: 3,
      workHistory: [
        {
          id: 'wh-1',
          company: 'Ресторан',
          position: 'Повар',
          startedAt: '2016-01',
          endedAt: '2024-01',
          isCurrent: false,
          city: '',
          description: '',
        },
      ],
    })

    const req = buildUpdateUserRequest(changed, 'employee', base).user

    expect(req.experience_years).toBe(8)
    expect(req.employee_profile_attributes?.experience_years).toBe(8)
  })

  it('restaurant: cuisine_types шлётся, пустой restaurant_format — нет', () => {
    const base = baseForm({ restaurantFormat: '', cuisineTypes: [] })
    const req = buildUpdateUserRequest(
      baseForm({ restaurantFormat: '', cuisineTypes: ['italian'] }),
      'restaurant',
      base
    ).user
    expect(req.cuisine_types).toEqual(['italian'])
    expect(req.restaurant_format).toBeUndefined()
    expect(req.restaurant_profile_attributes?.cuisine_types).toEqual(['italian'])
  })

  it('restaurant: часы работы уходят по дням недели, особые условия — в notes', () => {
    const base = baseForm({ businessHours: '' })
    const req = buildUpdateUserRequest(
      baseForm({ businessHours: 'Пн-Пт 09:00-22:00\nСб 10:00-23:00\nОбед 13:00–14:00' }),
      'restaurant',
      base
    ).user

    expect(req.business_hours).toEqual({
      mon: '09:00-22:00',
      tue: '09:00-22:00',
      wed: '09:00-22:00',
      thu: '09:00-22:00',
      fri: '09:00-22:00',
      sat: '10:00-23:00',
      notes: 'Обед 13:00–14:00',
    })
  })

  it('restaurant: очищенные часы работы уходят как null', () => {
    const base = baseForm({ businessHours: 'Пн-Пт 09:00-22:00' })

    expect(
      buildUpdateUserRequest(baseForm({ businessHours: '' }), 'restaurant', base).user
        .business_hours
    ).toBeNull()
  })

  it('supplier: delivery_available и price_list_url уходят nested', () => {
    const base = baseForm({ deliveryAvailable: false, priceListUrl: '' })
    const req = buildUpdateUserRequest(
      baseForm({ deliveryAvailable: true, priceListUrl: 'https://x.by/price.pdf' }),
      'supplier',
      base
    ).user
    expect(req.supplier_profile_attributes?.delivery_available).toBe(true)
    expect(req.supplier_profile_attributes?.price_list_url).toBe('https://x.by/price.pdf')
  })

  it('restaurant: сайт без схемы уходит на сервер как https-ссылка', () => {
    const base = baseForm({ website: '' })
    const req = buildUpdateUserRequest(
      baseForm({ website: ' example.by ' }),
      'restaurant',
      base
    ).user
    expect(req.website).toBe('https://example.by')
  })

  it('restaurant: сайт со схемой уходит как введён, очищенный — как null', () => {
    const base = baseForm({ website: 'https://example.by' })
    const changed = buildUpdateUserRequest(
      baseForm({ website: 'http://example.by/menu' }),
      'restaurant',
      base
    ).user
    const cleared = buildUpdateUserRequest(baseForm({ website: '  ' }), 'restaurant', base).user
    expect(changed.website).toBe('http://example.by/menu')
    expect(cleared.website).toBeNull()
  })

  it('restaurant: сохранённый сайт со схемой повторно не шлётся', () => {
    const base = baseForm({ website: 'https://example.by' })
    const req = buildUpdateUserRequest(
      baseForm({ website: 'https://example.by' }),
      'restaurant',
      base
    ).user
    expect('website' in req).toBe(false)
  })

  it('restaurant: нетронутый сайт, сохранённый без схемы, повторно не шлётся', () => {
    const base = baseForm({ website: 'example.by', bio: '' })
    const req = buildUpdateUserRequest(
      baseForm({ website: 'example.by', bio: 'Новое описание' }),
      'restaurant',
      base
    ).user
    expect('website' in req).toBe(false)
    expect(req.bio).toBe('Новое описание')
  })

  it('supplier: нетронутый прайс-лист со старым значением повторно не шлётся', () => {
    const base = baseForm({ priceListUrl: 'см. http://example.by', deliveryAvailable: false })
    const req = buildUpdateUserRequest(
      baseForm({ priceListUrl: 'см. http://example.by', deliveryAvailable: true }),
      'supplier',
      base
    ).user
    expect(req.supplier_profile_attributes).toEqual({ delivery_available: true })
  })

  it('supplier: прайс-лист без схемы уходит на сервер как https-ссылка', () => {
    const base = baseForm({ priceListUrl: '' })
    const req = buildUpdateUserRequest(
      baseForm({ priceListUrl: 'example.by/price.pdf' }),
      'supplier',
      base
    ).user
    expect(req.supplier_profile_attributes?.price_list_url).toBe('https://example.by/price.pdf')
  })

  it('employee не шлёт бизнес-поля (website/location)', () => {
    const base = baseForm()
    const req = buildUpdateUserRequest(baseForm({ website: 'https://x.by' }), 'employee', base).user
    expect('website' in req).toBe(false)
  })
})
