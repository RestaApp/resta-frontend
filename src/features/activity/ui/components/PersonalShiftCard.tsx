import { useCallback } from 'react'
import type { VacancyApiItem } from '@/services/api/shiftsApi'
import { mapOwnerVacancyToCardShift } from '@/shared/shifts/mapping'
import { mapRoleFromApi } from '@/shared/utils/roles'
import { getUserPhotoUrl } from '@/shared/utils/userFieldNormalizers'
import { useAppSelector } from '@/store/hooks'
import { selectUserData } from '@/store/slices/userSlice'
import { VacancyCardWithDetails } from './VacancyCardWithDetails'

interface PersonalShiftCardProps {
  shift: VacancyApiItem
}

export const PersonalShiftCard = ({ shift }: PersonalShiftCardProps) => {
  const userData = useAppSelector(selectUserData)
  const photoUrl = getUserPhotoUrl(userData ?? {})
  const role = mapRoleFromApi(userData?.role)

  const mapToShift = useCallback(
    (vacancy: VacancyApiItem) => mapOwnerVacancyToCardShift(vacancy, { photoUrl, role }),
    [photoUrl, role]
  )

  return (
    <VacancyCardWithDetails
      vacancy={shift}
      mapToShift={mapToShift}
      detailsProps={{
        applicationId: null,
        onApply: async () => {},
        isApplied: false,
        onCancel: async () => {},
        isLoading: false,
      }}
    />
  )
}
