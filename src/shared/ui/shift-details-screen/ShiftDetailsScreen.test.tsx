import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import '@/shared/i18n/config'
import type { VacancyApiItem } from '@/services/api/shiftsApi'
import { vacancyToShift } from '@/shared/shifts/mapping'
import { ShiftDetailsScreen } from './ShiftDetailsScreen'

const OWNER_ID = 7

// vi.mock хойстится выше импортов — изменяемое состояние создаём через vi.hoisted.
const mocks = vi.hoisted(() => ({ currentUserId: 0 }))

vi.mock('@/shared/shifts/useCurrentUserId', () => ({
  useCurrentUserId: () => mocks.currentUserId,
}))
vi.mock('@/shared/shifts/useShiftDetails', () => ({
  useShiftDetails: () => ({
    hourlyRate: '',
    vacancyTitle: '',
    positionLine: '',
    hasCustomTitle: false,
  }),
}))
vi.mock('@/shared/lib/hooks/useDeleteShift', () => ({
  useDeleteShift: () => ({ deleteShift: vi.fn(), isLoading: false }),
}))
vi.mock('@/shared/lib/hooks/useToast', () => ({ useToast: () => ({ showToast: vi.fn() }) }))
vi.mock('@/services/api/usersApi', () => ({ usersApi: { usePrefetch: () => vi.fn() } }))
vi.mock('./useShiftBoost', () => ({
  useShiftBoost: () => ({
    canBoost: true,
    urgentUntil: '',
    freeBoosts: null,
    confirmDescription: '',
    isBoosting: false,
    run: vi.fn(),
  }),
}))
// Лёгкие заглушки UI: проверяем подвал действий, а не наполнение шторки.
vi.mock('@/components/ui/drawer', () => ({
  Drawer: ({ open, children }: { open: boolean; children: ReactNode }) =>
    open ? <div>{children}</div> : null,
  DrawerBody: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DrawerFooter: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DrawerFrame: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}))
vi.mock('@/components/ui/drawer-title-bar', () => ({ DrawerTitleBar: () => null }))
vi.mock('@/components/ui/help-hint', () => ({ HelpHint: () => null }))
vi.mock('@/components/ui/action-confirm-dialog', () => ({ ActionConfirmDialog: () => null }))
vi.mock('@/shared/ui/user-profile/UserProfileDrawer', () => ({ UserProfileDrawer: () => null }))
vi.mock('./ApplyCoverLetterModal', () => ({ ApplyCoverLetterModal: () => null }))
vi.mock('./ShiftApplicantsSection', () => ({ ShiftApplicantsSection: () => null }))
vi.mock('@/features/reviews/ui/ShiftReviewSection', () => ({ ShiftReviewSection: () => null }))
vi.mock('@/shared/ui/add-shift/AddShiftDrawer', () => ({
  AddShiftDrawer: ({ open, initialValues }: { open: boolean; initialValues: VacancyApiItem }) =>
    open ? <div data-testid="edit-drawer">{initialValues.id}</div> : null,
}))

const vacancy = (overrides: Partial<VacancyApiItem> = {}): VacancyApiItem => ({
  id: 42,
  title: 'Официант',
  status: 'open',
  shift_type: 'vacancy',
  user: { id: OWNER_ID, name: 'Заведение' },
  ...overrides,
})

/**
 * Детали так, как их открывает прямая ссылка `/shift/:id`: публикация из API и
 * отображение ленты — без единого пропса про владельца от открывшей страницы.
 */
const renderDetails = (vacancyData = vacancy(), isApplied = false) =>
  render(
    <ShiftDetailsScreen
      shift={vacancyToShift(vacancyData)}
      vacancyData={vacancyData}
      isOpen
      onClose={vi.fn()}
      onApply={vi.fn()}
      onCancel={vi.fn()}
      isApplied={isApplied}
    />
  )

const button = (name: string) => screen.queryByRole('button', { name })

beforeEach(() => {
  mocks.currentUserId = OWNER_ID
})

