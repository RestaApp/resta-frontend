import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAppSelector } from '@/store/hooks'
import { selectUserData } from '@/store/slices/userSlice'
import { useUserUpdate } from './useUserUpdate'
import { useGeolocation, getCityByCoordinates } from '@/shared/lib/hooks/useGeolocation'
import { requestTelegramContact, requestTelegramLocation } from '@/shared/utils/telegram'
import { formatPhoneInput, toE164, validatePhone } from '@/shared/utils/phone'
import { useGetUserQuery } from '@/services/api/usersApi'
import { setupTelegramBackButton } from '@/shared/utils/telegram'
import { triggerHapticFeedback } from '@/shared/utils/haptics'
import { useToast } from '@/shared/lib/hooks/useToast'
import type { UiRole } from '@/shared/types/roles.types'
import { firstLocation, sanitizeLocations } from '@/shared/utils/location'
import { getConfirmedSharedPhone, resolvePreferredPhone } from './telegramConfirmStep.utils'

interface UseTelegramConfirmStepProps {
  onContinue: () => void
  onBack: () => void
  selectedRole: UiRole | null
  /** Название заведения или компании. Здесь только проверяется — см. useRoleSelection. */
  businessName: string
}

const isBusinessRole = (role: UiRole | null): role is 'venue' | 'supplier' =>
  role === 'venue' || role === 'supplier'

