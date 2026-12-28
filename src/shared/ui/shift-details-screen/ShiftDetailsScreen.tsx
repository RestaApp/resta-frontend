import { memo, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'

import { useTranslation } from 'react-i18next'
import { Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Drawer, DrawerFooter, DrawerFrame } from '@/components/ui/drawer'
import { HelpHint } from '@/components/ui/help-hint'
import { InlineAlert } from '@/components/ui/inline-alert'
import type { VacancyApiItem } from '@/services/api/shiftsApi'
import { usersApi } from '@/services/api/usersApi'
import type { Shift, ShiftStatus } from '@/shared/shifts/types'
import { getPublicationTitleKey } from '@/shared/shifts/replacementWording'
import { useShiftDetails } from '@/shared/shifts/useShiftDetails'
import { formatUserDisplayName } from '@/shared/utils/userDisplayName'
import { useRetainedValue } from '@/shared/lib/hooks/useRetainedValue'
import { ActionConfirmDialog, type ActionConfirmation } from '@/components/ui/action-confirm-dialog'
import { AddShiftDrawer } from '@/shared/ui/add-shift/AddShiftDrawer'
import { UserProfileDrawer } from '@/shared/ui/user-profile/UserProfileDrawer'
import { ShiftReviewSection } from '@/features/reviews/ui/ShiftReviewSection'
import { DetailsTab } from './DetailsTab'
import { ShiftApplicantsSection } from './ShiftApplicantsSection'
import { ShiftStatsSection } from './ShiftStatsSection'
import { useShiftBoost } from './useShiftBoost'
import { useShiftOwnerActions } from './useShiftOwnerActions'
import { useShiftDetailsScreenController } from './useShiftDetailsScreenController'
import { DetailsScreenFrame } from './DetailsScreenFrame'
import { ApplyCoverLetterModal } from './ApplyCoverLetterModal'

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

  const owner = useShiftOwnerActions({ shiftId: shift.id, vacancyData, onClose })
  const boost = useShiftBoost({ shift, vacancyData, isOwner: controller.isOwner })

  // Необратимые действия уходят только после подтверждения: случайное нажатие
  // не должно ни удалять публикацию, ни тратить буст, ни отзывать отклик.
  const confirmations: Record<ConfirmedAction, ActionConfirmation> = {
    delete: {
      title: t('shift.deleteConfirmTitle'),
      description: t('shift.deleteConfirmDesc'),
      confirmLabel: t('common.delete'),
      destructive: true,
      run: () => void owner.remove(),
    },
    boost: {
      title: t('monetization.boost.confirmTitle'),
      description: boost.confirmDescription,
      confirmLabel: t('monetization.boost.action'),
      run: () => void boost.run(),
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

  // Показатели публикации сервер отдаёт только её владельцу.
  const ownerStats =
    typeof vacancyData?.views_count === 'number' &&
    typeof vacancyData.total_applications_count === 'number'
      ? { views: vacancyData.views_count, applications: vacancyData.total_applications_count }
      : null

  const ownerFooter = controller.isOwner ? (
    <DrawerFooter className="pb-3">
      <div className="flex flex-col gap-2">
        {boost.urgentUntil ? (
          <p className="text-center text-xs text-muted-foreground">
            {t('shift.urgentUntil', { date: boost.urgentUntil })}
          </p>
        ) : null}
        {boost.canBoost ? (
          <>
            {boost.freeBoosts ? (
              <p className="text-center text-xs text-muted-foreground">
                {t('monetization.usage.boosts', {
                  remaining: boost.freeBoosts.remaining,
                  limit: boost.freeBoosts.limit,
                })}
              </p>
            ) : null}
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="md"
                onClick={() => setPendingAction('boost')}
                loading={boost.isBoosting}
                disabled={boost.isBoosting || owner.isDeleting}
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
            disabled={owner.isDeleting || boost.isBoosting}
            className="flex-1"
          >
            {owner.isDeleting
              ? t('common.deleting', { defaultValue: 'Удаление...' })
              : t('common.delete')}
          </Button>
          {owner.canEdit ? (
            <Button
              variant="gradient"
              size="md"
              onClick={() => owner.setIsEditOpen(true)}
              disabled={owner.isDeleting || boost.isBoosting}
              className="flex-1"
            >
              {t('common.edit')}
            </Button>
          ) : null}
        </div>
      </div>
    </DrawerFooter>
  ) : null

  // Итог по отклику: решение заведения либо закрытие публикации до решения.
  const applicationOutcome = controller.isAccepted
    ? ({ tone: 'success', message: t('shift.applicationAccepted') } as const)
    : controller.isRejected
      ? ({ tone: 'error', message: t('shift.applicationRejected') } as const)
      : controller.isClosed
        ? ({ tone: 'info', message: t('shift.applicationClosed') } as const)
        : null

  const applicantFooter =
    !controller.isOwner && !applicationOutcome ? (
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

  // Соискателю итог по заявке должен быть виден и в деталях (иначе из уведомления
  // «Заявка принята» открывается экран без единого признака принятия). Принятый может
  // отказаться от смены — бэк пустит, пока до начала больше 8 часов, иначе вернёт 422
  // `too_late_accepted` (текст — в useShiftApplication). Заявку на закрытую публикацию
  // отменить нельзя: решать по ней уже нечего.
  const applicantStatusFooter =
    !controller.isOwner && applicationOutcome ? (
      <DrawerFooter className="pb-3">
        <div className="flex flex-col gap-3">
          {/* Плашка-сообщение, а не значок в рамке: на месте кнопки действия рамка
              читалась как пустая неактивная кнопка. */}
          <InlineAlert tone={applicationOutcome.tone} message={applicationOutcome.message} />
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
            // Владельцу число откликов показывают «Показатели» и заголовок списка откликов.
            applicationsCount={
              controller.isOwner
                ? null
                : (vacancyData?.active_applications_count ?? shift.activeApplicationsCount ?? null)
            }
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

          {ownerStats ? (
            <ShiftStatsSection views={ownerStats.views} applications={ownerStats.applications} />
          ) : null}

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

      {controller.isOwner && vacancyData ? (
        <AddShiftDrawer
          open={owner.isEditOpen}
          onOpenChange={owner.setIsEditOpen}
          initialValues={vacancyData}
        />
      ) : null}

      <ActionConfirmDialog
        pending={pendingAction}
        confirmations={confirmations}
        onClose={() => setPendingAction(null)}
      />
    </>
  )
}
