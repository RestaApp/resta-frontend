import { getRoleCategory, type RoleCategory } from '@/shared/types/roles.types'
import { mapRoleFromApi } from '@/shared/utils/roles'
import { useAppSelector } from '@/store/hooks'
import { selectUserData } from '@/store/slices/userSlice'

/** Категория роли текущего пользователя: сотрудник, заведение или поставщик. */
export const useRoleCategory = (): RoleCategory =>
  getRoleCategory(mapRoleFromApi(useAppSelector(selectUserData)?.role))
