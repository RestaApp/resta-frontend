import {
  useGetCurrentSubscriptionQuery,
  type Plan,
  type PlanFeatures,
} from '@/services/api/subscriptionsApi'

interface UseMonetizationOptions {
  /** Не запрашивать состояние (например, пока неизвестно, нужен ли блок). */
  skip?: boolean
}

/**
 * Состояние монетизации текущего пользователя — только с бэкенда
 * (GET /subscriptions/current, см. Frontend/SUBSCRIPTIONS_API_SPEC). Своего флага у фронта нет:
 *  • `enabled` — полная монетизация для роли пользователя (показывать ли предложения оплаты);
 *  • `plan` — действующий план: по `plan.features` рисуются замки на фичах;
 *  • `usage` — бесплатные лимиты месяца (null в фазе полной монетизации).
 *
 * Безопасное умолчание: пока ответа нет или запрос упал — `enabled: false`, `plan`/`usage`: null,
 * то есть платный UI скрыт и замков нет. Кэш RTK Query общий для всех потребителей.
 */
export const useMonetization = ({ skip = false }: UseMonetizationOptions = {}) => {
  const { data, isLoading, refetch } = useGetCurrentSubscriptionQuery(undefined, { skip })
  const current = data?.data

  return {
    enabled: current?.monetization_enabled === true,
    plan: current?.plan ?? null,
    subscription: current?.subscription ?? null,
    usage: current?.usage ?? null,
    isLoading,
    refetch,
  }
}

/**
 * Закрыта ли фича действующим планом. Пока план не загружен — не закрыта:
 * замок рисуем только по фактическому ответу бэкенда.
 */
export const isPlanFeatureLocked = (plan: Plan | null, feature: keyof PlanFeatures): boolean =>
  plan != null && plan.features[feature] !== true
