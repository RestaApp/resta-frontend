import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SubscriptionCard } from './SubscriptionCard'

// vi.mock хойстится выше импортов — спаи создаём через vi.hoisted.
const mocks = vi.hoisted(() => ({ useSupplierSubscription: vi.fn() }))

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock('../model/useSupplierSubscription', () => ({
  useSupplierSubscription: mocks.useSupplierSubscription,
}))
vi.mock('@/components/ui/help-hint', () => ({ HelpHint: () => null }))
vi.mock('./UpgradeProDrawer', () => ({ UpgradeProDrawer: () => null }))

const supplier = (overrides: Record<string, unknown>) =>
  mocks.useSupplierSubscription.mockReturnValue({
    isSupplier: true,
    isPro: false,
    subscription: null,
    monetizationEnabled: false,
    isLoading: false,
    ...overrides,
  })

describe('SubscriptionCard', () => {
  beforeEach(() => {
    mocks.useSupplierSubscription.mockReset()
  })

  it('монетизация выключена на бэкенде — предложения PRO нет', () => {
    supplier({ monetizationEnabled: false })

    const { container } = render(<SubscriptionCard />)

    expect(container).toBeEmptyDOMElement()
  })

  it('монетизация включена и подписки нет — показывает «Перейти на PRO»', () => {
    supplier({ monetizationEnabled: true })

    render(<SubscriptionCard />)

    expect(screen.getByText('monetization.pro.upgradeTitle')).toBeInTheDocument()
  })

  it('есть подписка — показывает статус PRO, а не предложение', () => {
    supplier({
      monetizationEnabled: true,
      isPro: true,
      subscription: { id: 1, status: 'active', days_remaining: 12 },
    })

    render(<SubscriptionCard />)

    expect(screen.getByText('monetization.pro.currentPlanPro')).toBeInTheDocument()
    expect(screen.queryByText('monetization.pro.upgradeTitle')).not.toBeInTheDocument()
    // Значок PRO — в шапке профиля, в карточке он не повторяется
    expect(screen.queryByText('monetization.pro.badge')).not.toBeInTheDocument()
  })

  it('не поставщик или данные ещё грузятся — ничего', () => {
    supplier({ isSupplier: false, monetizationEnabled: true })
    const { container, rerender } = render(<SubscriptionCard />)
    expect(container).toBeEmptyDOMElement()

    supplier({ isLoading: true, monetizationEnabled: true })
    rerender(<SubscriptionCard />)
    expect(container).toBeEmptyDOMElement()
  })
})
