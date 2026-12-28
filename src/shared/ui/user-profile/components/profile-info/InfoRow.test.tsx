import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import '@/shared/i18n/config'
import { InfoRow } from './InfoRow'

const mocks = vi.hoisted(() => ({
  showToast: vi.fn(),
  openExternalLink: vi.fn(),
  copyToClipboard: vi.fn(),
}))

vi.mock('@/shared/lib/hooks/useToast', () => ({
  useToast: () => ({ showToast: mocks.showToast }),
}))
vi.mock('@/shared/utils/clipboard', () => ({ copyToClipboard: mocks.copyToClipboard }))
vi.mock('@/shared/utils/telegram', async importOriginal => ({
  ...(await importOriginal<typeof import('@/shared/utils/telegram')>()),
  openExternalLink: mocks.openExternalLink,
}))

beforeEach(() => {
  vi.clearAllMocks()
})

describe('InfoRow', () => {
  it('keeps a multiline address in its own right-aligned column', () => {
    render(
      <InfoRow label="Адрес" multiline multilineColumns>
        Длинный адрес
      </InfoRow>
    )
    expect(screen.getByText('Адрес').parentElement).toHaveClass('flex', 'items-start')
    expect(screen.getByText('Адрес').parentElement).not.toHaveClass('flex-col')
    expect(screen.getByText('Длинный адрес')).toHaveClass('text-right', 'whitespace-pre-wrap')
  })
  it('ставит длинный текст под подписью, на всю ширину', () => {
    render(
      <InfoRow label="Описание" multiline>
        Длинный многострочный текст о заведении
      </InfoRow>
    )

    expect(screen.getByText('Описание').parentElement).toHaveClass('flex', 'flex-col')
    expect(screen.getByText(/Длинный/)).toHaveClass('whitespace-pre-wrap', 'text-left')
    expect(screen.getByText(/Длинный/)).not.toHaveClass('truncate', 'text-right')
  })

  it('сохраняет обычную строку для короткого значения', () => {
    render(<InfoRow label="Город">Минск</InfoRow>)

    expect(screen.getByText('Город').parentElement).not.toHaveClass('flex-col')
    expect(screen.getByText('Минск')).toHaveClass('truncate')
  })
})

describe('InfoRow · внешняя ссылка (сайт, прайс-лист)', () => {
  it('в Telegram открывается во внешнем браузере, приложение со страницы не уходит', () => {
    mocks.openExternalLink.mockReturnValue(true)
    render(
      <InfoRow label="Сайт" href="https://veranda.by">
        veranda.by
      </InfoRow>
    )

    const stayedOnPage = !fireEvent.click(screen.getByRole('link', { name: 'veranda.by' }))

    expect(mocks.openExternalLink).toHaveBeenCalledWith('https://veranda.by')
    expect(stayedOnPage).toBe(true)
  })

  it('вне Telegram её открывает сам браузер — в новой вкладке', () => {
    mocks.openExternalLink.mockReturnValue(false)
    render(
      <InfoRow label="Сайт" href="https://veranda.by">
        veranda.by
      </InfoRow>
    )
    const link = screen.getByRole('link', { name: 'veranda.by' })

    const leftToBrowser = fireEvent.click(link)

    expect(leftToBrowser).toBe(true)
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('сообщает о нажатии и ничего не копирует', () => {
    const onClick = vi.fn()
    mocks.openExternalLink.mockReturnValue(true)
    render(
      <InfoRow label="Сайт" href="https://veranda.by" onClick={onClick}>
        veranda.by
      </InfoRow>
    )

    fireEvent.click(screen.getByRole('link', { name: 'veranda.by' }))

    expect(onClick).toHaveBeenCalledTimes(1)
    expect(mocks.copyToClipboard).not.toHaveBeenCalled()
  })
})

describe('InfoRow · контакт (телефон, почта)', () => {
  it('нажатие копирует номер и сообщает об этом, ссылка звонка остаётся клиенту', async () => {
    const onClick = vi.fn()
    mocks.copyToClipboard.mockResolvedValue(true)
    render(
      <InfoRow label="Телефон" href="tel:+375291234567" copyText="+375291234567" onClick={onClick}>
        +375 (29) 123-45-67
      </InfoRow>
    )
    const link = screen.getByRole('link', { name: '+375 (29) 123-45-67' })

    const leftToClient = fireEvent.click(link)

    expect(mocks.copyToClipboard).toHaveBeenCalledWith('+375291234567')
    await waitFor(() => expect(mocks.showToast).toHaveBeenCalledWith('Скопировано', 'success'))
    expect(leftToClient).toBe(true)
    expect(link).toHaveAttribute('href', 'tel:+375291234567')
    expect(link).not.toHaveAttribute('target')
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(mocks.openExternalLink).not.toHaveBeenCalled()
  })

  it('если скопировать не удалось, о копировании не сообщает', async () => {
    mocks.copyToClipboard.mockResolvedValue(false)
    render(
      <InfoRow label="Почта" href="mailto:ivan@example.com" copyText="ivan@example.com">
        ivan@example.com
      </InfoRow>
    )

    fireEvent.click(screen.getByRole('link', { name: 'ivan@example.com' }))
    // Ответ буфера обмена приходит асинхронно — даём ему дойти до обработчика.
    await new Promise(resolve => setTimeout(resolve))

    expect(mocks.copyToClipboard).toHaveBeenCalledWith('ivan@example.com')
    expect(mocks.showToast).not.toHaveBeenCalled()
  })
})
