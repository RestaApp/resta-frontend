import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ProfileReviewsList } from './ProfileReviewsList'

const reviews = [
  {
    id: 1,
    rating: 5,
    comment: 'Платят вовремя',
    status: 'approved',
    created_at: '2026-12-28T10:00:00Z',
    reviewer_name: 'Алиса',
    reviewer: { id: 21, name: 'Алиса', photo_url: '/alice.jpg' },
  },
  {
    id: 2,
    rating: 4,
    comment: 'Кухня тесная',
    status: 'approved',
    anonymous: true,
    reviewer_name: 'Anonymous user',
  },
]

describe('ProfileReviewsList', () => {
  it('показывает автора с фото, дату на языке интерфейса и текст отзыва', () => {
    render(<ProfileReviewsList reviews={reviews} />)

    expect(screen.getByText('Алиса')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Алиса' })).toHaveAttribute('src', '/alice.jpg')
    expect(screen.getByText('28 декабря 2026 г.')).toBeInTheDocument()
    expect(screen.getByText('Платят вовремя')).toBeInTheDocument()
  })

  it('анонимный отзыв подписан по-русски, без имени и фото автора', () => {
    render(<ProfileReviewsList reviews={reviews} />)

    expect(screen.getByText('Анонимный отзыв')).toBeInTheDocument()
    expect(screen.queryByText('Anonymous user')).not.toBeInTheDocument()
    expect(screen.getAllByRole('img')).toHaveLength(1)
  })
})
