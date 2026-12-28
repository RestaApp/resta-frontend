import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import '@/shared/i18n/config'
import type { Shift } from '@/shared/shifts/types'
import { ApplyCoverLetterModal } from './ApplyCoverLetterModal'

// Шторка спрашивает у Telegram отступ под его кнопки в полноэкранном режиме; в тесте Telegram нет.
vi.mock('@/app/contexts/telegram/useTelegramFullscreenOffset', () => ({
  useTelegramFullscreenOffset: () => ({ shouldApply: false }),
}))

const shift = { position: 'chef', date: '12 января', time: '10:00–18:00' } as Shift

describe('ApplyCoverLetterModal · своё сообщение', () => {
  it('принимает не больше 500 символов — столько же, сколько сервер', () => {
    render(
      <ApplyCoverLetterModal
        open
        isSubmitting={false}
        shift={shift}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Своё сообщение' }))

    expect(screen.getByRole('textbox')).toHaveAttribute('maxlength', '500')
  })
})
