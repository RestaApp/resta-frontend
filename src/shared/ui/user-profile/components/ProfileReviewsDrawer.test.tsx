import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { ProfileReviewsDrawer } from './ProfileReviewsDrawer'

// vi.mock хойстится выше импортов — спаи создаём через vi.hoisted.
const mocks = vi.hoisted(() => ({
  useGetReviewPagesInfiniteQuery: vi.fn(),
  fetchNextPage: vi.fn(),
}))

vi.mock('@/services/api/reviewsApi', () => ({
  useGetReviewPagesInfiniteQuery: mocks.useGetReviewPagesInfiniteQuery,
}))
// Шторке нужны контекст Telegram и системная кнопка «Назад» — в тесте их нет.
vi.mock('@/app/contexts/telegram/useTelegramFullscreenOffset', () => ({
  useTelegramFullscreenOffset: () => ({ shouldApply: false }),
}))
vi.mock('@/shared/utils/telegram', () => ({ setupTelegramBackButton: () => () => undefined }))

const firstPage = { data: [{ id: 1, rating: 5, comment: 'Платят вовремя', status: 'approved' }] }
const secondPage = { data: [{ id: 2, rating: 4, comment: 'Кухня тесная', status: 'approved' }] }

beforeEach(() => {
  vi.clearAllMocks()
  mocks.useGetReviewPagesInfiniteQuery.mockReturnValue({
    currentData: { pages: [firstPage, secondPage] },
    hasNextPage: false,
    fetchNextPage: mocks.fetchNextPage,
  })
})

describe('ProfileReviewsDrawer', () => {
  it('открытая шторка запрашивает отзывы пользователя и показывает все загруженные страницы', () => {
    render(<ProfileReviewsDrawer userId={7} open onClose={vi.fn()} />)

    expect(mocks.useGetReviewPagesInfiniteQuery).toHaveBeenCalledWith(7, { skip: false })
    expect(screen.getByText('Все отзывы')).toBeInTheDocument()
    expect(screen.getByText('Платят вовремя')).toBeInTheDocument()
    expect(screen.getByText('Кухня тесная')).toBeInTheDocument()
  })

  it('закрытая шторка отзывы не запрашивает', () => {
    render(<ProfileReviewsDrawer userId={7} open={false} onClose={vi.fn()} />)

    expect(mocks.useGetReviewPagesInfiniteQuery).toHaveBeenCalledWith(7, { skip: true })
    expect(screen.queryByText('Платят вовремя')).not.toBeInTheDocument()
  })

  it('все отзывы загружены — кнопки «Показать ещё» нет', () => {
    render(<ProfileReviewsDrawer userId={7} open onClose={vi.fn()} />)

    expect(screen.queryByRole('button', { name: 'Показать ещё' })).not.toBeInTheDocument()
  })

  it('есть ещё отзывы — «Показать ещё» подгружает следующую страницу', () => {
    mocks.useGetReviewPagesInfiniteQuery.mockReturnValue({
      currentData: { pages: [firstPage] },
      hasNextPage: true,
      fetchNextPage: mocks.fetchNextPage,
    })
    render(<ProfileReviewsDrawer userId={7} open onClose={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: 'Показать ещё' }))

    expect(mocks.fetchNextPage).toHaveBeenCalledTimes(1)
  })

  it('отзывы загружаются — индикатор загрузки', () => {
    mocks.useGetReviewPagesInfiniteQuery.mockReturnValue({ currentData: undefined })

    render(<ProfileReviewsDrawer userId={7} open onClose={vi.fn()} />)

    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  it('отзывы не загрузились — сообщение об ошибке', () => {
    mocks.useGetReviewPagesInfiniteQuery.mockReturnValue({ currentData: undefined, isError: true })

    render(<ProfileReviewsDrawer userId={7} open onClose={vi.fn()} />)

    expect(screen.getByText('Не удалось загрузить')).toBeInTheDocument()
  })
})
