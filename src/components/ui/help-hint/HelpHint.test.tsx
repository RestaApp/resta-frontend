import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import '@/shared/i18n/config'
import { HelpHint } from './HelpHint'

// vi.mock хойстится выше импортов — спаи создаём через vi.hoisted.
const mocks = vi.hoisted(() => ({ useMonetization: vi.fn() }))

vi.mock('@/shared/lib/monetization/useMonetization', () => ({
  useMonetization: mocks.useMonetization,
}))
vi.mock('@/shared/lib/hooks/useRoleCategory', () => ({ useRoleCategory: () => 'restaurant' }))
// Лёгкие заглушки UI: drawer рендерит контент только когда открыт — как настоящий.
vi.mock('@/components/ui/drawer', () => ({
  Drawer: ({ open, children }: { open: boolean; children: ReactNode }) =>
    open ? <div>{children}</div> : null,
  DrawerBody: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DrawerFooter: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DrawerFrame: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}))
vi.mock('@/components/ui/drawer-title-bar', () => ({
  DrawerTitleBar: ({ title }: { title: string }) => <h2>{title}</h2>,
}))

beforeEach(() => {
  vi.clearAllMocks()
  mocks.useMonetization.mockReturnValue({ enabled: false, terms: null, usage: null })
})

describe('HelpHint', () => {
  it('закрытая иконка называет тему и условий монетизации не запрашивает', () => {
    render(<HelpHint topic="accept" />)

    expect(screen.getByRole('button', { name: 'Подробнее: Принятие отклика' })).toBeInTheDocument()
    expect(mocks.useMonetization).not.toHaveBeenCalled()
  })

  it('по нажатию открывает справку темы — тогда условия и запрашиваются', () => {
    render(<HelpHint topic="accept" />)

    fireEvent.click(screen.getByRole('button', { name: 'Подробнее: Принятие отклика' }))

    expect(screen.getByRole('heading', { name: 'Принятие отклика' })).toBeInTheDocument()
    expect(
      screen.getByText(/Контакты кандидата доступны вам сразу после отклика/)
    ).toBeInTheDocument()
    expect(mocks.useMonetization).toHaveBeenCalled()
  })
})
