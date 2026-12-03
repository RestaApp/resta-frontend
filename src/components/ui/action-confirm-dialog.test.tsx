import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { ActionConfirmDialog, type ActionConfirmation } from './action-confirm-dialog'

type Action = 'boost' | 'delete'

const setup = (pending: Action | null) => {
  const run = { boost: vi.fn(), delete: vi.fn() }
  const onClose = vi.fn()
  const confirmations: Record<Action, ActionConfirmation> = {
    boost: {
      title: 'Сделать срочной?',
      description: 'Спишется буст',
      confirmLabel: 'Сделать срочной',
      run: run.boost,
    },
    delete: {
      title: 'Удалить?',
      description: 'Нельзя отменить',
      confirmLabel: 'Удалить',
      destructive: true,
      run: run.delete,
    },
  }
  render(<ActionConfirmDialog pending={pending} confirmations={confirmations} onClose={onClose} />)
  return { run, onClose }
}

describe('ActionConfirmDialog', () => {
  it('пока ничего не ждёт подтверждения, диалога нет', () => {
    setup(null)

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('показывает текст ожидающего действия и выполняет его только после подтверждения', () => {
    const { run, onClose } = setup('boost')

    expect(screen.getByText('Сделать срочной?')).toBeInTheDocument()
    expect(run.boost).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Сделать срочной' }))

    expect(run.boost).toHaveBeenCalledTimes(1)
    expect(run.delete).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('отмена закрывает диалог и ничего не выполняет', () => {
    const { run, onClose } = setup('delete')

    fireEvent.click(screen.getByRole('button', { name: /cancel|отмена/i }))

    expect(run.delete).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
