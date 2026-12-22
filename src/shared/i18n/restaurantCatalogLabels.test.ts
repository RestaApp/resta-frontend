import { describe, expect, it } from 'vitest'
import ru from './locales/ru.json'
import en from './locales/en.json'

/**
 * Копия `RESTAURANT_FORMATS` и `CUISINE_TYPES` из бэкенда (`app/lib/role_catalog.rb`).
 * Профиль заведения и фильтр каталога заведений показывают справочник целиком, поэтому
 * у каждого кода должна быть подпись: код без подписи выводится как есть («Home style»).
 * При изменении справочника на бэке обновить списки здесь и подписи в локалях.
 */
const BACKEND_RESTAURANT_FORMATS = [
  'full_service',
  'cafe',
  'bistro',
  'fast_food',
  'sushi_bar',
  'bar',
  'pizzeria',
  'bakery',
  'food_truck',
  'catering',
  'gastromarket',
  'club',
  'canteen',
]

const BACKEND_CUISINE_TYPES = [
  'european',
  'italian',
  'japanese',
  'chinese',
  'thai',
  'indian',
  'mexican',
  'american',
  'french',
  'mediterranean',
  'pan_asian',
  'home_style',
  'vegetarian',
  'vegan',
  'fusion',
  'seafood',
  'steakhouse',
  'barbecue',
]

describe('подписи справочников заведения', () => {
  it.each(BACKEND_RESTAURANT_FORMATS)('формат %s подписан по-русски и по-английски', code => {
    expect(ru.labels.restaurantFormat).toHaveProperty(code)
    expect(en.labels.restaurantFormat).toHaveProperty(code)
  })

  it.each(BACKEND_CUISINE_TYPES)('кухня %s подписана по-русски и по-английски', code => {
    expect(ru.labels.cuisineType).toHaveProperty(code)
    expect(en.labels.cuisineType).toHaveProperty(code)
  })

  it('кухни, которые раньше выводились кодом, подписаны', () => {
    expect(ru.labels.cuisineType.home_style).toBe('Домашняя')
    expect(ru.labels.cuisineType.barbecue).toBe('Барбекю')
    expect(en.labels.cuisineType.home_style).toBe('Home-style')
    expect(en.labels.cuisineType.barbecue).toBe('Barbecue')
  })
})
