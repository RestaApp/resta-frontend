import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useUpdateUser } from '@/shared/lib/hooks/useUsers'
import { useUserProfile } from '@/shared/lib/hooks/useUserProfile'
import { useToast } from '@/shared/lib/hooks/useToast'
import { useCities } from '@/shared/lib/hooks/useCities'
import { mapRoleFromApi } from '@/shared/utils/roles'
import type { ApiRole } from '@/shared/types/roles.types'
import type { ProfileFormData } from '../utils/buildUpdateUserRequest'
import { businessHoursRecordToFormValue } from '../utils/businessHoursForm'
import { formatPhoneInput } from '@/shared/utils/phone'
import { useGetSupplierTypesQuery } from '@/services/api/rolesApi'
import { toLocationArray } from '@/shared/utils/location'
import {
  getSupplierCategory,
  getSupplierProfile,
  getSupplierTypes,
} from '@/shared/utils/supplierProfile'
import { calculateExperienceYears, mapApiWorkHistoryToForm } from '@/shared/utils/workHistory'
import { useUserSpecializations } from '@/shared/lib/hooks/useUserSpecializations'
import { useUserPositions } from '@/shared/lib/hooks/useUserPositions'
import { useEditProfileFormController, type EditProfileStep } from './useEditProfileFormController'

export const useEditProfileModel = (
  open: boolean,
  onSuccess?: () => void,
  initialStep: EditProfileStep | null = null
) => {
  const { t } = useTranslation()
  const { userProfile } = useUserProfile({ forceRefetch: open })
  const { updateUser, isLoading } = useUpdateUser()
  const { showToast } = useToast()
  const { cities, isLoading: isCitiesLoading } = useCities({ enabled: open })

  // Определяем роль
  const apiRole = useMemo<ApiRole | null>(() => {
    const roleValue = userProfile?.role
    if (!roleValue) return null
    return mapRoleFromApi(roleValue)
  }, [userProfile?.role])

  const supplierCategory = useMemo(() => {
    if (apiRole !== 'supplier') return null
    return getSupplierCategory(getSupplierProfile(userProfile))
  }, [apiRole, userProfile])

  const {
    data: supplierTypesResponse,
    isLoading: isSupplierTypesLoading,
    isFetching: isSupplierTypesFetching,
  } = useGetSupplierTypesQuery(supplierCategory ?? '', {
    skip: !open || apiRole !== 'supplier' || !supplierCategory,
  })

  const supplierTypeOptions = supplierTypesResponse?.data ?? []

  const baseFormData = useMemo<ProfileFormData>(() => {
    if (!userProfile) {
      return {
        name: '',
        lastName: '',
        bio: '',
        city: '',
        location: [],
        email: '',
        phone: '',
        website: '',
        businessHours: '',
        position: '',
        experienceYears: '',
        openToWork: false,
        skills: '',
        specializations: [],
        workHistory: [],
        restaurantFormat: '',
        cuisineTypes: [],
        supplierCategory: '',
        supplierTypes: [],
        deliveryAvailable: false,
        priceListUrl: '',
      }
    }

    const ep = userProfile.employee_profile
    const supplierProfile = getSupplierProfile(userProfile)
    return {
      name:
        apiRole === 'restaurant'
          ? userProfile.restaurant_profile?.name?.trim() || userProfile.name || ''
          : userProfile.name || '',
      lastName: userProfile.last_name || '',
      bio: userProfile.bio || '',
      city: userProfile.city ?? '',
      location: toLocationArray(userProfile.location),
      email: userProfile.email || '',
      phone: formatPhoneInput(userProfile.phone || '') || userProfile.phone || '',
      website: userProfile.website?.trim() || '',
      businessHours: businessHoursRecordToFormValue(userProfile.business_hours),
      position: apiRole === 'employee' ? (ep?.position ?? userProfile.position ?? '').trim() : '',
      experienceYears:
        apiRole === 'employee' && ep
          ? typeof ep.experience_years === 'number'
            ? ep.experience_years
            : ''
          : '',
      openToWork: apiRole === 'employee' && ep ? ep.open_to_work || false : false,
      skills: apiRole === 'employee' && ep?.skills ? ep.skills.join(', ') : '',
      specializations:
        apiRole === 'employee'
          ? Array.from(
              new Set(
                (ep?.specializations?.length
                  ? ep.specializations
                  : [userProfile.specialization]
                ).filter((value): value is string => Boolean(value))
              )
            )
          : [],
      workHistory: apiRole === 'employee' ? mapApiWorkHistoryToForm(userProfile.work_history) : [],
      restaurantFormat:
        apiRole === 'restaurant' ? (userProfile.restaurant_profile?.restaurant_format ?? '') : '',
      cuisineTypes:
        apiRole === 'restaurant' ? (userProfile.restaurant_profile?.cuisine_types ?? []) : [],
      supplierCategory: supplierProfile?.supplier_category ?? '',
      supplierTypes: getSupplierTypes(supplierProfile),
      deliveryAvailable:
        apiRole === 'supplier' ? (supplierProfile?.delivery_available ?? false) : false,
      priceListUrl: apiRole === 'supplier' ? (supplierProfile?.price_list_url ?? '') : '',
    }
  }, [apiRole, userProfile])

  const { positions, isLoading: isPositionsLoading } = useUserPositions({
    enabled: open && apiRole === 'employee',
  })

  const {
    formData,
    step,
    totalSteps,
    showCityWarning,
    setShowCityWarning,
    fieldErrors,
    handleNext,
    handleBack,
    handleSave,
    updateField,
    handleSaveWithoutCity,
    resetForm,
    openForm,
  } = useEditProfileFormController({
    apiRole,
    userId: userProfile?.id,
    baseFormData,
    cities,
    initialStep,
    onSuccess,
    updateUser,
    showToast,
    t,
  })

  const activePosition =
    apiRole === 'employee' ? formData.position || baseFormData.position || null : null

  const { specializations: specializationOptions, isLoading: isSpecializationsLoading } =
    useUserSpecializations({
      position: activePosition,
      enabled: open && apiRole === 'employee' && Boolean(activePosition),
    })
  const calculatedExperienceYears = calculateExperienceYears(formData.workHistory)
  const experienceYearsForSlider =
    calculatedExperienceYears ??
    (typeof formData.experienceYears === 'number' ? formData.experienceYears : 0)

  return {
    userProfile,
    apiRole,
    formData,
    cities,
    isCitiesLoading,
    isLoading,
    positions,
    isPositionsLoading,
    specializationOptions,
    isSpecializationsLoading,
    supplierTypeOptions,
    isSupplierTypesLoading: isSupplierTypesLoading || isSupplierTypesFetching,
    supplierCategory,
    experienceYearsForSlider,
    isExperienceCalculated: calculatedExperienceYears !== null,
    step,
    totalSteps,
    handleNext,
    handleBack,
    handleSave,
    updateField,
    showCityWarning,
    setShowCityWarning,
    fieldErrors,
    handleSaveWithoutCity,
    resetForm,
    openForm,
  }
}
