/**
 * API подписок (Telegram Stars). Спецификация: Frontend/SUBSCRIPTIONS_API_SPEC.
 * Только supplier может оформлять PRO. `current` отдаёт действующий план, запись подписки
 * (если есть), состояние монетизации роли и usage бесплатных лимитов (null при полной монетизации).
 * Читать через `useMonetization` (`@/shared/lib/monetization/useMonetization`).
 */

import { api } from '@/shared/api/api'

export type SubscriptionStatus = 'active' | 'trial' | 'expired' | 'cancelled' | 'renewed'

export interface PlanFeatures {
  analytics?: boolean
  badge?: boolean
  priority?: boolean
  price_list?: boolean
  new_restaurant_notifications?: boolean
  restaurant_contacts?: boolean
}

export interface Plan {
  id?: number
  name: string
  role?: string
  subscription_price: number
  duration_days?: number | null
  features: PlanFeatures
  limits: Record<string, number>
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
  contact_reveals?: ContactRevealSummary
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
