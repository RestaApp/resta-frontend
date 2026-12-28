import { describe, expect, it } from 'vitest'
import { mapOwnerVacancyToCardShift, mapVacancyToCardShift, vacancyToShift } from './mapping'
import type { VacancyApiItem } from '@/services/api/shiftsApi'

const item = (overrides: Partial<VacancyApiItem> = {}): VacancyApiItem =>
  ({
    id: 1,
    position: 'chef',
    payment: 100,
    shift_type: 'replacement',
    ...overrides,
  }) as VacancyApiItem

describe('mapping · vacancyToShift время', () => {
  it('реальное окно (start < end) → время непустое', () => {
    const shift = vacancyToShift(
      item({ start_time: '2026-01-11 08:00:00 +0000', end_time: '2026-01-11 16:00:00 +0000' })
    )
    expect(shift.time).not.toBe('')
    expect(shift.time).toContain('–')
  })

  it('только start без end → время пустое (не вводим в заблуждение)', () => {
    const shift = vacancyToShift(item({ start_time: '2026-01-11 08:00:00 +0000' }))
    expect(shift.time).toBe('')
  })

  it('нет времени вовсе → пустое', () => {
    expect(vacancyToShift(item()).time).toBe('')
  })

  it('end <= start → время пустое', () => {
    const shift = vacancyToShift(
      item({ start_time: '2026-01-11 08:00:00 +0000', end_time: '2026-01-11 08:00:00 +0000' })
    )
    expect(shift.time).toBe('')
  })
})

describe('mapping · длительность рядом со временем', () => {
  const withDuration = item({
    start_time: '2026-01-11 08:00:00 +0000',
    end_time: '2026-01-11 16:00:00 +0000',
    duration: '8',
  })

  it('лента и экран деталей показывают длительность после времени', () => {
    expect(vacancyToShift(withDuration).time).toMatch(/–.*\(8 ч\.\)$/)
  })

  it('карточки откликов — только время, без длительности', () => {
    const { time } = mapVacancyToCardShift(withDuration)

    expect(time).toContain('–')
    expect(time).not.toContain('(')
  })

  it('без времени длительность не подставляется', () => {
    expect(vacancyToShift(item({ duration: '8' })).time).toBe('')
  })
})

describe('mapping · название заведения', () => {
  it('берёт название из профиля заведения', () => {
    const shift = vacancyToShift(
      item({
        title: 'Нужен повар',
        user: {
          id: 2,
          name: 'Иван',
          restaurant_profile: { name: 'Ресторан Элит' },
        },
      })
    )

    expect(shift.restaurant).toBe('Ресторан Элит')
  })

  it('использует имя владельца как запасное название', () => {
    const shift = vacancyToShift(item({ user: { id: 2, name: 'Кафе «Весна»' } }))

    expect(shift.restaurant).toBe('Кафе «Весна»')
  })
})

describe('mapping · просьба о замене', () => {
  const employee = { id: 7, name: 'Анна', role: 'employee' } as const
  const restaurant = { id: 8, name: 'Веранда', role: 'restaurant' } as const

  it('разовая публикация сотрудника — просьба о замене', () => {
    expect(vacancyToShift(item({ user: employee })).isReplacementRequest).toBe(true)
  })

  it('разовая публикация заведения — обычная смена', () => {
    expect(vacancyToShift(item({ user: restaurant })).isReplacementRequest).toBe(false)
  })

  it('вакансия просьбой о замене не бывает', () => {
    expect(
      vacancyToShift(item({ user: employee, shift_type: 'vacancy' })).isReplacementRequest
    ).toBe(false)
  })

  it('без данных об авторе значок не ставится', () => {
    expect(vacancyToShift(item()).isReplacementRequest).toBe(false)
  })

  // `my_shifts` отдаёт публикации без `user`: автор — тот, кто смотрит список.
  it('своя публикация сотрудника из списка — просьба о замене', () => {
    expect(mapOwnerVacancyToCardShift(item(), { role: 'employee' }).isReplacementRequest).toBe(true)
  })

  it('своя публикация заведения из списка — обычная смена', () => {
    expect(mapOwnerVacancyToCardShift(item(), { role: 'restaurant' }).isReplacementRequest).toBe(
      false
    )
  })

  it('автор из ответа важнее переданного', () => {
    expect(
      mapOwnerVacancyToCardShift(item({ user: restaurant }), { role: 'employee' })
        .isReplacementRequest
    ).toBe(false)
  })
})

describe('mapping · фото автора своей публикации', () => {
  it('в ответе фото нет — берём переданное', () => {
    expect(mapOwnerVacancyToCardShift(item(), { photoUrl: 'https://cdn/me.jpg' }).photoUrl).toBe(
      'https://cdn/me.jpg'
    )
  })

  it('ничего не передано — фото нет', () => {
    expect(mapOwnerVacancyToCardShift(item()).photoUrl).toBeNull()
  })
})

