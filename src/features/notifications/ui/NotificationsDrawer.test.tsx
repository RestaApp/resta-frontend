import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import '@/shared/i18n/config'
import { APP_EVENTS, emitAppEvent } from '@/shared/utils/appEvents'
import type { NotificationItem } from '@/services/api/notificationsApi'
import { NotificationsDrawer } from './NotificationsDrawer'

// vi.mock хойстится выше импортов — спаи создаём через vi.hoisted.
const mocks = vi.hoisted(() => ({
  useGetNotificationsQuery: vi.fn(),
  markRead: vi.fn(),
  openGlobalShiftDetail: vi.fn(),
  openGlobalUserProfile: vi.fn(),
}))

vi.mock('@/services/api/notificationsApi', () => ({
  useGetNotificationsQuery: mocks.useGetNotificationsQuery,
  useMarkNotificationReadMutation: () => [mocks.markRead],
  useMarkAllNotificationsReadMutation: () => [vi.fn(), { isLoading: false }],
  useArchiveNotificationMutation: () => [vi.fn()],
}))
vi.mock('@/services/api/shiftsApi', () => ({
  FULL_LIST_PER_PAGE: 100,
  useGetAppliedShiftsQuery: () => ({ data: undefined }),
}))
vi.mock('@/store/hooks', () => ({
  useAppDispatch: () => vi.fn(),
  useAppSelector: () => 'supplier',
}))
vi.mock('@/shared/navigation/overlayContextHooks', () => ({
  useDetailOverlay: () => ({
    openGlobalShiftDetail: mocks.openGlobalShiftDetail,
    openGlobalUserProfile: mocks.openGlobalUserProfile,
  }),
}))
// Лёгкие заглушки UI: drawer рендерит контент только когда открыт.
vi.mock('@/components/ui/drawer', () => ({
  Drawer: ({ open, children }: { open: boolean; children: ReactNode }) =>
    open ? <div>{children}</div> : null,
  DrawerBody: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DrawerFrame: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}))
vi.mock('@/components/ui/drawer-title-bar', () => ({ DrawerTitleBar: () => null }))

const newVenue: NotificationItem = {
  id: 7,
  title: 'Новое заведение в городе',
  message: 'Централь — Минск. Откройте профиль: посмотрите контакты и напишите первым.',
  notification_type: 'new_restaurant',
  status: 'unread',
  created_at: '2026-12-29T08:00:00Z',
  read_at: null,
  notifiable_type: 'User',
  notifiable_id: 15,
  shift_id: null,
}

describe('NotificationsDrawer', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.useGetNotificationsQuery.mockReturnValue({
      data: { data: [newVenue] },
      isLoading: false,
      isFetching: false,
      isError: false,
    })
  })

  it('нажатие на уведомление о новом заведении открывает профиль заведения и отмечает прочитанным', () => {
    render(<NotificationsDrawer />)
    act(() => emitAppEvent(APP_EVENTS.OPEN_NOTIFICATIONS))

    fireEvent.click(screen.getByText('Новое заведение в городе'))

    expect(mocks.openGlobalUserProfile).toHaveBeenCalledWith(15)
    expect(mocks.markRead).toHaveBeenCalledWith(7)
    expect(mocks.openGlobalShiftDetail).not.toHaveBeenCalled()
  })
})
