import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import '@/shared/i18n/config'
import { UpgradeProDrawer } from './UpgradeProDrawer'

// vi.mock хойстится выше импортов — спаи создаём через vi.hoisted.
const mocks = vi.hoisted(() => ({ useMonetization: vi.fn(), upgrade: vi.fn() }))

vi.mock('@/shared/lib/monetization/useMonetization', () => ({
  useMonetization: mocks.useMonetization,
}))
vi.mock('../model/useSubscriptionCheckout', () => ({
  useSubscriptionCheckout: () => ({ upgrade: mocks.upgrade, isProcessing: false }),
}))
// Лёгкие заглушки UI: drawer рендерит контент только когда открыт.
vi.mock('@/components/ui/drawer', () => ({
  Drawer: ({ open, children }: { open: boolean; children: ReactNode }) =>
    open ? <div>{children}</div> : null,
  DrawerBody: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DrawerFooter: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DrawerFrame: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}))
vi.mock('@/components/ui/drawer-title-bar', () => ({ DrawerTitleBar: () => null }))

const onOpenChange = vi.fn()
const renderDrawer = (open = true) =>
  render(<UpgradeProDrawer open={open} onOpenChange={onOpenChange} />)
const payButton = () => screen.getByRole('button', { name: /Оплатить/ })

beforeEach(() => {
  vi.clearAllMocks()
})

describe('UpgradeProDrawer', () => {
  it('цена и план — из условий бэкенда', async () => {
    mocks.useMonetization.mockReturnValue({
      terms: { pro: { plan_name: 'supplier_pro', price: 900 } },
    })
    mocks.upgrade.mockResolvedValue(true)
    renderDrawer()

    expect(payButton()).toHaveTextContent('Оплатить · 900 ⭐ / мес')

    fireEvent.click(payButton())

    expect(mocks.upgrade).toHaveBeenCalledWith('supplier_pro')
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })

  it('оплата не прошла — окно остаётся открытым', async () => {
    mocks.useMonetization.mockReturnValue({
      terms: { pro: { plan_name: 'supplier_pro', price: 900 } },
    })
    mocks.upgrade.mockResolvedValue(false)
    renderDrawer()

    fireEvent.click(payButton())

    await waitFor(() => expect(mocks.upgrade).toHaveBeenCalled())
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('условий нет — запасной цены не показываем и оплатить нельзя', () => {
    mocks.useMonetization.mockReturnValue({ terms: null })
    renderDrawer()

    expect(payButton()).toHaveTextContent(/^Оплатить$/)
    expect(payButton()).toBeDisabled()
  })

  it('условия загружаются — кнопка оплаты занята', () => {
    mocks.useMonetization.mockReturnValue({ terms: null, isLoading: true })
    renderDrawer()

    const button = screen.getByRole('button')

    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')
  })

  it('условия не загрузились — ошибка и повтор запроса', () => {
    const refetch = vi.fn()
    mocks.useMonetization.mockReturnValue({ terms: null, isError: true, refetch })
    renderDrawer()

    expect(screen.getByRole('alert')).toHaveTextContent('Не удалось загрузить')

    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))

    expect(refetch).toHaveBeenCalledTimes(1)
    expect(payButton()).toBeDisabled()
  })

  it('пока окно закрыто, условия не запрашиваются', () => {
    mocks.useMonetization.mockReturnValue({ terms: null })
    renderDrawer(false)

    expect(mocks.useMonetization).toHaveBeenCalledWith({ skip: true })
  })
})
