import { memo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Drawer, DrawerBody, DrawerFooter, DrawerFrame } from '@/components/ui/drawer'
import { DrawerTitleBar } from '@/components/ui/drawer-title-bar'
import { Button } from '@/components/ui/button'
import { ProfileOverview, type ProfileContactType } from './components/ProfileOverview'
import { useTrackEventMutation } from '@/services/api/analyticsApi'
import { ProfileSkeleton } from '@/components/ui/profile-skeleton'
import { ErrorState } from '@/components/ui/states'
import { ActionConfirmDialog, type ActionConfirmation } from '@/components/ui/action-confirm-dialog'
import { Briefcase, ContactRound, LockKeyhole } from 'lucide-react'
import { HelpHint } from '@/components/ui/help-hint'
import { useExternalProfileViewModel } from './useExternalProfileViewModel'
import { VenueListingsDrawer } from './VenueListingsDrawer'
import { useContactAccessController } from './useContactAccessController'
import { useAppSelector } from '@/store/hooks'
import { selectSelectedRole } from '@/store/slices/userSlice'
import { ContactRevealPackagesDrawer, UpgradeProDrawer } from '@/features/monetization'

type ConfirmedAction = 'accept' | 'reject' | 'reveal'

interface UserProfileDrawerProps {
  userId: number | null
  open: boolean
  onClose: () => void
  applicationId?: number | null
  canModerate?: boolean
  /** Статус заявки: hire — только при 'pending'; reject — при 'pending' и 'accepted' */
  applicationStatus?: 'pending' | 'accepted' | 'rejected'
  moderatingAction?: 'accept' | 'reject' | null
  onAccept?: () => Promise<void>
  onReject?: () => Promise<void>
}

