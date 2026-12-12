import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import '@/shared/i18n/config'
import { ContactRevealPackagesDrawer } from './ContactRevealPackagesDrawer'

// vi.mock хойстится выше импортов — спаи создаём через vi.hoisted.
const mocks = vi.hoisted(() => ({
  useMonetization: vi.fn(),
  checkout: vi.fn(),
  openTelegramInvoice: vi.fn(),
  showToast: vi.fn(),
}))

vi.mock('@/shared/lib/monetization/useMonetization', () => ({
  useMonetization: mocks.useMonetization,
}))
vi.mock('@/services/api/purchasesApi', () => ({
  usePurchaseCheckoutMutation: () => [mocks.checkout],
}))
vi.mock('@/shared/utils/telegram', () => ({ openTelegramInvoice: mocks.openTelegramInvoice }))
vi.mock('@/shared/lib/hooks/useToast', () => ({ useToast: () => ({ showToast: mocks.showToast }) }))
vi.mock('@/shared/utils/haptics', () => ({ triggerHapticFeedback: vi.fn() }))
// Лёгкие заглушки UI: drawer рендерит контент только когда открыт.
vi.mock('@/components/ui/drawer', () => ({
  Drawer: ({ open, children }: { open: boolean; children: ReactNode }) =>
    open ? <div>{children}</div> : null,
  DrawerBody: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DrawerFrame: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}))
vi.mock('@/components/ui/drawer-title-bar', () => ({ DrawerTitleBar: () => null }))

const PACKAGES = [
  { purchase_type: 'contact_reveal_pack_10', quantity: 10, price: 250 },
  { purchase_type: 'contact_reveal_pack_30', quantity: 30, price: 600 },
]

const onOpenChange = vi.fn()
const onPurchased = vi.fn().mockResolvedValue(undefined)
const renderDrawer = () =>
  render(<ContactRevealPackagesDrawer open onOpenChange={onOpenChange} onPurchased={onPurchased} />)
const packageButton = (quantity: number) =>
  screen.getByRole('button', { name: new RegExp(`^${quantity} открытий`) })

beforeEach(() => {
  vi.clearAllMocks()
  mocks.useMonetization.mockReturnValue({ terms: { contact_reveal_packages: PACKAGES } })
  mocks.checkout.mockReturnValue({
    unwrap: () => Promise.resolve({ data: { invoice_url: 'https://t.me/$invoice' } }),
  })
})

describe('ContactRevealPackagesDrawer', () => {
  it('состав и цены пакетов — из условий бэкенда', () => {
    renderDrawer()

    expect(screen.getAllByRole('button')).toHaveLength(2)
    expect(packageButton(10)).toHaveTextContent('250')
    expect(packageButton(30)).toHaveTextContent('600')
  })

  it('условий нет — пакетов не показываем', () => {
    mocks.useMonetization.mockReturnValue({ terms: null })
    renderDrawer()

    expect(screen.queryAllByRole('button')).toHaveLength(0)
  })

  it('условия загружаются — индикатор загрузки вместо пакетов', () => {
    mocks.useMonetization.mockReturnValue({ terms: null, isLoading: true })
    renderDrawer()

    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.queryAllByRole('button')).toHaveLength(0)
  })

  it('условия не загрузились — ошибка и повтор запроса', () => {
    const refetch = vi.fn()
    mocks.useMonetization.mockReturnValue({ terms: null, isError: true, refetch })
    renderDrawer()

    expect(screen.getByRole('alert')).toHaveTextContent('Не удалось загрузить')

    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))

    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it('число открытий склоняется: количество в пакете приходит с бэкенда', () => {
    mocks.useMonetization.mockReturnValue({
      terms: {
        contact_reveal_packages: [
          { purchase_type: 'contact_reveal_pack_10', quantity: 21, price: 500 },
          { purchase_type: 'contact_reveal_pack_30', quantity: 3, price: 90 },
        ],
      },
    })
    renderDrawer()

    expect(screen.getByRole('button', { name: /^21 открытие/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^3 открытия/ })).toBeInTheDocument()
  })

  it('покупка выбранного пакета: счёт → оплата → открытие контакта', async () => {
    mocks.openTelegramInvoice.mockResolvedValue('paid')
    renderDrawer()

    fireEvent.click(packageButton(30))

    await waitFor(() => expect(onPurchased).toHaveBeenCalled())
    expect(mocks.checkout).toHaveBeenCalledWith({ purchase_type: 'contact_reveal_pack_30' })
    expect(mocks.openTelegramInvoice).toHaveBeenCalledWith('https://t.me/$invoice')
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('оплату отменили — окно остаётся, показываем сообщение', async () => {
    mocks.openTelegramInvoice.mockResolvedValue('cancelled')
    renderDrawer()

    fireEvent.click(packageButton(10))

    await waitFor(() => expect(mocks.showToast).toHaveBeenCalledWith('Оплата отменена', 'info'))
    expect(onPurchased).not.toHaveBeenCalled()
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('счёт создать не удалось — сообщение об ошибке', async () => {
    mocks.checkout.mockReturnValue({ unwrap: () => Promise.reject(new Error('boom')) })
    renderDrawer()

    fireEvent.click(packageButton(10))

    await waitFor(() => expect(mocks.showToast).toHaveBeenCalledWith(expect.any(String), 'error'))
  })
})
