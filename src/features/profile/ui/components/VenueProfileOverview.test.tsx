import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { TFunction } from 'i18next'
import type { UserData } from '@/services/api/authApi'
import { buildProfileViewModel } from '@/shared/ui/user-profile/buildProfileViewModel'
import { VenueProfileOverview } from './VenueProfileOverview'

// Частичная подмена: модули профиля тянут настройку i18n, которой нужен остальной пакет.
vi.mock('react-i18next', async importOriginal => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (key: string) => key }),
}))
vi.mock('@/components/ui/help-hint', () => ({
  HelpHint: ({ topic }: { topic: string }) => <span>help:{topic}</span>,
}))

const venue = {
  id: 1,
  role: 'restaurant',
  average_rating: 0,
  total_reviews: 0,
  restaurant_profile: null,
} as unknown as UserData

const ownProfileParams = {
  t: ((key: string) => key) as unknown as TFunction,
  userProfile: venue,
  apiRole: 'restaurant' as const,
  userName: 'Ресторан Веранда',
  roleLabel: 'Ресторан',
  completeness: null,
  isOwnProfile: true,
  completedShifts: 0,
  myShiftsCount: 0,
  profileViewsThisMonth: 15,
  contactClicksThisMonth: 4,
  getSpecializationLabel: (v: string) => v,
  getSupplierTypeLabel: (v: string) => v,
  getRestaurantFormatLabel: (v: string) => v,
  getCuisineTypeLabel: (v: string) => v,
}

describe('VenueProfileOverview — показатели своего профиля', () => {
  it('без оценок: «Рейтинг» с прочерком, просмотры и нажатия за месяц, секции отзывов нет', () => {
    render(
      <VenueProfileOverview
        profile={buildProfileViewModel(ownProfileParams)}
        infoRows={[]}
        openShiftsCount={2}
        hiresCount={3}
      />
    )

    expect(screen.getByText('profile.venue.statsTitle')).toBeInTheDocument()
    expect(screen.getByText('help:venueStats')).toBeInTheDocument()
    expect(screen.getByText('profile.venue.kpi.openShifts')).toBeInTheDocument()
    expect(screen.getByText('profile.kpi.rating')).toBeInTheDocument()
    expect(screen.getByText('—')).toBeInTheDocument()
    expect(screen.getByText('profile.venue.kpi.hires')).toBeInTheDocument()
    expect(screen.getByText('15')).toBeInTheDocument()
    expect(screen.getByText('profile.kpi.viewsThisMonth')).toBeInTheDocument()
    expect(screen.getByText('4')).toBeInTheDocument()
    expect(screen.getByText('profile.kpi.contactClicks')).toBeInTheDocument()
    expect(screen.queryByText('profile.reviews.title')).not.toBeInTheDocument()
  })

  it('с оценками: «Рейтинг» числом и свёрнутая секция отзывов о заведении', () => {
    render(
      <VenueProfileOverview
        profile={buildProfileViewModel({
          ...ownProfileParams,
          userProfile: { ...venue, average_rating: 4.75, total_reviews: 12 },
        })}
        infoRows={[]}
        openShiftsCount={2}
        hiresCount={3}
      />
    )

    expect(screen.getAllByText('4.8')).toHaveLength(2)
    expect(screen.queryByText('—')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /profile\.reviews\.title/ })).toHaveAttribute(
      'aria-expanded',
      'false'
    )
  })

  it('аналитика ещё не загружена — ряда «за месяц» нет', () => {
    render(
      <VenueProfileOverview
        profile={buildProfileViewModel({
          ...ownProfileParams,
          profileViewsThisMonth: null,
          contactClicksThisMonth: null,
        })}
        infoRows={[]}
        openShiftsCount={2}
        hiresCount={3}
      />
    )

    expect(screen.queryByText('profile.kpi.viewsThisMonth')).not.toBeInTheDocument()
    expect(screen.queryByText('profile.kpi.contactClicks')).not.toBeInTheDocument()
  })
})
