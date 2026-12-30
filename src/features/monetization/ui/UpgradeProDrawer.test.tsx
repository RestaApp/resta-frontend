import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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
// Саму панель проверяет тест SupplierAnalyticsCard; здесь важно, какие числа ей дали.
vi.mock('./SupplierAnalyticsDashboard', () => ({
  SupplierAnalyticsDashboard: ({
    totalViews,
    breakdown,
  }: {
    totalViews: number
    breakdown: { current_month: { views: number } }
  }) => (
    <div>
      dashboard:{breakdown.current_month.views}/{totalViews}
    </div>
  ),
}))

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

  it('условия не загрузились — ошибка и повтор запроса, выше примера аналитики', () => {
    const refetch = vi.fn()
    mocks.useMonetization.mockReturnValue({ terms: null, isError: true, refetch })
    renderDrawer()

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('Не удалось загрузить')
    expect(
      alert.compareDocumentPosition(screen.getByText('Как выглядит аналитика на PRO')) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))

    expect(refetch).toHaveBeenCalledTimes(1)
    expect(payButton()).toBeDisabled()
  })

  it('под пунктами, которые название не объясняет, написано, что они дают', () => {
    mocks.useMonetization.mockReturnValue({
      terms: { pro: { plan_name: 'supplier_pro', price: 900 } },
    })
    renderDrawer()

    expect(screen.getAllByRole('listitem').map(item => item.textContent)).toEqual([
      'Аналитика просмотров и кликов',
      'Кто смотрел ваш профильВидно, какие заведения открывали ваш профиль и когда.',
      'Приоритет и выделение в спискеВаш профиль стоит выше в списке поставщиков, который видят заведения, а рядом с названием — значок.',
      'Прайс-лист в профилеВаш прайс-лист становится доступен заведениям. Без PRO они его не видят.',
      'Уведомления о новых заведениях в городеСообщим в приложении и в Telegram, как только в вашем городе появится новое заведение.',
    ])
  })

  it('показывает пример аналитики на выдуманных числах и говорит, что это пример', () => {
    mocks.useMonetization.mockReturnValue({
      terms: { pro: { plan_name: 'supplier_pro', price: 900 } },
    })
    renderDrawer()

    expect(screen.getByText('Как выглядит аналитика на PRO')).toBeInTheDocument()
    expect(screen.getByText('Пример')).toBeInTheDocument()
    expect(
      screen.getByText('Числа ниже выдуманы — так будет выглядеть ваша аналитика после оплаты.')
    ).toBeInTheDocument()
    expect(screen.getByText('dashboard:138/640')).toBeInTheDocument()
  })

  it('в примере есть и заведения, которые смотрели профиль: строки не нажимаются', () => {
    mocks.useMonetization.mockReturnValue({
      terms: { pro: { plan_name: 'supplier_pro', price: 900 } },
    })
    renderDrawer()

    const visitors = screen.getByText('Кто смотрел профиль за последние 30 дней')
      .parentElement as HTMLElement

    expect(
      within(visitors)
        .getAllByText(/^(Кафе|Бар|Пекарня) «/)
        .map(node => node.textContent)
    ).toEqual(['Кафе «Утро»', 'Бар «Погреб»', 'Пекарня «Колос»'])
    expect(within(visitors).queryByRole('button')).not.toBeInTheDocument()
  })

  it('пока окно закрыто, условия не запрашиваются', () => {
    mocks.useMonetization.mockReturnValue({ terms: null })
    renderDrawer(false)

    expect(mocks.useMonetization).toHaveBeenCalledWith({ skip: true })
  })
})
