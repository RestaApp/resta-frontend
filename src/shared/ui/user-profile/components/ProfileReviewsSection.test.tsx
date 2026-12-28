import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import type { ProfileViewModel } from '../buildProfileViewModel'
import { ProfileReviewsSection } from './ProfileReviewsSection'

// vi.mock хойстится выше импортов — спаи создаём через vi.hoisted.
const mocks = vi.hoisted(() => ({ useGetReviewsQuery: vi.fn() }))

vi.mock('@/services/api/reviewsApi', () => ({ useGetReviewsQuery: mocks.useGetReviewsQuery }))
vi.mock('./ProfileReviewsDrawer', () => ({
  ProfileReviewsDrawer: ({ open, userId }: { open: boolean; userId: number }) =>
    open ? <div>все отзывы о пользователе {userId}</div> : null,
}))

const profile = {
  userProfile: { id: 7 },
  reviewSummary: { rating: '4.5', reviews: 2 },
} as ProfileViewModel

const threeLatest = [
  { id: 3, rating: 5, comment: 'Третий', status: 'approved', reviewer_name: 'Вера' },
  { id: 2, rating: 4, comment: 'Второй', status: 'approved', reviewer_name: 'Борис' },
  { id: 1, rating: 5, comment: 'Первый', status: 'approved', reviewer_name: 'Алиса' },
]

beforeEach(() => {
  mocks.useGetReviewsQuery.mockReset()
  mocks.useGetReviewsQuery.mockReturnValue({
    currentData: { data: threeLatest, pagination: { total_count: 3 } },
  })
})

describe('ProfileReviewsSection', () => {
  it('нет ни оценки, ни отзывов — секции нет', () => {
    const { container } = render(
      <ProfileReviewsSection profile={{ ...profile, reviewSummary: null }} variant="page" />
    )

    expect(container).toBeEmptyDOMElement()
  })

  it('на своей странице свёрнута: видны оценка и число отзывов, сами отзывы не запрошены', () => {
    render(<ProfileReviewsSection profile={profile} variant="page" />)

    expect(screen.getByRole('button', { name: /Отзывы/ })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByText('4.5')).toBeInTheDocument()
    expect(screen.getByText('2 отзыва')).toBeInTheDocument()
    expect(mocks.useGetReviewsQuery).not.toHaveBeenCalled()
  })

  it('оценки ещё нет — в шапке только число отзывов', () => {
    render(
      <ProfileReviewsSection
        profile={{ ...profile, reviewSummary: { rating: null, reviews: 2 } }}
        variant="page"
      />
    )

    expect(screen.getByRole('button', { name: 'Отзывы 2 отзыва' })).toBeInTheDocument()
  })

  it.each([
    [1, '1 отзыв'],
    [5, '5 отзывов'],
    [22, '22 отзыва'],
  ])('число отзывов склоняется: %i → «%s»', (reviews, text) => {
    render(
      <ProfileReviewsSection
        profile={{ ...profile, reviewSummary: { rating: '4.5', reviews } }}
        variant="page"
      />
    )

    expect(screen.getByText(text)).toBeInTheDocument()
  })

  it('открытая секция запрашивает три последних отзыва и показывает их', () => {
    render(<ProfileReviewsSection profile={profile} variant="page" />)

    fireEvent.click(screen.getByRole('button', { name: /Отзывы/ }))

    expect(mocks.useGetReviewsQuery).toHaveBeenCalledWith({ reviewed_id: 7, per_page: 3 })
    expect(screen.getByText('Третий')).toBeInTheDocument()
    expect(screen.getByText('Второй')).toBeInTheDocument()
    expect(screen.getByText('Первый')).toBeInTheDocument()
  })

  it('отзывов не больше трёх — кнопки «Все отзывы» нет', () => {
    render(<ProfileReviewsSection profile={profile} variant="page" />)

    fireEvent.click(screen.getByRole('button', { name: /Отзывы/ }))

    expect(screen.queryByRole('button', { name: 'Все отзывы' })).not.toBeInTheDocument()
  })

  it('отзывов больше трёх — «Все отзывы» открывает шторку со всеми', () => {
    mocks.useGetReviewsQuery.mockReturnValue({
      currentData: { data: threeLatest, pagination: { total_count: 12 } },
    })
    render(<ProfileReviewsSection profile={profile} variant="page" />)
    fireEvent.click(screen.getByRole('button', { name: /Отзывы/ }))

    fireEvent.click(screen.getByRole('button', { name: 'Все отзывы' }))

    expect(screen.getByText('все отзывы о пользователе 7')).toBeInTheDocument()
  })

  it('список отзывов пуст — так и написано', () => {
    mocks.useGetReviewsQuery.mockReturnValue({
      currentData: { data: [], pagination: { total_count: 0 } },
    })
    render(<ProfileReviewsSection profile={profile} variant="page" />)

    fireEvent.click(screen.getByRole('button', { name: /Отзывы/ }))

    expect(screen.getByText('Пока нет опубликованных отзывов')).toBeInTheDocument()
  })

  it('пока отзывы загружаются — индикатор загрузки', () => {
    mocks.useGetReviewsQuery.mockReturnValue({ currentData: undefined })

    render(<ProfileReviewsSection profile={profile} variant="drawer" />)

    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  it('отзывы не загрузились — сообщение об ошибке', () => {
    mocks.useGetReviewsQuery.mockReturnValue({ currentData: undefined, isError: true })

    render(<ProfileReviewsSection profile={profile} variant="drawer" />)

    expect(screen.getByText('Не удалось загрузить')).toBeInTheDocument()
  })

  it('обновить отзывы не удалось — остаются уже загруженные', () => {
    mocks.useGetReviewsQuery.mockReturnValue({
      currentData: { data: threeLatest, pagination: { total_count: 3 } },
      isError: true,
    })

    render(<ProfileReviewsSection profile={profile} variant="drawer" />)

    expect(screen.getByText('Третий')).toBeInTheDocument()
    expect(screen.queryByText('Не удалось загрузить')).not.toBeInTheDocument()
  })

  it('в чужой карточке секция сразу открыта', () => {
    render(<ProfileReviewsSection profile={profile} variant="drawer" />)

    expect(screen.getByRole('button', { name: /Отзывы/ })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Третий')).toBeInTheDocument()
  })
})
