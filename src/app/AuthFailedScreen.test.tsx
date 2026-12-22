import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import '@/shared/i18n/config'
import { AuthFailedScreen } from './AuthFailedScreen'

describe('AuthFailedScreen', () => {
  it('вход не прошёл — объясняет, что делать, и даёт повторить', () => {
    const onRetry = vi.fn()
    render(<AuthFailedScreen failure="sign_in_failed" onRetry={onRetry} />)

    expect(screen.getByText('Не удалось войти')).toBeInTheDocument()
    expect(
      screen.getByText(
        'Проверьте соединение и повторите. Если не поможет — закройте приложение и откройте его заново.'
      )
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('открыто вне Telegram — просит открыть в Telegram, повтор не предлагает', () => {
    render(<AuthFailedScreen failure="outside_telegram" onRetry={vi.fn()} />)

    expect(screen.getByText('Откройте Resta в Telegram')).toBeInTheDocument()
    expect(screen.getByText('Приложение работает только внутри Telegram.')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
