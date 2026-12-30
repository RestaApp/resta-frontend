import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import '@/shared/i18n/config'
import { NotificationPreferencesDrawer } from './NotificationPreferencesDrawer'

// vi.mock хойстится выше импортов — спаи создаём через vi.hoisted.
const mocks = vi.hoisted(() => ({
  useGetNotificationPreferencesQuery: vi.fn(),
  updatePreferences: vi.fn(),
  showToast: vi.fn(),
}))

vi.mock('@/services/api/notificationPreferencesApi', () => ({
  useGetNotificationPreferencesQuery: mocks.useGetNotificationPreferencesQuery,
  useUpdateNotificationPreferencesMutation: () => [mocks.updatePreferences, { isLoading: false }],
}))
vi.mock('@/shared/lib/hooks/useToast', () => ({
  useToast: () => ({ showToast: mocks.showToast }),
}))
// Лёгкие заглушки UI: drawer рендерит контент только когда открыт.
vi.mock('@/components/ui/drawer', () => ({
  Drawer: ({ open, children }: { open: boolean; children: ReactNode }) =>
    open ? <div>{children}</div> : null,
  DrawerBody: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DrawerFrame: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DrawerFooter: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}))
vi.mock('@/components/ui/drawer-title-bar', () => ({ DrawerTitleBar: () => null }))

const preferences = {
  id: 3,
  urgent_notifications: true,
  application_notifications: true,
  vacancy_notifications: true,
  replacement_notifications: true,
  new_restaurant_notifications: true,
}

describe('NotificationPreferencesDrawer', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.useGetNotificationPreferencesQuery.mockReturnValue({
      data: { data: preferences },
      isLoading: false,
      isError: false,
    })
    mocks.updatePreferences.mockReturnValue({ unwrap: () => Promise.resolve({ success: true }) })
  })

  it('поставщик видит один выключатель — новые заведения в городе', () => {
    render(<NotificationPreferencesDrawer open onOpenChange={vi.fn()} apiRole="supplier" hasCity />)

    expect(screen.getAllByRole('switch')).toHaveLength(1)
    expect(screen.getByRole('switch', { name: 'Новые заведения в городе' })).toBeChecked()
    expect(
      screen.getByText(
        'Переключатель управляет Telegram: сообщение о каждом новом заведении вашего города. Уведомления в приложении приходят всегда.'
      )
    ).toBeInTheDocument()
    expect(screen.queryByText(/Укажите город в профиле/)).not.toBeInTheDocument()
  })

  it('поставщик выключает Telegram о новых заведениях — на сервер уходят все выключатели', async () => {
    const onOpenChange = vi.fn()
    render(
      <NotificationPreferencesDrawer open onOpenChange={onOpenChange} apiRole="supplier" hasCity />
    )

    fireEvent.click(screen.getByRole('switch', { name: 'Новые заведения в городе' }))
    fireEvent.click(screen.getByText('Сохранить'))

    expect(mocks.updatePreferences).toHaveBeenCalledWith({
      notification_preference: {
        urgent_notifications: true,
        application_notifications: true,
        vacancy_notifications: true,
        replacement_notifications: true,
        new_restaurant_notifications: false,
      },
    })
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })

  it('поставщик без города: выключатель недоступен, вместо подсказки — просьба указать город', () => {
    render(
      <NotificationPreferencesDrawer
        open
        onOpenChange={vi.fn()}
        apiRole="supplier"
        hasCity={false}
      />
    )

    const toggle = screen.getByRole('switch', { name: 'Новые заведения в городе' })
    expect(toggle).toBeDisabled()
    expect(toggle).not.toBeChecked()
    expect(
      screen.getByText(
        'Укажите город в профиле — о новых заведениях мы рассказываем по вашему городу.'
      )
    ).toBeInTheDocument()
    expect(screen.queryByText(/Переключатель управляет Telegram/)).not.toBeInTheDocument()
  })

  it('поставщик без города нажимает «Сохранить» — сохранённое значение выключателя не меняется', () => {
    render(
      <NotificationPreferencesDrawer
        open
        onOpenChange={vi.fn()}
        apiRole="supplier"
        hasCity={false}
      />
    )

    fireEvent.click(screen.getByText('Сохранить'))

    expect(mocks.updatePreferences).toHaveBeenCalledWith({
      notification_preference: {
        urgent_notifications: true,
        application_notifications: true,
        vacancy_notifications: true,
        replacement_notifications: true,
        new_restaurant_notifications: true,
      },
    })
  })

  it('заведение видит только отклики', () => {
    render(
      <NotificationPreferencesDrawer open onOpenChange={vi.fn()} apiRole="restaurant" hasCity />
    )

    expect(screen.getAllByRole('switch')).toHaveLength(1)
    expect(screen.getByRole('switch', { name: 'Отклики' })).toBeInTheDocument()
  })

  it('заведение без города: выключатель откликов работает как обычно', () => {
    render(
      <NotificationPreferencesDrawer
        open
        onOpenChange={vi.fn()}
        apiRole="restaurant"
        hasCity={false}
      />
    )

    expect(screen.getByRole('switch', { name: 'Отклики' })).toBeEnabled()
    expect(screen.queryByText(/Укажите город в профиле/)).not.toBeInTheDocument()
  })

  it('сотрудник видит выключатели публикаций и откликов, новых заведений среди них нет', () => {
    render(<NotificationPreferencesDrawer open onOpenChange={vi.fn()} apiRole="employee" hasCity />)

    expect(screen.getAllByRole('switch')).toHaveLength(4)
    expect(
      screen.queryByRole('switch', { name: 'Новые заведения в городе' })
    ).not.toBeInTheDocument()
  })
})
