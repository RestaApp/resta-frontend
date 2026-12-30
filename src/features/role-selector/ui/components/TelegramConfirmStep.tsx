import { memo, useState, createElement, useRef, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Lock, MapPin, Pencil, Shield, Star, Store } from 'lucide-react'
import { ICON_SM_CLASS } from '@/shared/constants/role-icons'
import { Input } from '@/components/ui/input'
import { CityAutocompleteField } from '@/components/ui/city-autocomplete-field'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { OnboardingSection, OnboardingStepLayout } from './OnboardingStepLayout'
import { useAppSelector } from '@/store/hooks'
import { selectUserData } from '@/store/slices/userSlice'
import { useTelegramConfirmStep } from '../../model/useTelegramConfirmStep'
import { formatPhoneInput } from '@/shared/utils/phone'
import type { UiRole } from '@/shared/types/roles.types'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { AVATAR_SHAPE_CLASS } from '@/components/ui/avatar-styles'
import { BLOCK_TITLE_CLASS } from '@/components/ui/ui-patterns'
import { cn } from '@/shared/utils/cn'
import { OnboardingBottomCta, ONBOARDING_BOTTOM_CTA_SPACE } from './OnboardingBottomCta'
import { LegalConsentCheckbox } from '@/shared/ui/legal/LegalConsentCheckbox'
import { PrivacyPolicyPage } from '@/shared/ui/legal/PrivacyPolicyPage'
import { TermsOfServicePage } from '@/shared/ui/legal/TermsOfServicePage'
import { LegalRegistrationOverlay } from '@/shared/ui/legal/LegalRegistrationOverlay'
import { triggerHapticFeedback } from '@/shared/utils/haptics'
import { USER_NAME_MAX_LENGTH } from '@/shared/utils/userDisplayName'
import { useScrollToRefWhen } from '@/shared/lib/hooks/useScrollToRefWhen'

interface TelegramConfirmStepProps {
  onContinue: () => void
  onBack: () => void
  selectedRole: UiRole | null
  /** Название заведения или компании: хранит родитель, на сервер оно уходит вместе с ролью. */
  businessName: string
  onBusinessNameChange: (name: string) => void
}

type LegalOverlay = 'none' | 'privacy' | 'terms'
type CopyRole = 'employee' | 'venue' | 'supplier'

const INPUT_ROW_CLASS =
  'flex h-11 items-center gap-2 rounded-md border border-border bg-input-background px-3 text-sm'

const COPY_ROLE_ICONS = {
  employee: Shield,
  venue: Store,
  supplier: Star,
} as const