export const useTelegramConfirmStep = ({
  onContinue,
  onBack,
  selectedRole,
  businessName,
}: UseTelegramConfirmStepProps) => {
  const { t } = useTranslation()
  const user = useAppSelector(selectUserData)
  const { updateUserWithData } = useUserUpdate()
  const { getLocation } = useGeolocation()
  const { showToast } = useToast()

  const [isRequestingPhone, setIsRequestingPhone] = useState(false)
  const [isRequestingLocation, setIsRequestingLocation] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [manualPhone, setManualPhone] = useState('')
  const [isPhoneShared, setIsPhoneShared] = useState(false)
  const [selectedCity, setSelectedCity] = useState('')
  const [editedName, setEditedName] = useState('')
  const [nameError, setNameError] = useState<string | null>(null)
  const [phoneError, setPhoneError] = useState<string | null>(null)
  const [cityError, setCityError] = useState<string | null>(null)
  const [address, setAddress] = useState('')
  const [addressError, setAddressError] = useState<string | null>(null)

  const isBusiness = isBusinessRole(selectedRole)

  const tgName =
    user?.full_name?.trim() || user?.name?.trim() || t('onboarding.telegram.fallbackName')
  // У заведения и поставщика имя профиля — это название: его спрашиваем отдельным обязательным
  // полем и именем из Telegram не заполняем. Здесь оно только проверяется, а сохраняется вместе
  // с ролью. Сотрудник правит своё имя в карточке, и оно сохраняется на этом шаге.
  const typedName = (isBusiness ? businessName : editedName).trim()
  const displayName = typedName || tgName
  const displayUsername = user?.username?.trim()
    ? `@${user.username.trim().replace(/^@/, '')}`
    : t('onboarding.telegram.noUsername')
  const phoneFromProfile = user?.phone?.trim() || ''
  const cityFromProfile = user?.city?.trim() || ''
  const addressFromProfile = firstLocation(user?.location) ?? ''
  const userId = user?.id

  const resolvedPhone = resolvePreferredPhone({ manualPhone, phoneFromProfile })
  const isPhoneValid = useMemo(() => validatePhone(resolvedPhone).valid, [resolvedPhone])
  const isPhoneFilled = isPhoneValid || isPhoneShared

  const { refetch: refetchUser } = useGetUserQuery(userId ?? 0, {
    skip: !userId,
  })

  useEffect(() => {
    if (manualPhone || !phoneFromProfile) return
    setManualPhone(formatPhoneInput(phoneFromProfile))
  }, [manualPhone, phoneFromProfile])

  useEffect(() => {
    if (selectedCity || !cityFromProfile) return
    setSelectedCity(cityFromProfile)
  }, [cityFromProfile, selectedCity])

  useEffect(() => {
    if (address || !addressFromProfile) return
    setAddress(addressFromProfile)
  }, [address, addressFromProfile])

  const onBackRef = useRef(onBack)
  useLayoutEffect(() => {
    onBackRef.current = onBack
  })
  const stableBack = useCallback(() => onBackRef.current(), [])

  useEffect(() => {
    return setupTelegramBackButton(stableBack)
  }, [stableBack])

  const handlePhoneShare = useCallback(async () => {
    if (isRequestingPhone) return
    setIsRequestingPhone(true)
    try {
      const shared = await requestTelegramContact()
      if (shared) {
        let confirmedPhone: string | null = null
        if (userId) {
          const result = await refetchUser()
          if (result && 'data' in result && result.data?.data?.phone) {
            confirmedPhone = getConfirmedSharedPhone(result.data.data.phone)
          }
        }
        if (!confirmedPhone) {
          setIsPhoneShared(false)
          setPhoneError(
            t('onboarding.telegram.phoneShareMissing', {
              defaultValue:
                'Номер из Telegram не подтвердился. Введите его вручную или попробуйте снова.',
            })
          )
          triggerHapticFeedback('warning')
          return
        }

        setIsPhoneShared(true)
        setManualPhone(confirmedPhone)
        setPhoneError(null)
        triggerHapticFeedback('success')
      } else {
        triggerHapticFeedback('warning')
      }
    } finally {
      setIsRequestingPhone(false)
    }
  }, [isRequestingPhone, refetchUser, t, userId])

  const handleLocationShare = useCallback(async () => {
    if (isRequestingLocation) return
    setIsRequestingLocation(true)
    try {
      const telegramLocation = await requestTelegramLocation()
      let city: string | null = null

      if (telegramLocation) {
        city = await getCityByCoordinates(telegramLocation.latitude, telegramLocation.longitude)
      }

      if (!city) {
        city = await getLocation()
      }

      if (!city) {
        triggerHapticFeedback('warning')
        return
      }
      setSelectedCity(city)
      setCityError(null)

      await updateUserWithData(
        { user: { city } },
        () => triggerHapticFeedback('success'),
        () => triggerHapticFeedback('error')
      )
    } finally {
      setIsRequestingLocation(false)
    }
  }, [getLocation, isRequestingLocation, updateUserWithData])

  const handleContinue = useCallback(async () => {
    if (isBusiness && !typedName) {
      setNameError(t('validation.requiredField'))
      triggerHapticFeedback('warning')
      return
    }
    setNameError(null)

    if (!isPhoneShared) {
      const phoneValidation = validatePhone(resolvedPhone)
      if (!phoneValidation.valid) {
        setPhoneError(phoneValidation.message ?? t('phone.invalidFormat'))
        triggerHapticFeedback('warning')
        return
      }
    }
    setPhoneError(null)

    const finalCity = selectedCity.trim() || cityFromProfile
    if (!finalCity) {
      setCityError(t('validation.requiredField'))
      triggerHapticFeedback('warning')
      return
    }
    setCityError(null)

    const finalAddress = address.trim() || addressFromProfile
    if (isBusiness && !finalAddress) {
      setAddressError(t('validation.requiredField'))
      triggerHapticFeedback('warning')
      return
    }
    setAddressError(null)

    setIsSaving(true)
    try {
      const nameChanged = !isBusiness && typedName.length > 0 && typedName !== tgName
      const sanitizedLocation = isBusiness ? sanitizeLocations([finalAddress]) : undefined
      await updateUserWithData(
        {
          user: {
            ...(isPhoneShared ? {} : { phone: toE164(resolvedPhone) }),
            city: finalCity,
            ...(sanitizedLocation ? { location: sanitizedLocation } : {}),
            ...(nameChanged ? { name: typedName } : {}),
          },
        },
        () => {
          triggerHapticFeedback('success')
          onContinue()
        },
        ({ invalidFields }) => {
          // На этом шаге сервер проверяет формат телефона и город по справочнику; адрес он
          // потребует только вместе с ролью, на последнем шаге.
          if (invalidFields.includes('phone')) setPhoneError(t('phone.invalidFormat'))
          if (invalidFields.includes('city')) setCityError(t('selectCityFromList'))

          // Всё, что не легло под поле (сбой сети, отказ без поля), — в уведомление, а не под телефон.
          // Уведомление вибрирует само; без него вибрацию даём здесь.
          const withoutInput = invalidFields.filter(field => field !== 'phone' && field !== 'city')
          const isShownUnderInput = withoutInput.length < invalidFields.length
          if (!isShownUnderInput || withoutInput.length > 0) {
            showToast(t('saveErrorRetry'), 'error')
          } else {
            triggerHapticFeedback('error')
          }
        }
      )
    } finally {
      setIsSaving(false)
    }
  }, [
    address,
    addressFromProfile,
    cityFromProfile,
    isBusiness,
    isPhoneShared,
    onContinue,
    resolvedPhone,
    selectedCity,
    showToast,
    t,
    tgName,
    typedName,
    updateUserWithData,
  ])

  return {
    displayName,
    editedName,
    setEditedName,
    displayUsername,
    manualPhone,
    selectedCity,
    address,
    isBusiness,
    nameError,
    phoneError,
    cityError,
    addressError,
    isPhoneFilled,
    isPhoneShared,
    isRequestingPhone,
    isRequestingLocation,
    isSaving,
    handlePhoneShare,
    handleLocationShare,
    handleContinue,
    setManualPhone,
    setSelectedCity,
    setAddress,
    setNameError,
    setPhoneError,
    setCityError,
    setAddressError,
  }
}
