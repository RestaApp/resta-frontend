/**
 * API подписок (Telegram Stars). Спецификация: Frontend/SUBSCRIPTIONS_API_SPEC.
 * Только supplier может оформлять PRO. `current` отдаёт действующий план, запись подписки
 * (если есть), состояние монетизации роли и usage бесплатных лимитов (null при полной монетизации).
 * Читать через `useMonetization` (`@/shared/lib/monetization/useMonetization`).
 */

import { api } from '@/shared/api/api'
import type { ContactRevealPurchaseType } from '@/shared/lib/monetization/paymentRequired'

export type SubscriptionStatus = 'active' | 'trial' | 'expired' | 'cancelled' | 'renewed'

export interface PlanFeatures {
  analytics?: boolean
  badge?: boolean
  priority?: boolean
  price_list?: boolean
  new_restaurant_notifications?: boolean
  restaurant_contacts?: boolean
}

/**
 * Действующий план: имя и доступ к фичам. Цены и сроки — в `terms`, бесплатные лимиты —
 * в `usage`: сырые настройки плана бэкенд не отдаёт.
 */
export interface Plan {
  name: string
  features: PlanFeatures
}

/** Условия буста. Срок — только для типов публикаций, которые роль публикует. */
export interface BoostTerms {
  /** Цена в Stars; null — в плане не задана, покупка недоступна. */
  price: number | null
  duration_hours: { replacement?: number; vacancy?: number }
}

export interface ContactRevealPackageOffer {
  purchase_type: ContactRevealPurchaseType
  quantity: number
  price: number
}

/** Платный план роли — тот, что покупают (не действующий `plan`). */
export interface ProTerms {
  plan_name: string
  price: number
}

/**
 * Действующие условия монетизации для роли и фазы пользователя: всё, что интерфейс
 * показывает числом. Раздела нет — роли это не предлагается. Копий этих значений и правил
 * их расчёта на фронте нет: цены и лимиты меняются на бэкенде без релиза фронта.
 */
export interface MonetizationTerms {
  boost?: BoostTerms
  contact_reveal_packages?: ContactRevealPackageOffer[]
  pro?: ProTerms
}

export interface SubscriptionRecord {
  id: number
  status: SubscriptionStatus
  purchased_at: string
  expires_at: string | null
  days_remaining: number | null
}

export interface UsageEntry {
  used: number
  limit: number
  remaining: number
}

export type Usage = Record<string, UsageEntry>

export interface CurrentSubscriptionData {
  subscription: SubscriptionRecord | null
  /**
   * Действующий план — тот, по которому бэкенд считает фичи и лимиты. До включения
   * монетизации у поставщика это `supplier_pro` при `subscription: null` (план без подписки),
   * поэтому «оплаченный PRO» определяется только по `subscription`, не по имени плана.
   */
  plan: Plan
  /** Полная монетизация для роли текущего пользователя (флаги на бэкенде раздельные по ролям). */
  monetization_enabled: boolean
  usage: Usage | null
  /** Есть всегда; необязательны только разделы внутри. */
  terms: MonetizationTerms
  /** Остаток оплаченных открытий контактов; null — роли они не продаются (всем, кроме заведений). */
  contact_reveals: ContactRevealSummary | null
}

export interface ContactRevealSummary {
  reveals_remaining: number
  expires_at: string | null
}

export interface CurrentSubscriptionResponse {
  success: boolean
  data: CurrentSubscriptionData
}

export interface SubscriptionCheckoutResponse {
  success: boolean
  data: { invoice_url: string }
}

export const subscriptionsApi = api.injectEndpoints({
  endpoints: builder => ({
    getCurrentSubscription: builder.query<CurrentSubscriptionResponse, void>({
      query: () => ({
        url: '/api/v1/subscriptions/current',
        method: 'GET',
      }),
      providesTags: ['Subscription'],
    }),

    subscriptionCheckout: builder.mutation<SubscriptionCheckoutResponse, { plan_name: string }>({
      query: body => ({
        url: '/api/v1/subscriptions/checkout',
        method: 'POST',
        body,
      }),
    }),
  }),
})

export const {
  useGetCurrentSubscriptionQuery,
  useLazyGetCurrentSubscriptionQuery,
  useSubscriptionCheckoutMutation,
} = subscriptionsApi
