import { useCallback, useMemo, useState } from 'react'
import { useGetShiftByIdQuery } from '@/services/api/shiftsApi'
import { mapOwnerVacancyToCardShift } from '@/shared/shifts/mapping'
import { useDetailOverlay } from '@/shared/navigation/overlayContextHooks'
import { normalizeApplicationStatus } from '@/shared/shifts/applicationStatus'
import { canModerateListingStatus } from '@/shared/shifts/applicationModeration'
import { findStaffItem } from './staffApplicationUtils'
import type { StaffItem } from './VenueStaffList'

interface SelectedApplicantState {
  applicationId: number | null
  shiftId: number
  userId: number
}

interface UseStaffApplicantOverlaysParams {
  staffItems: StaffItem[]
  ownerPhotoUrl: string | null
  handleAccept: (applicationId: number, shiftId: number) => Promise<boolean>
  handleReject: (applicationId: number, shiftId: number) => Promise<boolean>
}

/**
 * UI-state слой: оверлеи профиля соискателя и деталей смены (выбор, модерация
 * из дровера, открытие смены).
 */
export const useStaffApplicantOverlays = ({
  staffItems,
  ownerPhotoUrl,
  handleAccept,
  handleReject,
}: UseStaffApplicantOverlaysParams) => {
  const { openUserProfile, openShiftDetail, closeOverlay, pageOverlay } = useDetailOverlay()

  const [selectedApplicant, setSelectedApplicant] = useState<SelectedApplicantState | null>(null)
  const [moderatingAction, setModeratingAction] = useState<'accept' | 'reject' | null>(null)

  const selectedItem = useMemo(() => {
    if (!selectedApplicant) return null
    if (pageOverlay?.type !== 'user' || pageOverlay.id !== selectedApplicant.userId) return null
    return findStaffItem(staffItems, selectedApplicant)
  }, [pageOverlay, selectedApplicant, staffItems])

  const selectedApplicantUserId =
    selectedItem?.person.user_id ?? selectedItem?.person.user?.id ?? null
  const selectedApplicantApplicationId = selectedItem?.applicationId ?? null
  const isApplicantProfileOpen = selectedItem != null
  const selectedApplicantStatus = normalizeApplicationStatus(selectedItem?.applicationStatus)

  const clearSelectedApplicant = useCallback(() => {
    setSelectedApplicant(null)
    setModeratingAction(null)
  }, [])

  const handleSelectApplicant = useCallback(
    (userId: number, applicationId: number | null, shiftId: number) => {
      const item = findStaffItem(staffItems, { userId, applicationId, shiftId })
      if (!item) return

      setSelectedApplicant({ userId, applicationId, shiftId })
      openUserProfile(userId)
    },
    [openUserProfile, staffItems]
  )

  const handleCloseApplicantDetails = useCallback(() => {
    clearSelectedApplicant()
    closeOverlay()
  }, [clearSelectedApplicant, closeOverlay])

  const handleDrawerAccept = useCallback(async () => {
    if (!selectedItem || selectedItem.shiftStatus !== 'open') return

    try {
      setModeratingAction('accept')
      const isSuccess = await handleAccept(selectedItem.applicationId, selectedItem.shiftId)
      if (isSuccess) handleCloseApplicantDetails()
    } finally {
      setModeratingAction(null)
    }
  }, [handleAccept, handleCloseApplicantDetails, selectedItem])

  const handleDrawerReject = useCallback(async () => {
    if (!selectedItem || !canModerateListingStatus(selectedItem.shiftStatus)) return

    try {
      setModeratingAction('reject')
      const isSuccess = await handleReject(selectedItem.applicationId, selectedItem.shiftId)
      if (isSuccess) handleCloseApplicantDetails()
    } finally {
      setModeratingAction(null)
    }
  }, [handleCloseApplicantDetails, handleReject, selectedItem])

  const openShiftId = useMemo(() => {
    if (pageOverlay == null) return null
    if (pageOverlay.type !== 'shift' && pageOverlay.type !== 'vacancy') return null
    if (!staffItems.some(item => item.shiftId === pageOverlay.id && item.shiftId > 0)) return null
    return pageOverlay.id
  }, [pageOverlay, staffItems])

  const isShiftDetailOpen = openShiftId != null

  // `currentData`: при открытии другой смены `data` ещё держит прошлую.
  const { currentData: detailVacancy } = useGetShiftByIdQuery(String(openShiftId), {
    skip: !isShiftDetailOpen,
  })

  const mappedShift = useMemo(() => {
    if (!detailVacancy) return null
    return mapOwnerVacancyToCardShift(detailVacancy, { photoUrl: ownerPhotoUrl })
  }, [detailVacancy, ownerPhotoUrl])

  const handleOpenShiftDetails = useCallback(
    (shiftId: number) => {
      if (shiftId <= 0) return
      clearSelectedApplicant()
      openShiftDetail(shiftId)
    },
    [clearSelectedApplicant, openShiftDetail]
  )

  const handleCloseShiftDetails = useCallback(() => {
    closeOverlay()
  }, [closeOverlay])

  return {
    clearSelectedApplicant,
    handleSelectApplicant,
    selectedApplicantUserId,
    selectedApplicantApplicationId,
    isApplicantProfileOpen,
    selectedApplicantStatus,
    canModerateSelectedApplicant:
      canModerateListingStatus(selectedItem?.shiftStatus) &&
      ((selectedApplicantStatus === 'pending' && selectedItem?.shiftStatus === 'open') ||
        selectedApplicantStatus === 'accepted'),
    moderatingAction,
    handleCloseApplicantDetails,
    handleDrawerAccept,
    handleDrawerReject,
    isShiftDetailOpen,
    detailVacancy,
    mappedShift,
    handleOpenShiftDetails,
    handleCloseShiftDetails,
  }
}
