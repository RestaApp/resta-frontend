/**
 * Состояние монетизации (включена ли, что доступно) фронт не хранит — оно приходит с бэкенда,
 * см. `@/shared/lib/monetization/useMonetization`. Здесь только константы плана.
 */

/** PRO-план поставщика. В спеках нет list-plans эндпоинта — значения из MONETIZATION.md. */
export const SUPPLIER_PRO_PLAN = {
  planName: 'supplier_pro',
  /**
   * Фолбэк-цена в Telegram Stars/мес. Источник истины — `plan.subscription_price`
   * из GET /subscriptions/current; константа используется, пока ответ не пришёл.
   */
  priceStars: 750,
} as const
