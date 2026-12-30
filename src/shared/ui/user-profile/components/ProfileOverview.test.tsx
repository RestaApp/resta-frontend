import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import '@/shared/i18n/config'
import type { ProfileViewModel } from '../buildProfileViewModel'
import { ProfileOverview } from './ProfileOverview'

vi.mock('./ProfileReviewsSection', () => ({ ProfileReviewsSection: () => null }))

const supplierProfile = (proBadge: boolean | undefined) =>
  ({
    apiRole: 'supplier',
    userProfile: { id: 12, city: 'Минск', pro_badge: proBadge },
    userName: 'Свежая Рыба',
    roleLabel: 'Товары',
    isActionReady: true,
    kpis: [],
    analyticsKpis: [],
    tagSections: [],
    workHistory: [],
    infoSections: [],
  }) as unknown as ProfileViewModel

describe('ProfileOverview — значок PRO в шапке', () => {
  it('у поставщика с PRO значок стоит в шапке', () => {
    render(<ProfileOverview profile={supplierProfile(true)} />)

    expect(screen.getByRole('heading', { name: 'Свежая Рыба' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'PRO' })).toBeInTheDocument()
  })

  it('без PRO значка нет', () => {
    render(<ProfileOverview profile={supplierProfile(false)} />)

    expect(screen.queryByRole('img', { name: 'PRO' })).not.toBeInTheDocument()
  })

  it('сервер не отдал поле (профиль другой роли) — значка нет', () => {
    render(<ProfileOverview profile={supplierProfile(undefined)} />)

    expect(screen.queryByRole('img', { name: 'PRO' })).not.toBeInTheDocument()
  })
})