describe('ShiftDetailsScreen · подвал владельца', () => {
  it('владелец управляет публикацией, как бы ни были открыты детали', () => {
    renderDetails()

    expect(button('Сделать срочной')).toBeInTheDocument()
    expect(button('Удалить')).toBeInTheDocument()
    expect(button('Изменить')).toBeInTheDocument()
    expect(button('Откликнуться')).not.toBeInTheDocument()
  })

  it('«Изменить» открывает редактирование этой публикации прямо из деталей', () => {
    renderDetails()
    expect(screen.queryByTestId('edit-drawer')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Изменить' }))

    expect(screen.getByTestId('edit-drawer')).toHaveTextContent('42')
  })

  it('закрытую публикацию владелец может только удалить', () => {
    renderDetails(vacancy({ status: 'closed' }))

    expect(button('Удалить')).toBeInTheDocument()
    expect(button('Изменить')).not.toBeInTheDocument()
  })

  it('чужая публикация — управления нет, остаётся отклик', () => {
    mocks.currentUserId = OWNER_ID + 1
    renderDetails()

    expect(button('Откликнуться')).toBeInTheDocument()
    expect(button('Удалить')).not.toBeInTheDocument()
    expect(button('Изменить')).not.toBeInTheDocument()
  })
})

describe('ShiftDetailsScreen · подвал соискателя по его заявке', () => {
  beforeEach(() => {
    mocks.currentUserId = OWNER_ID + 1
  })

  it('заявка ждёт решения — её можно отменить', () => {
    renderDetails(vacancy({ my_application: { id: 5, status: 'pending' } }), true)

    expect(button('Отменить заявку')).toBeInTheDocument()
    expect(button('Откликнуться')).not.toBeInTheDocument()
  })

  it('заявка принята — сообщение об этом и отказ от смены', () => {
    renderDetails(vacancy({ my_application: { id: 5, status: 'accepted' } }), true)

    expect(screen.getByText('Заявка принята')).toBeInTheDocument()
    expect(button('Отказаться от смены')).toBeInTheDocument()
    expect(button('Отменить заявку')).not.toBeInTheDocument()
  })

  it('заявка отклонена — только сообщение об этом', () => {
    renderDetails(vacancy({ my_application: { id: 5, status: 'rejected' } }), true)

    expect(screen.getByText('Заявка отклонена')).toBeInTheDocument()
    expect(button('Отменить заявку')).not.toBeInTheDocument()
    expect(button('Отказаться от смены')).not.toBeInTheDocument()
  })

  it('публикация закрыта до решения — сообщение об этом, без отмены и повторного отклика', () => {
    renderDetails(vacancy({ my_application: { id: 5, status: 'closed' } }), true)

    expect(
      screen.getByText('Публикация закрыта, заявка больше не рассматривается')
    ).toBeInTheDocument()
    expect(button('Отменить заявку')).not.toBeInTheDocument()
    expect(button('Отказаться от смены')).not.toBeInTheDocument()
    expect(button('Откликнуться')).not.toBeInTheDocument()
  })
})

describe('ShiftDetailsScreen · показатели публикации', () => {
  const withStats = vacancy({
    views_count: 48,
    total_applications_count: 6,
    active_applications_count: 2,
  })

  it('владелец видит просмотры и отклики за всё время', () => {
    renderDetails(withStats)

    expect(screen.getByRole('heading', { name: 'Показатели' })).toBeInTheDocument()
    expect(screen.getByText('Просмотров')).toBeInTheDocument()
    expect(screen.getByText('Всего откликов')).toBeInTheDocument()
  })

  it('число откликов в работе владельцу отдельной строкой не повторяется', () => {
    renderDetails(withStats)

    expect(screen.queryByText('2 отклика')).not.toBeInTheDocument()
  })

  it('в чужой публикации показателей нет, а число откликов видно', () => {
    mocks.currentUserId = OWNER_ID + 1
    renderDetails(vacancy({ active_applications_count: 2 }))

    expect(screen.queryByRole('heading', { name: 'Показатели' })).not.toBeInTheDocument()
    expect(screen.getByText('2 отклика')).toBeInTheDocument()
  })
})
