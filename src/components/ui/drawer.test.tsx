import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { Drawer } from './drawer'

vi.mock('@/app/contexts/telegram/useTelegramFullscreenOffset', () => ({
  useTelegramFullscreenOffset: () => ({ shouldApply: false }),
}))
vi.mock('@/shared/utils/telegram', () => ({ setupTelegramBackButton: () => () => undefined }))

const renderDrawer = (props: { open: boolean; instantClose?: boolean }) => (
  <Drawer onOpenChange={() => undefined} {...props}>
    <p>Содержимое</p>
  </Drawer>
)

describe('Drawer — закрытие', () => {
  it('обычное закрытие уходит с анимацией: содержимое ещё на экране', () => {
    const { rerender } = render(renderDrawer({ open: true }))

    rerender(renderDrawer({ open: false }))

    expect(screen.getByText('Содержимое')).toBeInTheDocument()
  })

  it('instantClose убирает шторку сразу, без анимации ухода', async () => {
    const { rerender } = render(renderDrawer({ open: true }))

    rerender(renderDrawer({ open: false, instantClose: true }))

    // Обычный уход длится сотни миллисекунд; мгновенный укладывается в пару кадров.
    await waitFor(() => expect(screen.queryByText('Содержимое')).not.toBeInTheDocument(), {
      timeout: 120,
    })
  })
})

describe('Drawer — слой на время движения', () => {
  it('панель промотируется, пока выезжает, и отпускает слой в покое', async () => {
    render(renderDrawer({ open: true }))
    const panel = screen.getByRole('dialog')

    expect(panel.style.willChange).toBe('transform')

    await waitFor(() => expect(panel.style.willChange).toBe(''), { timeout: 3000 })
  })

  it('снова промотируется, когда шторка закрывается', async () => {
    const { rerender } = render(renderDrawer({ open: true }))
    const panel = screen.getByRole('dialog')
    await waitFor(() => expect(panel.style.willChange).toBe(''), { timeout: 3000 })

    rerender(renderDrawer({ open: false }))

    expect(panel.style.willChange).toBe('transform')
  })
})

describe('Drawer — затемнение', () => {
  it('не размывает экран под шторкой', () => {
    render(renderDrawer({ open: true }))
    const scrim = screen.getByRole('dialog').previousElementSibling

    expect(scrim).toHaveClass('backdrop-blur-none')
    expect(scrim?.className).not.toMatch(/backdrop-blur-(?!none)/)
  })
})
