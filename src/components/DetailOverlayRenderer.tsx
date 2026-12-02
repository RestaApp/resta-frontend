import { lazy } from 'react'
import { PageSuspense } from '@/components/ui/PageSuspense'
import { useDetailOverlay } from '@/shared/navigation/overlayContextHooks'
import { useRetainedValue } from '@/shared/lib/hooks/useRetainedValue'

const ShiftDetailOverlay = lazy(() =>
  import('@/shared/ui/shift-details-screen/ShiftDetailOverlay').then(m => ({
    default: m.ShiftDetailOverlay,
  }))
)
const UserProfileOverlay = lazy(() =>
  import('@/shared/ui/user-profile/UserProfileOverlay').then(m => ({
    default: m.UserProfileOverlay,
  }))
)

export function DetailOverlayRenderer() {
  const { overlay: currentOverlay, isDeepLinked, closeOverlay } = useDetailOverlay()
  const open = currentOverlay != null && isDeepLinked
  // Закрытая шторка ещё уезжает — до конца анимации рендерим то, что было открыто.
  const overlay = useRetainedValue(currentOverlay, open)

  if (!overlay) return null

  if (overlay.type === 'shift' || overlay.type === 'vacancy') {
    return (
      <PageSuspense>
        <ShiftDetailOverlay key={overlay.id} id={overlay.id} open={open} onClose={closeOverlay} />
      </PageSuspense>
    )
  }

  if (overlay.type === 'user') {
    return (
      <PageSuspense>
        <UserProfileOverlay id={overlay.id} open={open} onClose={closeOverlay} />
      </PageSuspense>
    )
  }

  return null
}
