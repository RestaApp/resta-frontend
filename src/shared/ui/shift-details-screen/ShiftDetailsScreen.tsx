import { memo, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'

import { useTranslation } from 'react-i18next'
import { Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Drawer, DrawerFooter, DrawerFrame } from '@/components/ui/drawer'
import { HelpHint } from '@/components/ui/help-hint'
import { InlineAlert } from '@/components/ui/inline-alert'
import type { VacancyApiItem } from '@/services/api/shiftsApi'
import { useBoostShiftMutation } from '@/services/api/purchasesApi'
import { usersApi } from '@/services/api/usersApi'
import type { Shift, ShiftStatus } from '@/shared/shifts/types'
import { isExpiredOwnerListing } from '@/shared/shifts/mapping'
import { getPublicationTitleKey } from '@/shared/shifts/replacementWording'
import { isEditableOwnerListing } from '@/shared/shifts/ownerShiftDisplay'
import { useShiftDetails } from '@/shared/shifts/useShiftDetails'
import { formatUserDisplayName } from '@/shared/utils/userDisplayName'
import { useRetainedValue } from '@/shared/lib/hooks/useRetainedValue'
import { useToast } from '@/shared/lib/hooks/useToast'
import { triggerHapticFeedback } from '@/shared/utils/haptics'
import { usePurchaseFlow } from '@/shared/lib/monetization/purchaseFlowContext'
import { parsePaymentRequired } from '@/shared/lib/monetization/paymentRequired'
import { waitWithBackoff } from '@/shared/lib/monetization/waitWithBackoff'
import { useMonetization } from '@/shared/lib/monetization/useMonetization'
import { ActionConfirmDialog, type ActionConfirmation } from '@/components/ui/action-confirm-dialog'
import { UserProfileDrawer } from '@/shared/ui/user-profile/UserProfileDrawer'
import { ShiftReviewSection } from '@/features/reviews/ui/ShiftReviewSection'
import { DetailsTab } from './DetailsTab'
import { ShiftApplicantsSection } from './ShiftApplicantsSection'
import { useShiftDetailsScreenController } from './useShiftDetailsScreenController'
import { DetailsScreenFrame } from './DetailsScreenFrame'
import { ApplyCoverLetterModal } from './ApplyCoverLetterModal'

export interface ShiftDetailsOwnerActions {
  onEdit: (id: number) => void
  onDelete: (id: number) => void
  isDeleting?: boolean
}

interface ShiftDetailsScreenProps {
  shift: Shift | null
  vacancyData?: VacancyApiItem | null
  applicationId?: number | null
  /** Актуальный статус отклика (getAppliedShifts) — приоритетнее my_application из кэша ленты. */
  applicationStatus?: ShiftStatus
  isOpen: boolean
  onClose: () => void
  onApply: (id: number, message?: string) => Promise<void>
  isApplied: boolean
  onCancel: (applicationId: number | null | undefined, shiftId: number) => Promise<void>
  isLoading?: boolean
  ownerActions?: ShiftDetailsOwnerActions
  /** Запрещает повторный вход в профиль владельца из вакансии, открытой из его списка. */
  allowOwnerProfileNavigation?: boolean
  /** Что показать в шторке, пока публикации нет: скелет загрузки или ошибку. */
  placeholder?: ReactNode
}

/**
 * Шторка деталей вакансии / смены. Шторка одна на все состояния — загрузку,
 * ошибку и содержимое, — поэтому при появлении данных она не выезжает заново.
 */
export const ShiftDetailsScreen = memo((props: ShiftDetailsScreenProps) => {
  const {
    shift: currentShift,
    vacancyData: currentVacancyData,
    isOpen,
    placeholder,
    ...contentProps
  } = props
  const { t } = useTranslation()

  // После закрытия родитель сбрасывает публикацию, а шторка ещё уезжает —
  // на это время держим то, что было открыто.
  const shift = useRetainedValue(currentShift, isOpen)
  const vacancyData = useRetainedValue(currentVacancyData, isOpen)
  const { onClose } = contentProps

  return (
    <Drawer
      open={isOpen && (shift != null || placeholder != null)}
      onOpenChange={open => !open && onClose()}
    >
      <DrawerFrame>
        {shift ? (
          <ShiftDetailsContent {...contentProps} shift={shift} vacancyData={vacancyData} />
        ) : (
          <DetailsScreenFrame title={t('shift.publicationTitle')} onClose={onClose}>
            {placeholder}
          </DetailsScreenFrame>
        )}
      </DrawerFrame>
    </Drawer>
  )
})

ShiftDetailsScreen.displayName = 'ShiftDetailsScreen'

type ConfirmedAction = 'delete' | 'boost' | 'cancel' | 'withdraw'

type ShiftDetailsContentProps = Omit<
  ShiftDetailsScreenProps,
  'shift' | 'isOpen' | 'placeholder'
> & {
  shift: Shift
}

function ShiftDetailsContent({
  shift,
  vacancyData,
  applicationId = null,
  applicationStatus,
  onClose,
  onApply,
  isApplied,
  onCancel,
  isLoading = false,
  ownerActions,
  allowOwnerProfileNavigation = true,
}: ShiftDetailsContentProps) {
  const { t } = useTranslation()
  const [pendingAction, setPendingAction] = useState<ConfirmedAction | null>(null)
  const [ownerProfileOpen, setOwnerProfileOpen] = useState(false)
  const { hourlyRate, vacancyTitle, positionLine, hasCustomTitle } = useShiftDetails(
    shift,
    vacancyData
  )
  const ownerDisplayName = useMemo(
    () => formatUserDisplayName(vacancyData?.user),
    [vacancyData?.user]
  )

  const controller = useShiftDetailsScreenController({
    shift,
    vacancyData,
    applicationId,
    applicationStatus,
    onClose,
    onApply,
    onCancel,
    t,
  })

  // После выбора кандидата, закрытия или истечения срока редактирование недоступно.
  const isExpired =
    shift.statusTag === 'expired' || (vacancyData ? isExpiredOwnerListing(vacancyData) : false)
  const canEdit =
    !isExpired &&
    shift.listingStatus !== 'filled' &&
    shift.listingStatus !== 'closed' &&
    (!vacancyData || isEditableOwnerListing(vacancyData))

  const handleEdit = useCallback(() => {
    if (canEdit) ownerActions?.onEdit(shift.id)
  }, [canEdit, ownerActions, shift])

  // Профиль владельца подгружаем заранее: иначе запрос стартует вместе с анимацией
  // шторки, и скелет сменяется контентом посреди движения — заметный рывок.
  const prefetchUser = usersApi.usePrefetch('getUser')
  const ownerId = shift.ownerId ?? null
  useEffect(() => {
    if (ownerId && !controller.isOwner && allowOwnerProfileNavigation) prefetchUser(ownerId)
  }, [allowOwnerProfileNavigation, controller.isOwner, ownerId, prefetchUser])

  const handleOpenOwnerProfile = useCallback(() => {
    if (ownerId) setOwnerProfileOpen(true)
  }, [ownerId])

  const handleCloseOwnerProfile = useCallback(() => {
    setOwnerProfileOpen(false)
  }, [])

  const { showToast } = useToast()
  const { requestPurchase } = usePurchaseFlow()
  const [boostShift, { isLoading: isBoosting }] = useBoostShiftMutation()

  // Остаток бесплатных бустов (`monthly_boosts`). Виден только владельцу, пока бэкенд
  // отдаёт usage (фаза бесплатных лимитов).
  const { usage } = useMonetization({ skip: !controller.isOwner })
  const freeBoosts = usage?.monthly_boosts

  // Срочное продвижение: PATCH /boost; при 402 → покупка urgent_boost → повтор.
  const handleBoost = useCallback(async () => {
    const boostOnce = () => boostShift(shift.id).unwrap()
    try {
      await boostOnce()
    } catch (error: unknown) {
      const info = parsePaymentRequired(error)
      if (!info) return
      const paid = await requestPurchase(info)
      if (!paid) return
      const ok = await waitWithBackoff(async () => {
        try {
          await boostOnce()
          return true
        } catch (retryError: unknown) {
          if (parsePaymentRequired(retryError)) return null
          throw retryError
        }
      })
      if (!ok) {
        showToast(t('monetization.purchase.processing'), 'error')
        return
      }
    }
    triggerHapticFeedback('success')
    showToast(t('monetization.boost.success'), 'success')
  }, [shift, boostShift, requestPurchase, showToast, t])

  // Необратимые действия уходят только после подтверждения: случайное нажатие
  // не должно ни удалять публикацию, ни тратить буст, ни отзывать отклик.
  const confirmations: Record<ConfirmedAction, ActionConfirmation> = {
    delete: {
      title: t('shift.deleteConfirmTitle'),
      description: t('shift.deleteConfirmDesc'),
      confirmLabel: t('common.delete'),
      destructive: true,
      run: () => ownerActions?.onDelete(shift.id),
    },
    boost: {
      title: t('monetization.boost.confirmTitle'),
      description:
        freeBoosts && freeBoosts.remaining > 0
          ? t('monetization.boost.confirmDescFree', { remaining: freeBoosts.remaining })
          : t('monetization.boost.confirmDesc'),
      confirmLabel: t('monetization.boost.action'),
      run: () => void handleBoost(),
    },
    cancel: {
      title: t('shift.cancelConfirmTitle'),
      description: t('shift.cancelConfirmDesc'),
      confirmLabel: t('shift.cancelApplication'),
      destructive: true,
      run: () => void controller.handleCancel(),
    },
    withdraw: {
      title: t('shift.withdrawConfirmTitle'),
      description: t('shift.withdrawConfirmDesc'),
      confirmLabel: t('shift.withdrawAcceptedApplication'),
      destructive: true,
      run: () => void controller.handleCancel(),
    },
  }

  const canBoost =
    controller.isOwner &&
    shift.urgent !== true &&
    shift.listingStatus !== 'filled' &&
    shift.listingStatus !== 'closed'

  const ownerFooter =
    controller.isOwner && ownerActions ? (
      <DrawerFooter className="pb-3">
        <div className="flex flex-col gap-2">
          {canBoost ? (
            <>
              {freeBoosts && freeBoosts.remaining > 0 ? (
                <p className="text-center text-xs text-muted-foreground">
                  {t('monetization.usage.boosts', {
                    remaining: freeBoosts.remaining,
                    limit: freeBoosts.limit,
                  })}
                </p>
              ) : null}
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="md"
                  onClick={() => setPendingAction('boost')}
                  loading={isBoosting}
                  disabled={isBoosting || ownerActions.isDeleting}
                  className="flex-1"
                >
                  <Zap className="h-4 w-4" aria-hidden="true" />
                  {t('monetization.boost.action')}
                </Button>
                <HelpHint topic="urgent" />
              </div>
            </>
          ) : null}
          <div className="flex gap-4">
            <Button
              variant="destructive"
              size="md"
              onClick={() => setPendingAction('delete')}
              disabled={ownerActions.isDeleting || isBoosting}
              className="flex-1"
            >
              {ownerActions.isDeleting
                ? t('common.deleting', { defaultValue: 'Удаление...' })
                : t('common.delete')}
            </Button>
            {canEdit ? (
              <Button
                variant="gradient"
                size="md"
                onClick={handleEdit}
                disabled={ownerActions.isDeleting || isBoosting}
                className="flex-1"
              >
                {t('common.edit')}
              </Button>
            ) : null}
          </div>
        </div>
      </DrawerFooter>
    ) : null

  const applicantFooter =
    !controller.isOwner && !controller.isAccepted && !controller.isRejected ? (
      <DrawerFooter className="pb-3">
        <div className="flex gap-4">
          {isApplied ? (
            <Button
              onClick={() => setPendingAction('cancel')}
              disabled={isLoading}
              variant="outline"
              size="md"
              className="flex-1"
            >
              {isLoading ? t('shift.cancelling') : t('shift.cancelApplication')}
            </Button>
          ) : (
            <Button
              variant="gradient"
              size="md"
              onClick={controller.applyStep.open}
              disabled={isLoading}
              className="flex-1"
            >
              {isLoading
                ? t('shift.sending')
                : t('shift.applyForThisShift', { defaultValue: 'Откликнуться' })}
            </Button>
          )}
        </div>
      </DrawerFooter>
    ) : null

  // Принятому/отклонённому соискателю статус заявки должен быть виден и в деталях
  // (иначе из уведомления «Заявка принята» открывается экран без единого признака
  // принятия). Принятый может отказаться от смены — бэк пустит, пока до начала
  // больше 8 часов, иначе вернёт 422 `too_late_accepted` (текст — в useShiftApplication).
  const applicantStatusFooter =
    !controller.isOwner && (controller.isAccepted || controller.isRejected) ? (
      <DrawerFooter className="pb-3">
        <div className="flex flex-col gap-3">
          {/* Плашка-сообщение, а не значок в рамке: на месте кнопки действия рамка
              читалась как пустая неактивная кнопка. */}
          <InlineAlert
            tone={controller.isAccepted ? 'success' : 'error'}
            message={
              controller.isAccepted
                ? t('shift.applicationAccepted')
                : t('shift.applicationRejected')
            }
          />
          {controller.isAccepted ? (
            <Button
              onClick={() => setPendingAction('withdraw')}
              disabled={isLoading}
              variant="outline"
              size="md"
              className="w-full"
            >
              {isLoading ? t('shift.cancelling') : t('shift.withdrawAcceptedApplication')}
            </Button>
          ) : null}
        </div>
      </DrawerFooter>
    ) : null

  return (
    <>
      <DetailsScreenFrame
        title={t(getPublicationTitleKey(shift))}
        onClose={controller.handleClose}
        footer={ownerFooter ?? applicantFooter ?? applicantStatusFooter}
      >
        <div className="ui-density-stack">
          <DetailsTab
            shift={shift}
            vacancyTitle={vacancyTitle}
            positionLabel={positionLine}
            showPositionLine={hasCustomTitle}
            ownerDisplayName={ownerDisplayName}
            ownerRating={vacancyData?.user?.average_rating ?? null}
            ownerReviews={vacancyData?.user?.total_reviews ?? null}
            applicationsCount={vacancyData?.applications_count ?? shift.applicationsCount ?? null}
            showVenueCard={
              allowOwnerProfileNavigation && !controller.isOwner && Boolean(shift.ownerId)
            }
            onOpenOwnerProfile={handleOpenOwnerProfile}
            shiftDate={shift.date}
            shiftTime={shift.time}
            duration={shift.duration}
            locationPoints={controller.locationPoints}
            pay={shift.pay}
            currency={shift.currency}
            hourlyRate={hourlyRate}
            description={controller.description}
            requirements={controller.requirements}
            t={t}
          />

          {controller.isOwner ? (
            <ShiftApplicantsSection
              shiftId={shift.id}
              vacancyData={vacancyData}
              alwaysShow
              variant="owner"
            />
          ) : null}

          <ShiftReviewSection vacancyData={vacancyData} />
        </div>
      </DetailsScreenFrame>

      <UserProfileDrawer
        userId={shift.ownerId ?? null}
        open={ownerProfileOpen}
        onClose={handleCloseOwnerProfile}
      />

      <ApplyCoverLetterModal
        open={controller.applyStep.isOpen}
        isSubmitting={controller.applyStep.isSubmitting}
        shift={shift}
        onClose={controller.applyStep.close}
        onSubmit={controller.applyStep.submit}
      />

      <ActionConfirmDialog
        pending={pendingAction}
        confirmations={confirmations}
        onClose={() => setPendingAction(null)}
      />
    </>
  )
}
