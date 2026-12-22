import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import '@/shared/i18n/config'
import { SupplierCategorySelector } from './SupplierCategorySelector'

// vi.mock хойстится выше импортов — состояние запроса типов создаём через vi.hoisted.
const mocks = vi.hoisted(() => ({
  types: {
    supplierTypes: [] as string[],
    isLoading: false,
    isFetching: false,
    error: undefined as unknown,
    refetch: vi.fn(),
  },
}))

vi.mock('../../../model/hooks/useSupplierTypes', () => ({ useSupplierTypes: () => mocks.types }))

const onContinue = vi.fn()

beforeEach(() => {
  vi.clearAllMocks()
  mocks.types.supplierTypes = ['meat', 'dairy']
  mocks.types.isFetching = false
  mocks.types.error = undefined
  render(
    <SupplierCategorySelector
      categories={['products', 'logistics']}
      onContinue={onContinue}
      onBack={vi.fn()}
    />
  )
})

describe('SupplierCategorySelector · типы обязательны', () => {
  it('категория выбрана, типы нет — подсказка просит выбрать тип, кнопка недоступна', () => {
    fireEvent.click(screen.getByRole('button', { name: 'Выбрать категорию поставщика: Товары' }))

    expect(screen.getByText('выберите хотя бы один')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Продолжить' })).toBeDisabled()
  })

  it('выбран тип — кнопка отправляет категорию и типы', async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Выбрать категорию поставщика: Товары' }))
    fireEvent.click(screen.getByRole('button', { name: 'Выбрать: Мясо' }))
    fireEvent.click(screen.getByRole('button', { name: 'Продолжить' }))

    await waitFor(() => expect(onContinue).toHaveBeenCalledWith('products', ['meat']))
  })

  it('смена категории сбрасывает типы — кнопка снова недоступна', () => {
    fireEvent.click(screen.getByRole('button', { name: 'Выбрать категорию поставщика: Товары' }))
    fireEvent.click(screen.getByRole('button', { name: 'Выбрать: Мясо' }))
    fireEvent.click(screen.getByRole('button', { name: 'Выбрать категорию поставщика: Логистика' }))

    expect(screen.getByRole('button', { name: 'Продолжить' })).toBeDisabled()
  })
})

describe('SupplierCategorySelector · типы не загрузились', () => {
  it('показывает ошибку и «Повторить», который запрашивает типы заново', () => {
    mocks.types.supplierTypes = []
    mocks.types.error = { status: 500 }
    fireEvent.click(screen.getByRole('button', { name: 'Выбрать категорию поставщика: Товары' }))

    expect(screen.getByText('Не удалось загрузить типы поставщиков')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    expect(mocks.types.refetch).toHaveBeenCalledTimes(1)
  })
})
