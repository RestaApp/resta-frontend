import { useCallback, useEffect, useRef } from 'react'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { useDetailOverlay } from '@/shared/navigation/overlayContextHooks'
import { setLocalStorageItem } from '@/shared/utils/localStorage'
import { STORAGE_KEYS } from '@/shared/constants/storage'
import { getScreenForTab } from '@/shared/constants/navigation'
import { getPathForScreen } from '@/shared/constants/routePaths'
import { navigateToTab } from '@/store/slices/navigationSlice'
import { selectSelectedRole } from '@/store/slices/userSlice'

interface UseFeedDetailsControllerParams {
  selectedShiftId: number | null
  setSelectedShiftId: (value: number | null) => void
  closeApplicationSuccess: () => void
}

export const useFeedDetailsController = ({
  selectedShiftId,
  setSelectedShiftId,
  closeApplicationSuccess,
}: UseFeedDetailsControllerParams) => {
  const dispatch = useAppDispatch()
  const selectedRole = useAppSelector(selectSelectedRole)
  const { pageOverlay, openShiftDetail, closeOverlay, replaceOverlayWithPath } = useDetailOverlay()

  // Sync: when overlay is cleared externally (back button), clear local selectedShiftId.
  const prevOverlayRef = useRef(pageOverlay)
  useEffect(() => {
    if (prevOverlayRef.current && !pageOverlay && selectedShiftId) {
      setSelectedShiftId(null)
    }
    prevOverlayRef.current = pageOverlay
  }, [pageOverlay, selectedShiftId, setSelectedShiftId])

  const openShiftDetails = useCallback(
    (id: number) => {
      setSelectedShiftId(id)
      openShiftDetail(id)
    },
    [openShiftDetail, setSelectedShiftId]
  )

  const closeShiftDetails = useCallback(() => {
    setSelectedShiftId(null)
    closeOverlay()
  }, [closeOverlay, setSelectedShiftId])

  const replaceDetailRouteWithActivity = useCallback(() => {
    if (!selectedRole) return
    const screen = getScreenForTab(selectedRole, 'activity')
    if (!screen) return
    replaceOverlayWithPath(getPathForScreen(selectedRole, screen))
  }, [replaceOverlayWithPath, selectedRole])

  const openApplicationsAfterApply = useCallback(() => {
    closeApplicationSuccess()
    replaceDetailRouteWithActivity()
    setSelectedShiftId(null)
    setLocalStorageItem(STORAGE_KEYS.NAVIGATE_TO_ACTIVITY_MY_APPLICATIONS, 'true')
    dispatch(navigateToTab('activity'))
  }, [closeApplicationSuccess, dispatch, replaceDetailRouteWithActivity, setSelectedShiftId])

  const searchMoreAfterApply = useCallback(() => {
    closeApplicationSuccess()
    setSelectedShiftId(null)
    closeOverlay()
  }, [closeApplicationSuccess, closeOverlay, setSelectedShiftId])

  return {
    openShiftDetails,
    closeShiftDetails,
    openApplicationsAfterApply,
    searchMoreAfterApply,
  }
}