export const UserProfileDrawer = memo(
  ({
    userId,
    open,
    onClose,
    applicationId = null,
    canModerate = false,
    applicationStatus = 'pending',
    moderatingAction = null,
    onAccept,
    onReject,
  }: UserProfileDrawerProps) => {
    const { t } = useTranslation()
    const { profileViewModel, isLoading, isError, drawerTitle, contactAccess, hasContactDetails } =
      useExternalProfileViewModel({ userId, skip: !open })
    const viewerRole = useAppSelector(selectSelectedRole)
    const contactController = useContactAccessController({ userId, contactAccess })

    const [pendingAction, setPendingAction] = useState<ConfirmedAction | null>(null)
    const [listingsOpen, setListingsOpen] = useState(false)
    const [upgradeOpen, setUpgradeOpen] = useState(false)
    const [trackEvent] = useTrackEventMutation()

    const isVenueProfile = profileViewModel?.apiRole === 'restaurant'
    const canRevealEmployeeContact =
      viewerRole === 'venue' &&
      profileViewModel?.apiRole === 'employee' &&
      contactAccess != null &&
      !contactAccess.revealed
    const needsSupplierPro = viewerRole === 'supplier' && isVenueProfile && !hasContactDetails
    // Вакансии и смены заведения поставщику не показываем: откликаться на них он не может.
    const listingsVenueId =
      isVenueProfile && viewerRole !== 'supplier' && typeof userId === 'number' ? userId : null

    const handleClose = () => {
      setPendingAction(null)
      onClose()
    }

    // Аналитика: клик по контакту/прайсу чужого профиля (анонимно, fire-and-forget).
    const handleContactClick = (type: ProfileContactType) => {
      if (typeof userId !== 'number') return
      void trackEvent(
        type === 'price_list'
          ? { event_type: 'price_list_requested', trackable_type: 'User', trackable_id: userId }
          : {
              event_type: 'contact_clicked',
              trackable_type: 'User',
              trackable_id: userId,
              metadata: { contact_type: type },
            }
      )
    }

    const canReject =
      canModerate &&
      typeof applicationId === 'number' &&
      Boolean(onReject) &&
      applicationStatus !== 'rejected'
    const canAccept =
      canModerate &&
      typeof applicationId === 'number' &&
      Boolean(onAccept) &&
      applicationStatus === 'pending'
    const showModerationActions = canReject || canAccept

    const { revealsRemaining } = contactController

    // Подтверждаем только открытие, которое спишет остаток; без остатка сразу
    // идём в покупку пакета — там своё подтверждение.
    const handleRevealRequest = () => {
      if (revealsRemaining > 0) setPendingAction('reveal')
      else void contactController.reveal()
    }

    // Необратимые действия уходят только после подтверждения.
    const confirmations: Record<ConfirmedAction, ActionConfirmation> = {
      accept: {
        title: t('shift.acceptApplicationConfirmTitle'),
        description: t('shift.acceptApplicationConfirmDescription'),
        confirmLabel: t('shift.acceptApplication'),
        run: () => void onAccept?.(),
      },
      reject: {
        title: t('shift.rejectApplicationConfirmTitle'),
        description: t('shift.rejectApplicationConfirmDescription'),
        confirmLabel: t('shift.rejectApplication'),
        destructive: true,
        run: () => void onReject?.(),
      },
      reveal: {
        title: t('monetization.contactReveal.confirmTitle'),
        description: t('monetization.contactReveal.confirmDesc', { count: revealsRemaining }),
        confirmLabel: t('monetization.contactReveal.confirmAction'),
        run: () => void contactController.reveal(),
      },
    }

    return (
      <>
        <Drawer open={open} onOpenChange={isOpen => !isOpen && handleClose()}>
          <DrawerFrame>
            <DrawerTitleBar title={drawerTitle} onClose={handleClose} />

            <DrawerBody className="ui-density-stack">
              {isLoading ? (
                <ProfileSkeleton variant="drawer" />
              ) : isError ? (
                <ErrorState title={t('errors.loadError')} className="min-h-0 py-10" />
              ) : profileViewModel ? (
                <ProfileOverview
                  profile={profileViewModel}
                  variant="drawer"
                  onContactClick={handleContactClick}
                />
              ) : null}
            </DrawerBody>

            {!showModerationActions &&
            (canRevealEmployeeContact || needsSupplierPro || listingsVenueId !== null) ? (
              <DrawerFooter contentClassName="flex flex-col gap-2">
                {canRevealEmployeeContact ? (
                  <Button
                    variant="gradient"
                    size="md"
                    className="w-full"
                    loading={contactController.isRevealing}
                    disabled={contactController.isRevealing}
                    onClick={handleRevealRequest}
                  >
                    <ContactRound className="h-4 w-4" aria-hidden="true" />
                    {t('monetization.contactReveal.action', {
                      count: contactAccess.reveals_remaining,
                    })}
                  </Button>
                ) : null}
                {needsSupplierPro ? (
                  <Button
                    variant="gradient"
                    size="md"
                    className="w-full"
                    onClick={() => setUpgradeOpen(true)}
                  >
                    <LockKeyhole className="h-4 w-4" aria-hidden="true" />
                    {t('monetization.contactReveal.proAction')}
                  </Button>
                ) : null}
                {listingsVenueId !== null ? (
                  <Button
                    variant="outline"
                    size="md"
                    className="w-full"
                    onClick={() => setListingsOpen(true)}
                  >
                    <Briefcase className="h-4 w-4" aria-hidden="true" />
                    {t('profile.venueListings.button')}
                  </Button>
                ) : null}
              </DrawerFooter>
            ) : null}

            {showModerationActions ? (
              <DrawerFooter
                contentClassName={canAccept ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-1 gap-3'}
              >
                {canReject ? (
                  <Button
                    variant="outline"
                    size="md"
                    className="w-full"
                    loading={moderatingAction === 'reject'}
                    disabled={moderatingAction != null}
                    onClick={() => setPendingAction('reject')}
                  >
                    {moderatingAction === 'reject'
                      ? t('shift.rejectingApplication')
                      : t('shift.rejectApplication')}
                  </Button>
                ) : null}
                {canAccept ? (
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="gradient"
                      size="md"
                      className="flex-1"
                      loading={moderatingAction === 'accept'}
                      disabled={moderatingAction != null}
                      onClick={() => setPendingAction('accept')}
                    >
                      {moderatingAction === 'accept'
                        ? t('shift.acceptingApplication')
                        : t('shift.acceptApplication')}
                    </Button>
                    <HelpHint topic="accept" />
                  </div>
                ) : null}
              </DrawerFooter>
            ) : null}
          </DrawerFrame>
        </Drawer>

        {listingsVenueId !== null ? (
          <VenueListingsDrawer
            userId={listingsVenueId}
            venueName={profileViewModel?.userName}
            open={listingsOpen}
            onClose={() => setListingsOpen(false)}
          />
        ) : null}

        <ContactRevealPackagesDrawer
          open={contactController.packagesOpen}
          onOpenChange={contactController.setPackagesOpen}
          onPurchased={async () => {
            await contactController.reveal()
          }}
        />

        <UpgradeProDrawer open={upgradeOpen} onOpenChange={setUpgradeOpen} />

        <ActionConfirmDialog
          pending={pendingAction}
          confirmations={confirmations}
          onClose={() => setPendingAction(null)}
        />
      </>
    )
  }
)

UserProfileDrawer.displayName = 'UserProfileDrawer'
