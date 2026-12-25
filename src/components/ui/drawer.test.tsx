import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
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

/** Свайп за «ручку» вниз дальше порога закрытия. */
const swipeDown = () => {
  const handle = screen.getByRole('dialog').firstElementChild as HTMLElement
  fireEvent.pointerDown(handle, { pointerId: 1, clientY: 0 })
  fireEvent.pointerMove(handle, { pointerId: 1, clientY: 120 })
  fireEvent.pointerUp(handle, { pointerId: 1, clientY: 120 })
}

describe('Drawer — свайп вниз', () => {
  it('закрывает шторку, когда владелец согласен', async () => {
    const Closable = () => {
      const [open, setOpen] = useState(true)
      return (
        <Drawer open={open} onOpenChange={setOpen}>
          <p>Содержимое</p>
        </Drawer>
      )
    }
    render(<Closable />)

    swipeDown()

    await waitFor(() => expect(screen.queryByText('Содержимое')).not.toBeInTheDocument(), {
      timeout: 2000,
    })
  })

  it('возвращает шторку на место, когда владелец закрытие отменил', async () => {
    const onOpenChange = vi.fn()
    render(
      <Drawer open onOpenChange={onOpenChange}>
        <p>Содержимое</p>
      </Drawer>
    )
    const panel = screen.getByRole('dialog')

    swipeDown()

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false))
    await waitFor(() => expect(panel.style.transform).toBe('none'), { timeout: 2000 })
  })

  it('после отменённого закрытия принимает следующий свайп', async () => {
    const onOpenChange = vi.fn()
    render(
      <Drawer open onOpenChange={onOpenChange}>
        <p>Содержимое</p>
      </Drawer>
    )
    const panel = screen.getByRole('dialog')
    swipeDown()
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(panel.style.transform).toBe('none'), { timeout: 2000 })

    swipeDown()

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledTimes(2))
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
