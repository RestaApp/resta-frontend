import { describe, it, expect, beforeEach, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { useEffect, type ReactNode } from 'react'
import { PurchaseFlowProvider } from './PurchaseFlowProvider'
import { usePurchaseFlow } from '@/shared/lib/monetization/purchaseFlowContext'
import type { PaymentRequiredInfo } from '@/shared/lib/monetization/paymentRequired'
import type { Purchase } from '@/services/api/purchasesApi'

// vi.mock хойстится выше импортов — спаи создаём через vi.hoisted.
const mocks = vi.hoisted(() => ({
  showToast: vi.fn(),
  triggerHapticFeedback: vi.fn(),
  checkout: vi.fn(),
  fetchPurchases: vi.fn(),
  openTelegramInvoice: vi.fn(),
}))

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock('@/store/hooks', () => ({ useAppSelector: () => 'venue' }))
vi.mock('@/shared/lib/hooks/useToast', () => ({ useToast: () => ({ showToast: mocks.showToast }) }))
vi.mock('@/shared/utils/haptics', () => ({ triggerHapticFeedback: mocks.triggerHapticFeedback }))
vi.mock('@/shared/utils/telegram', () => ({ openTelegramInvoice: mocks.openTelegramInvoice }))
vi.mock('@/services/api/purchasesApi', () => ({
  usePurchaseCheckoutMutation: () => [mocks.checkout],
  useLazyGetPurchasesQuery: () => [mocks.fetchPurchases],
}))

// Лёгкие заглушки UI: drawer рендерит контент только когда открыт.
vi.mock('@/components/ui/drawer', () => ({
  Drawer: ({ open, children }: { open: boolean; children: ReactNode }) =>
    open ? <div data-testid="drawer">{children}</div> : null,
  DrawerBody: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DrawerFooter: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DrawerFrame: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}))
vi.mock('@/components/ui/drawer-title-bar', () => ({
  DrawerTitleBar: ({ onClose }: { onClose: () => void }) => (
    <button data-testid="drawer-close" onClick={onClose}>
      close
    </button>
  ),
}))
vi.mock('@/components/ui/button', () => ({
  Button: ({
    children,
    onClick,
    disabled,
  }: {
    children: ReactNode
    onClick?: () => void
    disabled?: boolean
  }) => (
    <button data-testid="pay" onClick={onClick} disabled={disabled}>
      {children}
    </button>
  ),
}))

const INFO: PaymentRequiredInfo = {
  purchaseType: 'vacancy_slot',
  price: 50,
  upgradeAvailable: true,
}

// Покупка, которая была у пользователя до оплаты, и та, что появляется после неё.
const OLD_SLOT: Purchase = {
  id: 10,
  purchase_type: 'vacancy_slot',
  status: 'succeeded',
  stars_paid: 50,
  consumed: true,
  consumed_at: '2026-12-01T10:00:00Z',
  created_at: '2026-12-01T09:00:00Z',
}
const NEW_SLOT: Purchase = { ...OLD_SLOT, id: 11, consumed: false, consumed_at: null }

const purchasesAre = (purchases: Purchase[]) => ({
  unwrap: () => Promise.resolve({ success: true, data: purchases }),
})

// Захватываем requestPurchase из контекста провайдера (в эффекте, не в render).
const flow: { requestPurchase: (info: PaymentRequiredInfo) => Promise<boolean> } = {
  requestPurchase: () => Promise.resolve(false),
}
function Capture() {
  const ctx = usePurchaseFlow()
  useEffect(() => {
    flow.requestPurchase = ctx.requestPurchase
  }, [ctx.requestPurchase])
  return null
}

const renderProvider = () =>
  render(
    <PurchaseFlowProvider>
      <Capture />
    </PurchaseFlowProvider>
  )

beforeEach(() => {
  vi.clearAllMocks()
  mocks.openTelegramInvoice.mockResolvedValue('paid')
  mocks.fetchPurchases.mockReturnValue(purchasesAre([OLD_SLOT]))
  mocks.checkout.mockImplementation(() => ({
    unwrap: () => Promise.resolve({ data: { invoice_url: 'tg://invoice' } }),
  }))
})

describe('PurchaseFlowProvider', () => {
  it('открывает drawer и резолвит true при успешной оплате', async () => {
    renderProvider()

    let result!: Promise<boolean>
    act(() => {
      result = flow.requestPurchase(INFO)
    })

    expect(screen.getByTestId('drawer')).toBeInTheDocument()

    await act(async () => {
      fireEvent.click(screen.getByTestId('pay'))
      await result
    })

    await expect(result).resolves.toBe(true)
    expect(mocks.checkout).toHaveBeenCalledWith({ purchase_type: 'vacancy_slot' })
    expect(mocks.triggerHapticFeedback).toHaveBeenCalledWith('success')
    expect(screen.queryByTestId('drawer')).not.toBeInTheDocument()
  })

  it('резолвит false при закрытии drawer', async () => {
    renderProvider()

    let result!: Promise<boolean>
    act(() => {
      result = flow.requestPurchase(INFO)
    })

    await act(async () => {
      fireEvent.click(screen.getByTestId('drawer-close'))
      await result
    })

    await expect(result).resolves.toBe(false)
    expect(mocks.checkout).not.toHaveBeenCalled()
  })

  it('single-flight: новый запрос резолвит предыдущий как false', async () => {
    renderProvider()

    let first!: Promise<boolean>
    act(() => {
      first = flow.requestPurchase(INFO)
    })

    let second!: Promise<boolean>
    act(() => {
      second = flow.requestPurchase({
        purchaseType: 'urgent_boost',
        price: 100,
        upgradeAvailable: true,
      })
    })

    await expect(first).resolves.toBe(false)
    expect(second).toBeInstanceOf(Promise)
  })

  it('при отмене инвойса показывает тост и оставляет drawer открытым', async () => {
    renderProvider()
    mocks.openTelegramInvoice.mockResolvedValue('cancelled')

    let result!: Promise<boolean>
    act(() => {
      result = flow.requestPurchase(INFO)
    })

    await act(async () => {
      fireEvent.click(screen.getByTestId('pay'))
      await Promise.resolve()
    })

    expect(mocks.showToast).toHaveBeenCalledWith('monetization.purchase.cancelled', 'info')
    expect(screen.getByTestId('drawer')).toBeInTheDocument()
    void result
  })

  it('при ошибке checkout показывает тост ошибки и не вызывает инвойс', async () => {
    renderProvider()
    mocks.checkout.mockImplementation(() => ({
      unwrap: () => Promise.reject(new Error('boom')),
    }))

    let result!: Promise<boolean>
    act(() => {
      result = flow.requestPurchase(INFO)
    })

    await act(async () => {
      fireEvent.click(screen.getByTestId('pay'))
      await Promise.resolve()
    })

    expect(mocks.showToast).toHaveBeenCalledWith('monetization.purchase.error', 'error')
    expect(mocks.openTelegramInvoice).not.toHaveBeenCalled()
    expect(screen.getByTestId('drawer')).toBeInTheDocument()
    void result
  })

  it('список покупок перед оплатой не получен — оплата не начинается', async () => {
    renderProvider()
    mocks.fetchPurchases.mockReturnValue({ unwrap: () => Promise.reject(new Error('сеть')) })

    act(() => {
      void flow.requestPurchase(INFO)
    })
    await act(async () => {
      fireEvent.click(screen.getByTestId('pay'))
      await Promise.resolve()
    })

    expect(mocks.showToast).toHaveBeenCalledWith('monetization.purchase.error', 'error')
    expect(mocks.checkout).not.toHaveBeenCalled()
  })
})

describe('PurchaseFlowProvider · покупка оплачена, но сервер её ещё не применил', () => {
  // Слот оплачен: окно открыто, «Купить», Telegram отвечает `paid`.
  beforeEach(async () => {
    renderProvider()
    let paid!: Promise<boolean>
    act(() => {
      paid = flow.requestPurchase(INFO)
    })
    await act(async () => {
      fireEvent.click(screen.getByTestId('pay'))
      await paid
    })
  })

  it('платёж до сервера не дошёл — окно второй раз не открывается, действие можно повторять', async () => {
    let again!: Promise<boolean>
    await act(async () => {
      again = flow.requestPurchase(INFO)
      await again
    })

    await expect(again).resolves.toBe(true)
    expect(screen.queryByTestId('drawer')).not.toBeInTheDocument()
    expect(mocks.checkout).toHaveBeenCalledTimes(1)
  })

  it('платёж дошёл, покупка ждёт применения — окно не открывается', async () => {
    mocks.fetchPurchases.mockReturnValue(purchasesAre([NEW_SLOT, OLD_SLOT]))

    let again!: Promise<boolean>
    await act(async () => {
      again = flow.requestPurchase(INFO)
      await again
    })

    await expect(again).resolves.toBe(true)
    expect(screen.queryByTestId('drawer')).not.toBeInTheDocument()
  })

  it('оплаченная покупка уже потрачена — за следующую окно открывается снова', async () => {
    mocks.fetchPurchases.mockReturnValue(
      purchasesAre([{ ...NEW_SLOT, consumed: true, consumed_at: '2026-12-02T10:00:00Z' }, OLD_SLOT])
    )

    await act(async () => {
      void flow.requestPurchase(INFO)
      await Promise.resolve()
    })

    expect(screen.getByTestId('drawer')).toBeInTheDocument()
  })

  it('оплата одной покупки не отменяет окно для другой', async () => {
    act(() => {
      void flow.requestPurchase({
        purchaseType: 'urgent_boost',
        price: 100,
        upgradeAvailable: true,
      })
    })

    expect(screen.getByTestId('drawer')).toBeInTheDocument()
  })
})
