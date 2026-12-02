import { useAppSelector } from '@/store/hooks'
import { selectUserData } from '@/store/slices/userSlice'
import { mapRoleFromApi } from '@/shared/utils/roles'
import { useMonetization } from '@/shared/lib/monetization/useMonetization'

const ACTIVE_STATUSES = new Set(['active', 'trial', 'renewed'])

/**
 * Действующий план/подписка поставщика. Запрос только для роли supplier.
 * `isPro` — оплаченный или trial PRO: определяется по записи подписки, а не по имени плана
 * (до включения монетизации план `supplier_pro` действует у всех поставщиков без подписки).
 */
export const useSupplierSubscription = () => {
  const userData = useAppSelector(selectUserData)
  const isSupplier = userData?.role ? mapRoleFromApi(userData.role) === 'supplier' : false

  const { enabled, plan, subscription, isLoading, refetch } = useMonetization({
    skip: !isSupplier,
  })
  const isPro = subscription ? ACTIVE_STATUSES.has(subscription.status) : false

  return { isSupplier, plan, subscription, isPro, monetizationEnabled: enabled, isLoading, refetch }
}