export const TelegramConfirmStep = memo(function TelegramConfirmStep({
  onContinue,
  onBack,
  selectedRole,
  businessName,
  onBusinessNameChange,
}: TelegramConfirmStepProps) {
  const { t } = useTranslation()
  const user = useAppSelector(selectUserData)
  const copyRole: CopyRole =
    selectedRole === 'venue' || selectedRole === 'supplier' ? selectedRole : 'employee'
  const [isEditingName, setIsEditingName] = useState(false)
  const [legalConsent, setLegalConsent] = useState(false)
  const [consentError, setConsentError] = useState(false)
  const [legalOverlay, setLegalOverlay] = useState<LegalOverlay>('none')
  const consentRef = useRef<HTMLDivElement>(null)
  const nameSectionRef = useRef<HTMLElement>(null)
  const phoneSectionRef = useRef<HTMLElement>(null)
  const citySectionRef = useRef<HTMLElement>(null)
  const addressSectionRef = useRef<HTMLElement>(null)

  const scrollToConsent = useCallback(() => {
    setTimeout(() => {
      consentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 0)
  }, [])
  const {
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
  } = useTelegramConfirmStep({ onContinue, onBack, selectedRole, businessName })

  // Кнопка «Далее» внизу, поля выше: ошибку под полем не видно, пока к нему не прокрутить.
  useScrollToRefWhen(Boolean(nameError), nameSectionRef, 'center')
  useScrollToRefWhen(Boolean(phoneError), phoneSectionRef, 'center')
  useScrollToRefWhen(Boolean(cityError), citySectionRef, 'center')
  useScrollToRefWhen(Boolean(addressError), addressSectionRef, 'center')

  return (
    <OnboardingStepLayout
      currentStep={2}
      totalSteps={3}
      stepNameKey="onboarding.stepNames.contacts"
      title={t('onboarding.telegram.title')}
      subtitle={t(`onboarding.telegram.copy.${copyRole}.subtitle`)}
      bottomSpace={ONBOARDING_BOTTOM_CTA_SPACE}
    >
      <Card className="flex flex-col gap-2 text-center" padding="md">
        <Avatar className={cn(AVATAR_SHAPE_CLASS, 'mx-auto h-14 w-14')}>
          <AvatarImage src={user?.photo_url} alt={displayName} />
          <AvatarFallback
            className={cn(
              AVATAR_SHAPE_CLASS,
              'bg-[image:var(--gradient-primary)] text-lg font-extrabold text-white'
            )}
          >
            {displayName.charAt(0).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        {isBusiness ? (
          <div className={cn(BLOCK_TITLE_CLASS, 'mx-auto max-w-full break-words')}>
            {displayName}
          </div>
        ) : isEditingName ? (
          <Input
            autoFocus
            value={editedName}
            onChange={e => setEditedName(e.target.value)}
            maxLength={USER_NAME_MAX_LENGTH}
            onBlur={() => setIsEditingName(false)}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === 'Escape') setIsEditingName(false)
            }}
            className={cn(BLOCK_TITLE_CLASS, 'mx-auto h-8 max-w-60 text-center')}
            aria-label={t('onboarding.telegram.editName', { defaultValue: 'Имя' })}
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              // Засеиваем поле текущим именем, чтобы редактировать/очищать его
              // свободно (без этого value={editedName} стартовал бы пустым).
              setEditedName(prev => prev || displayName)
              setIsEditingName(true)
            }}
            className={cn(BLOCK_TITLE_CLASS, 'mx-auto inline-flex max-w-full items-center gap-1')}
            aria-label={t('onboarding.telegram.editName', { defaultValue: 'Имя' })}
          >
            <span className="min-w-0 break-words">{displayName}</span>
            <Pencil className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden />
          </button>
        )}
        <div className="text-sm text-muted-foreground">{displayUsername}</div>
        <div className="text-xs text-success">{t('onboarding.telegram.connected')}</div>
      </Card>

      {isBusiness ? (
        <OnboardingSection
          label={t(`onboarding.telegram.copy.${copyRole}.nameLabel`)}
          sectionRef={nameSectionRef}
        >
          <div className={INPUT_ROW_CLASS}>
            <Input
              variant="inline"
              value={businessName}
              onChange={e => {
                onBusinessNameChange(e.target.value)
                setNameError(null)
              }}
              placeholder={t(`onboarding.telegram.copy.${copyRole}.namePlaceholder`)}
              maxLength={USER_NAME_MAX_LENGTH}
              aria-label={t(`onboarding.telegram.copy.${copyRole}.nameLabel`)}
            />
          </div>
          <p className="text-xs leading-snug text-muted-foreground">
            {t(`onboarding.telegram.copy.${copyRole}.nameHint`)}
          </p>
          {nameError ? <p className="text-xs text-destructive">{nameError}</p> : null}
        </OnboardingSection>
      ) : null}

      <OnboardingSection
        label={t('onboarding.telegram.phoneRequiredLabel')}
        sectionRef={phoneSectionRef}
      >
        <div className={INPUT_ROW_CLASS}>
          <Input
            variant="inline"
            type="tel"
            inputMode="tel"
            value={manualPhone}
            onChange={e => {
              // Не форматируем на каждый символ — живой formatPhoneInput вставлял
              // «+375»/дефисы и дёргал каретку (ощущение «ввод по одному символу»).
              // Красивый вид наводим на blur; validate/toE164 работают по сырым цифрам.
              setManualPhone(e.target.value)
              setPhoneError(null)
            }}
            onBlur={() => setManualPhone(formatPhoneInput(manualPhone))}
            placeholder={t('phone.placeholderExample')}
          />
          {isPhoneShared ? (
            <div className="flex shrink-0 items-center gap-1" aria-hidden>
              <Badge variant="ok">{t('onboarding.telegram.imported')}</Badge>
              <Check className="h-4 w-4 text-success" strokeWidth={2.5} />
            </div>
          ) : isPhoneFilled ? (
            <Check className="h-4 w-4 shrink-0 text-success" strokeWidth={2.5} aria-hidden />
          ) : (
            <button
              type="button"
              onClick={handlePhoneShare}
              className="shrink-0 whitespace-nowrap text-sm font-semibold leading-none text-primary disabled:opacity-60"
              disabled={isRequestingPhone}
            >
              {t('onboarding.telegram.share')}
            </button>
          )}
        </div>
        <p className="flex items-start gap-1.5 text-xs leading-snug text-muted-foreground">
          <Lock className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
          {t(`onboarding.telegram.copy.${copyRole}.phoneHint`)}
        </p>
        {phoneError ? <p className="text-xs text-destructive">{phoneError}</p> : null}
      </OnboardingSection>

      <OnboardingSection label={t('onboarding.telegram.cityLabel')} sectionRef={citySectionRef}>
        <div className="w-full">
          <CityAutocompleteField
            value={selectedCity}
            onChange={value => {
              setSelectedCity(value)
              setCityError(null)
            }}
            onLocationRequest={handleLocationShare}
            isLocationLoading={isRequestingLocation}
            error={cityError ?? undefined}
            hideLabel
          />
        </div>
      </OnboardingSection>

      {isBusiness ? (
        <OnboardingSection
          label={
            copyRole === 'venue'
              ? t('onboarding.telegram.venueAddressLabel')
              : t('onboarding.telegram.addressLabel')
          }
          sectionRef={addressSectionRef}
        >
          <div className={INPUT_ROW_CLASS}>
            <MapPin className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            <Input
              variant="inline"
              value={address}
              onChange={e => {
                setAddress(e.target.value)
                setAddressError(null)
              }}
              placeholder={t('profile.form.singleAddressPlaceholder')}
            />
          </div>
          {addressError ? <p className="text-xs text-destructive">{addressError}</p> : null}
        </OnboardingSection>
      ) : null}

      <div role="note" className="rounded-lg border border-primary/40 bg-card px-3 py-3">
        <div className="flex items-start gap-2">
          {createElement(COPY_ROLE_ICONS[copyRole], {
            'aria-hidden': true,
            className: cn(ICON_SM_CLASS, 'mt-0.5 text-primary'),
          })}
          <div className="flex-1 text-xs leading-snug text-muted-foreground">
            <span className="font-semibold text-foreground">
              {t(`onboarding.telegram.copy.${copyRole}.shieldTitle`)}
            </span>{' '}
            {t(`onboarding.telegram.copy.${copyRole}.shieldText`)}
          </div>
        </div>
      </div>

      <div ref={consentRef}>
        <LegalConsentCheckbox
          checked={legalConsent}
          onChange={value => {
            setLegalConsent(value)
            if (value) setConsentError(false)
          }}
          onPrivacyPress={() => setLegalOverlay('privacy')}
          onTermsPress={() => setLegalOverlay('terms')}
          error={consentError}
        />
      </div>

      <OnboardingBottomCta
        onClick={() => {
          if (!legalConsent) {
            setConsentError(true)
            triggerHapticFeedback('warning')
            scrollToConsent()
            return
          }
          handleContinue()
        }}
        loading={isSaving}
        disabled={isSaving}
      >
        {t('onboarding.telegram.next')}
      </OnboardingBottomCta>

      {legalOverlay === 'privacy' ? (
        <LegalRegistrationOverlay>
          <PrivacyPolicyPage onBack={() => setLegalOverlay('none')} />
        </LegalRegistrationOverlay>
      ) : null}
      {legalOverlay === 'terms' ? (
        <LegalRegistrationOverlay>
          <TermsOfServicePage onBack={() => setLegalOverlay('none')} />
        </LegalRegistrationOverlay>
      ) : null}
    </OnboardingStepLayout>
  )
})
