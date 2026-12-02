import { memo, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Drawer, DrawerBody, DrawerFrame } from '@/components/ui/drawer'
import { DrawerTitleBar } from '@/components/ui/drawer-title-bar'
import { FeedCardSkeletonList } from '@/components/ui/shift-skeleton'
import { ErrorState } from '@/components/ui/states'
import { FeedCard } from '@/components/ui/shift-card/ShiftCard'
import { useGetVacanciesQuery } from '@/services/api/shiftsApi'
import { normalizeVacanciesResponse } from '@/shared/shifts/normalizeShiftsResponse'
import { mapVacancyToCardShift } from '@/shared/shifts/mapping'
import { useRetainedValue } from '@/shared/lib/hooks/useRetainedValue'
import { ShiftDetailOverlay } from '@/shared/ui/shift-details-screen/ShiftDetailOverlay'

interface VenueListingsDrawerProps {
  /** ID заведения, чьи вакансии показываем. */
  userId: number
  /** Название заведения для заголовка. */
  venueName?: string
  open: boolean
  onClose: () => void
}

/**
 * Открытые вакансии и смены заведения (#12) — без фильтра по `shift_type`, иначе
 * кнопка «Все вакансии и смены» показывала только вакансии. Forward-compatible:
 * запрос идёт с `user_id`, но текущий бэкенд этот фильтр игнорирует — поэтому
 * дофильтровываем по `ownerId` на клиенте (см. HANDOFF). Когда бэк добавит фильтр,
 * клиентская фильтрация станет no-op.
 */
export const VenueListingsDrawer = memo(function VenueListingsDrawer({
  userId,
  venueName,
  open,
  onClose,
}: VenueListingsDrawerProps) {
  const { t } = useTranslation()
  const [selectedVacancyId, setSelectedVacancyId] = useState<number | null>(null)
  // Закрытая шторка деталей ещё уезжает — держим её вакансию до конца анимации.
  const detailsVacancyId = useRetainedValue(selectedVacancyId, selectedVacancyId !== null)

  // `currentData`: при смене заведения `data` ещё держит список прошлого.
  const {
    currentData: data,
    isFetching,
    isError,
  } = useGetVacanciesQuery({ user_id: userId, per_page: 100 }, { skip: !open })
  const isLoading = isFetching && !data

  const cards = useMemo(() => {
    return normalizeVacanciesResponse(data)
      .filter(item => item.user?.id === userId)
      .map(mapVacancyToCardShift)
  }, [data, userId])

  const handleClose = () => {
    setSelectedVacancyId(null)
    onClose()
  }

  return (
    <>
      <Drawer open={open} onOpenChange={isOpen => !isOpen && handleClose()}>
        <DrawerFrame>
          <DrawerTitleBar
            title={venueName || t('profile.venueListings.title')}
            onClose={handleClose}
          />

          <DrawerBody className="ui-density-stack">
            {isLoading ? (
              <FeedCardSkeletonList />
            ) : isError ? (
              <ErrorState title={t('errors.loadError')} className="min-h-0 py-10" />
            ) : cards.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                {t('profile.venueListings.empty')}
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {cards.map(shift => (
                  <FeedCard key={shift.id} shift={shift} onOpenDetails={setSelectedVacancyId} />
                ))}
              </div>
            )}
          </DrawerBody>
        </DrawerFrame>
      </Drawer>

      {detailsVacancyId !== null ? (
        <ShiftDetailOverlay
          key={detailsVacancyId}
          id={detailsVacancyId}
          open={selectedVacancyId !== null}
          origin="venue-listings"
          onClose={() => setSelectedVacancyId(null)}
        />
      ) : null}
    </>
  )
})
