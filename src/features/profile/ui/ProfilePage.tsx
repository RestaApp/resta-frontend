import { memo, useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { resetAppScroll } from '@/shared/ui/appScroll'
import { useProfilePageModel } from '../model/hooks/useProfilePageModel'
import { ProfileOverview } from '@/shared/ui/user-profile/components/ProfileOverview'
import { VenueProfileOverview } from './components/VenueProfileOverview'
import { ProfileSettings } from './components/ProfileSettings'
import { SubscriptionCard, SupplierAnalyticsCard } from '@/features/monetization'
import { EditProfileDrawer } from './components/EditProfileDrawer'
import { NotificationPreferencesDrawer } from './components/NotificationPreferencesDrawer'
import { PrivacyPolicyPage } from '@/shared/ui/legal/PrivacyPolicyPage'
import { TermsOfServicePage } from '@/shared/ui/legal/TermsOfServicePage'
import { FaqPage } from '@/shared/ui/help/FaqPage'
import { ProfileSkeleton } from '@/components/ui/profile-skeleton'
import { ErrorState } from '@/components/ui/states'
import { APP_EVENTS, emitAppEvent } from '@/shared/utils/appEvents'

type LegalScreen = 'none' | 'privacy' | 'terms' | 'faq'

export const ProfilePage = memo(() => {
  const { t } = useTranslation()
  const {
    userProfile,
    isProfileLoading,
    apiRole,
    profileViewModel,
    venueInfoRows,
    venueOpenShiftsCount,
    venueHiring,
    showNotificationSettings,
    isEditDrawerOpen,
    setIsEditDrawerOpen,
    isNotificationPrefsDrawerOpen,
    setIsNotificationPrefsDrawerOpen,
    isUpdatingUser,
    handleOpenToWorkToggle,
  } = useProfilePageModel()
  const [legalScreen, setLegalScreen] = useState<LegalScreen>('none')
  const [editProfileSection, setEditProfileSection] = useState<
    'specializations' | 'supplierTypes' | null
  >(null)

  const isProfileSubpageOpen = legalScreen !== 'none'

  useEffect(() => {
    emitAppEvent(APP_EVENTS.SET_PROFILE_HEADER_HIDDEN, { hidden: isProfileSubpageOpen })
  }, [isProfileSubpageOpen])

  useEffect(
    () => () => {
      emitAppEvent(APP_EVENTS.SET_PROFILE_HEADER_HIDDEN, { hidden: false })
    },
    []
  )

  const handleLegalBack = useCallback(() => {
    setLegalScreen('none')
    resetAppScroll()
  }, [])

  const handleEditSpecializations = useCallback(() => {
    setEditProfileSection('specializations')
    setIsEditDrawerOpen(true)
  }, [setIsEditDrawerOpen])

  const handleEditSupplierTypes = useCallback(() => {
    setEditProfileSection('supplierTypes')
    setIsEditDrawerOpen(true)
  }, [setIsEditDrawerOpen])

  if (legalScreen === 'privacy') {
    return <PrivacyPolicyPage onBack={handleLegalBack} />
  }

  if (legalScreen === 'terms') {
    return <TermsOfServicePage onBack={handleLegalBack} />
  }

  if (legalScreen === 'faq') {
    return <FaqPage onBack={handleLegalBack} />
  }

  if (isProfileLoading) {
    return (
      <div className="pb-24 ui-density-page ui-density-py">
        <ProfileSkeleton variant="page" />
      </div>
    )
  }

  if (!userProfile || !profileViewModel) {
    return (
      <div className="pb-24 ui-density-page ui-density-py">
        <ErrorState title={t('profile.loadError')} />
      </div>
    )
  }

  return (
    <div className="pb-4 pt-2 ui-density-page ui-density-stack">
      {apiRole === 'restaurant' ? (
        <VenueProfileOverview
          profile={profileViewModel}
          infoRows={venueInfoRows}
          openShiftsCount={venueOpenShiftsCount}
          hiring={venueHiring}
          onFill={() => setIsEditDrawerOpen(true)}
        />
      ) : (
        <ProfileOverview
          profile={profileViewModel}
          onFill={() => setIsEditDrawerOpen(true)}
          onEditSpecializations={handleEditSpecializations}
          onEditSupplierTypes={handleEditSupplierTypes}
          onOpenToWorkToggle={handleOpenToWorkToggle}
          isOpenToWorkUpdating={isUpdatingUser}
        />
      )}

      {apiRole === 'supplier' ? <SubscriptionCard /> : null}

      <SupplierAnalyticsCard />

      <ProfileSettings
        onNotificationSettingsClick={() => setIsNotificationPrefsDrawerOpen(true)}
        showNotificationSettings={showNotificationSettings}
        showSupport={profileViewModel.showSupport}
        onPrivacyPress={() => setLegalScreen('privacy')}
        onTermsPress={() => setLegalScreen('terms')}
        onFaqPress={() => setLegalScreen('faq')}
      />

      <EditProfileDrawer
        open={isEditDrawerOpen}
        onOpenChange={open => {
          setIsEditDrawerOpen(open)
          if (!open) setEditProfileSection(null)
        }}
        initialSection={editProfileSection}
        onSuccess={() => {
          setEditProfileSection(null)
          setIsEditDrawerOpen(false)
        }}
      />

      {showNotificationSettings ? (
        <NotificationPreferencesDrawer
          open={isNotificationPrefsDrawerOpen}
          onOpenChange={setIsNotificationPrefsDrawerOpen}
          apiRole={apiRole}
          hasCity={Boolean(userProfile.city?.trim())}
        />
      ) : null}
    </div>
  )
})
ProfilePage.displayName = 'ProfilePage'