describe('mapping · срок буста (поля только для владельца)', () => {
  const boosted = item({
    urgent: true,
    boosted_until: '2026-12-05T14:30:00+03:00',
    boost_duration_hours: 24,
  })

  it.each([
    ['лента и экран деталей', vacancyToShift],
    ['карточка «моя публикация»', mapOwnerVacancyToCardShift],
  ])('%s — срок и длительность буста доходят до карточки', (_name, map) => {
    expect(map(boosted)).toMatchObject({
      urgent: true,
      boostedUntil: '2026-12-05T14:30:00+03:00',
      boostDurationHours: 24,
    })
  })

  it('чужая публикация: полей нет — срока нет', () => {
    expect(vacancyToShift(item({ urgent: true }))).toMatchObject({
      urgent: true,
      boostedUntil: null,
      boostDurationHours: undefined,
    })
  })
})

// Полный результат обоих преобразований на одной публикации: фиксирует, какие поля
// у них общие, а какие намеренно различаются. Без времени начала — формат даты
// зависит от часового пояса машины и проверяется отдельно выше.
describe('mapping · полный результат', () => {
  const publication = item({
    id: 7,
    title: '  Нужен бармен  ',
    position: 'bartender',
    specializations: ['sommelier'],
    payment: 150,
    urgent: true,
    duration: '8',
    location: ['Минск, ул. Немига, 5'],
    active_applications_count: 3,
    can_apply: true,
    my_application: { id: 55, status: 'pending' },
    user: {
      id: 9,
      name: 'Веранда',
      role: 'restaurant',
      city: 'Минск',
      average_rating: 4.5,
      photo_url: 'https://example.com/a.jpg',
    },
  })

  it('vacancyToShift — лента и экран деталей', () => {
    expect(vacancyToShift(publication)).toMatchInlineSnapshot(`
      {
        "activeApplicationsCount": 3,
        "applicationId": 55,
        "applicationStatus": "pending",
        "boostDurationHours": undefined,
        "boostedUntil": null,
        "canApply": true,
        "city": "Минск",
        "currency": "BYN",
        "date": "",
        "dateKey": null,
        "distanceKm": null,
        "duration": "8 ч.",
        "id": 7,
        "isReplacementRequest": false,
        "location": [
          "ул. Немига, 5",
        ],
        "ownerId": 9,
        "pay": 150,
        "payPeriod": "shift",
        "photoUrl": "https://example.com/a.jpg",
        "position": "bartender",
        "rating": 4.5,
        "restaurant": "Веранда",
        "shiftType": "replacement",
        "specialization": "sommelier",
        "time": "",
        "title": "Нужен бармен",
        "urgent": true,
      }
    `)
  })

  it('mapVacancyToCardShift — карточки откликов и списка заведения', () => {
    expect(mapVacancyToCardShift(publication)).toMatchInlineSnapshot(`
      {
        "activeApplicationsCount": 3,
        "applicationId": 55,
        "applicationStatus": "pending",
        "boostDurationHours": undefined,
        "boostedUntil": null,
        "canApply": true,
        "city": "Минск",
        "currency": "BYN",
        "date": "",
        "dateKey": null,
        "distanceKm": null,
        "id": 7,
        "isReplacementRequest": false,
        "location": [
          "Минск, ул. Немига, 5",
        ],
        "ownerId": 9,
        "pay": 150,
        "payPeriod": "shift",
        "photoUrl": "https://example.com/a.jpg",
        "position": "bartender",
        "rating": 0,
        "restaurant": "Веранда",
        "shiftType": "replacement",
        "specialization": "sommelier",
        "time": "",
        "title": "Нужен бармен",
        "urgent": true,
      }
    `)
  })

  it('публикация без автора и без необязательных полей', () => {
    expect(vacancyToShift(item())).toMatchInlineSnapshot(`
      {
        "activeApplicationsCount": undefined,
        "applicationId": null,
        "applicationStatus": null,
        "boostDurationHours": undefined,
        "boostedUntil": null,
        "canApply": undefined,
        "city": null,
        "currency": "BYN",
        "date": "",
        "dateKey": null,
        "distanceKm": null,
        "duration": undefined,
        "id": 1,
        "isReplacementRequest": false,
        "location": [],
        "ownerId": null,
        "pay": 100,
        "payPeriod": "shift",
        "photoUrl": null,
        "position": "chef",
        "rating": 0,
        "restaurant": "—",
        "shiftType": "replacement",
        "specialization": null,
        "time": "",
        "title": null,
        "urgent": false,
      }
    `)
    expect(mapVacancyToCardShift(item())).toMatchInlineSnapshot(`
      {
        "activeApplicationsCount": 0,
        "applicationId": null,
        "applicationStatus": null,
        "boostDurationHours": undefined,
        "boostedUntil": null,
        "canApply": false,
        "city": null,
        "currency": "BYN",
        "date": "",
        "dateKey": null,
        "distanceKm": null,
        "id": 1,
        "isReplacementRequest": false,
        "location": undefined,
        "ownerId": null,
        "pay": 100,
        "payPeriod": "shift",
        "photoUrl": null,
        "position": "chef",
        "rating": 0,
        "restaurant": "Заведение",
        "shiftType": "replacement",
        "specialization": null,
        "time": "",
        "title": null,
        "urgent": false,
      }
    `)
  })
})
