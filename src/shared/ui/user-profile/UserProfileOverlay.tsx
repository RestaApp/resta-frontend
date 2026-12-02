import { UserProfileDrawer } from './UserProfileDrawer'

interface UserProfileOverlayProps {
  id: number
  open: boolean
  onClose: () => void
}

/** Deep-link overlay: drawer профиля для DetailOverlayRenderer. */
export function UserProfileOverlay({ id, open, onClose }: UserProfileOverlayProps) {
  return <UserProfileDrawer userId={id} open={open} onClose={onClose} />
}
