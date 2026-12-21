import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import '@/shared/i18n/config'
import { AddShiftDrawerFooter } from './AddShiftDrawerFooter'

const renderFooter = (isSaving: boolean) =>
  render(
    <AddShiftDrawerFooter
      step={2}
      onBackOrCancel={vi.fn()}
      onContinue={vi.fn()}
      onSubmit={vi.fn()}
      isSaving={isSaving}
    />
  )

describe('AddShiftDrawerFooter', () => {
  it('на последнем шаге «Назад» и «Сохранить» доступны', () => {
    renderFooter(false)

    expect(screen.getByRole('button', { name: 'Назад' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Сохранить' })).toBeEnabled()
  })

  it('пока идёт сохранение, обе кнопки недоступны', () => {
    renderFooter(true)

    expect(screen.getByRole('button', { name: 'Назад' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Сохранить' })).toBeDisabled()
  })
})
