import { describe, expect, it } from 'vitest'
import type { TFunction } from 'i18next'
import { mapRestaurantUsersToItems, mapSupplierUsersToItems } from './mappers'
import type { RestaurantApiUser, SupplierApiUser } from './types'

const t = ((key: string) => key) as unknown as TFunction
const label = (value: string) => value

const supplierUser = (overrides: Partial<SupplierApiUser>) =>
  ({
    id: 12,
    full_name: 'Свежая Рыба',
    supplier_profile: { supplier_category: 'products', supplier_types: ['fish'] },
    ...overrides,
  }) as SupplierApiUser

describe('mapSupplierUsersToItems — значок PRO', () => {
  it('сервер отдал pro_badge: true — у карточки значок есть', () => {
    const cards = mapSupplierUsersToItems([supplierUser({ pro_badge: true })], t, label)

    expect(cards.map(card => card.proBadge)).toEqual([true])
  })

  it('сервер отдал pro_badge: false или не отдал поле — значка нет', () => {
    const cards = mapSupplierUsersToItems(
      [supplierUser({ pro_badge: false }), supplierUser({ id: 13 })],
      t,
      label
    )

    expect(cards.map(card => card.proBadge)).toEqual([false, false])
  })
})

describe('mapRestaurantUsersToItems — значок PRO', () => {
  it('у заведения значка нет', () => {
    const restaurant = { id: 1, full_name: 'Ресторан Веранда' } as RestaurantApiUser

    const cards = mapRestaurantUsersToItems([restaurant], t, label)

    expect(cards.map(card => card.proBadge)).toEqual([false])
  })
})
