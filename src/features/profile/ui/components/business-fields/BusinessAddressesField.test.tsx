import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import '@/shared/i18n/config'
import { BusinessAddressesField } from './BusinessAddressesField'

describe('BusinessAddressesField · адреса в форме профиля', () => {
  it('показывает ошибку под адресом, когда он не указан', () => {
    render(
      <BusinessAddressesField
        value={['']}
        disabled={false}
        isRestaurant
        error="Обязательное поле."
        onChange={vi.fn()}
      />
    )

    expect(screen.getByRole('alert')).toHaveTextContent('Обязательное поле.')
  })

  it('без ошибки заведению показана подсказка про несколько точек', () => {
    render(
      <BusinessAddressesField
        value={['Минск, ул. Немига, 5']}
        disabled={false}
        isRestaurant
        onChange={vi.fn()}
      />
    )

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(
      screen.getByText('Если у вас несколько точек, добавьте каждый адрес отдельно')
    ).toBeInTheDocument()
  })
})
