import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import '@/shared/i18n/config'
import { SupplierTypesField } from './SupplierTypesField'

describe('SupplierTypesField · типы поставщика в форме профиля', () => {
  it('показывает ошибку под типами, когда ни один не выбран', () => {
    render(
      <SupplierTypesField
        options={['meat', 'poultry']}
        isLoading={false}
        selected={[]}
        disabled={false}
        error="Необходимо выбрать хотя бы один тип."
        onChange={vi.fn()}
      />
    )

    expect(screen.getByRole('alert')).toHaveTextContent('Необходимо выбрать хотя бы один тип.')
  })

  it('без ошибки показывает подсказку', () => {
    render(
      <SupplierTypesField
        options={['meat', 'poultry']}
        isLoading={false}
        selected={['meat']}
        disabled={false}
        onChange={vi.fn()}
      />
    )

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByText('Можно выбрать несколько направлений')).toBeInTheDocument()
  })
})
