import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import '@/shared/i18n/config'
import type { AnalyticsVisitor } from '@/services/api/analyticsApi'
import { SupplierVisitors } from './SupplierVisitors'

// vi.mock хойстится выше импортов — спаи создаём через vi.hoisted.
const mocks = vi.hoisted(() => ({
  useGetVisitorPagesInfiniteQuery: vi.fn(),
  openGlobalUserProfile: vi.fn(),
  fetchNextPage: vi.fn(),
}))

vi.mock('@/services/api/analyticsApi', () => ({
  useGetVisitorPagesInfiniteQuery: mocks.useGetVisitorPagesInfiniteQuery,
}))
vi.mock('@/shared/navigation/overlayContextHooks', () => ({
  useDetailOverlay: () => ({ openGlobalUserProfile: mocks.openGlobalUserProfile }),
}))
// Лёгкие заглушки UI: шторка рендерит содержимое, только когда открыта.
vi.mock('@/components/ui/drawer', () => ({
  Drawer: ({ open, children }: { open: boolean; children: ReactNode }) =>
    open ? <div role="dialog">{children}</div> : null,
  DrawerBody: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DrawerFrame: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}))
vi.mock('@/components/ui/drawer-title-bar', () => ({ DrawerTitleBar: () => null }))

const visitor = (id: number, name: string): AnalyticsVisitor => ({
  restaurant: { id, name, city: 'Минск', restaurant_profile: { restaurant_format: 'cafe' } },
  last_visit_at: '2026-12-29T18:00:00',
})

const fourVisitors = [
  visitor(1, 'Кафе Утро'),
  visitor(2, 'Бар Погреб'),
  visitor(3, 'Пекарня Колос'),
  visitor(4, 'Бистро Париж'),
]

const loaded = (visitors: AnalyticsVisitor[], extra = {}) => ({
  data: { pages: [{ success: true, data: visitors }] },
  isError: false,
  hasNextPage: false,
  isFetchingNextPage: false,
  fetchNextPage: mocks.fetchNextPage,
  ...extra,
})

const NAMES = /^(Кафе Утро|Бар Погреб|Пекарня Колос|Бистро Париж)$/
const namesIn = (element: HTMLElement) =>
  within(element)
    .getAllByText(NAMES)
    .map(node => node.textContent)

beforeEach(() => {
  vi.clearAllMocks()
})

describe('SupplierVisitors', () => {
  it('пока список не пришёл — карточка с подписью и индикатором загрузки', () => {
    mocks.useGetVisitorPagesInfiniteQuery.mockReturnValue({ data: undefined, isError: false })

    render(<SupplierVisitors />)

    expect(screen.getByText('Кто смотрел профиль за последние 30 дней')).toBeInTheDocument()
    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  it('список не загрузился — сообщение об ошибке', () => {
    mocks.useGetVisitorPagesInfiniteQuery.mockReturnValue({ data: undefined, isError: true })

    render(<SupplierVisitors />)

    expect(screen.getByRole('alert')).toBeInTheDocument()
  })

  it('никто не заходил — одна строка об этом', () => {
    mocks.useGetVisitorPagesInfiniteQuery.mockReturnValue(loaded([]))

    render(<SupplierVisitors />)

    expect(
      screen.getByText('За последние 30 дней заведения ваш профиль не открывали.')
    ).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('заведений три — все в карточке, кнопки «Показать все» нет', () => {
    mocks.useGetVisitorPagesInfiniteQuery.mockReturnValue(loaded(fourVisitors.slice(0, 3)))

    const { container } = render(<SupplierVisitors />)

    expect(namesIn(container)).toEqual(['Кафе Утро', 'Бар Погреб', 'Пекарня Колос'])
    expect(screen.queryByRole('button', { name: 'Показать все' })).not.toBeInTheDocument()
  })

  it('нажатие на заведение в карточке открывает его профиль', () => {
    mocks.useGetVisitorPagesInfiniteQuery.mockReturnValue(loaded(fourVisitors.slice(0, 3)))
    render(<SupplierVisitors />)

    fireEvent.click(screen.getByRole('button', { name: /Бар Погреб/ }))

    expect(mocks.openGlobalUserProfile).toHaveBeenCalledWith(2)
  })

  it('заведений больше трёх — в карточке три последних, все — в шторке по кнопке «Показать все»', () => {
    mocks.useGetVisitorPagesInfiniteQuery.mockReturnValue(loaded(fourVisitors))
    const { container } = render(<SupplierVisitors />)

    expect(namesIn(container)).toEqual(['Кафе Утро', 'Бар Погреб', 'Пекарня Колос'])
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Показать все' }))

    expect(namesIn(screen.getByRole('dialog'))).toEqual([
      'Кафе Утро',
      'Бар Погреб',
      'Пекарня Колос',
      'Бистро Париж',
    ])
  })

  it('нажатие на заведение в шторке закрывает её и открывает профиль', () => {
    mocks.useGetVisitorPagesInfiniteQuery.mockReturnValue(loaded(fourVisitors))
    render(<SupplierVisitors />)
    fireEvent.click(screen.getByRole('button', { name: 'Показать все' }))

    fireEvent.click(screen.getByRole('button', { name: /Бистро Париж/ }))

    expect(mocks.openGlobalUserProfile).toHaveBeenCalledWith(4)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('есть следующая страница — «Показать ещё» в шторке запрашивает её', () => {
    mocks.useGetVisitorPagesInfiniteQuery.mockReturnValue(
      loaded(fourVisitors, { hasNextPage: true })
    )
    render(<SupplierVisitors />)
    fireEvent.click(screen.getByRole('button', { name: 'Показать все' }))

    fireEvent.click(screen.getByRole('button', { name: 'Показать ещё' }))

    expect(mocks.fetchNextPage).toHaveBeenCalledTimes(1)
  })

  it('страниц несколько — заведения всех полученных страниц идут подряд', () => {
    mocks.useGetVisitorPagesInfiniteQuery.mockReturnValue({
      ...loaded([]),
      data: {
        pages: [
          { success: true, data: fourVisitors.slice(0, 2) },
          { success: true, data: fourVisitors.slice(2) },
        ],
      },
    })
    render(<SupplierVisitors />)

    fireEvent.click(screen.getByRole('button', { name: 'Показать все' }))

    expect(namesIn(screen.getByRole('dialog'))).toEqual([
      'Кафе Утро',
      'Бар Погреб',
      'Пекарня Колос',
      'Бистро Париж',
    ])
  })
})
