import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import '@/shared/i18n/config'
import { SupplierCard, type SupplierCardData } from './SupplierCard'

const supplier: SupplierCardData = {
  id: 12,
  name: 'Свежая Рыба',
  bio: null,
  website: '',
  city: 'Минск',
  location: ['ул. Немига, 5'],
  email: '',
  phone: '',
  averageRating: 0,
  totalReviews: 0,
  photoUrl: null,
  supplierType: 'Рыба',
  supplierCategory: 'Продукты',
  serviceCategories: [],
  deliveryAvailable: true,
  proBadge: false,
}

describe('SupplierCard — значок PRO', () => {
  it('у поставщика с PRO значок стоит рядом с названием', () => {
    render(<SupplierCard supplier={{ ...supplier, proBadge: true }} onOpenDetails={vi.fn()} />)

    expect(screen.getByText('Свежая Рыба')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'PRO' })).toBeInTheDocument()
  })

  it('у поставщика без PRO значка нет', () => {
    render(<SupplierCard supplier={supplier} onOpenDetails={vi.fn()} />)

    expect(screen.getByText('Свежая Рыба')).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'PRO' })).not.toBeInTheDocument()
  })
})
