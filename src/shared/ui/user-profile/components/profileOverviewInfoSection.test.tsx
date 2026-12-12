import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import '@/shared/i18n/config'
import type { ProfileInfoSection } from '../buildProfileViewModel'
import { ProfileInfoSectionView } from './profileOverviewInfoSection'

const section: ProfileInfoSection = {
  id: 'about',
  title: 'О себе',
  rows: [
    { id: 'city', label: 'Город', value: { kind: 'text', value: 'Минск' } },
    {
      id: 'specializations',
      label: 'Специализации',
      value: { kind: 'tags', values: [{ id: 'grill', label: 'Гриль' }] },
    },
  ],
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('ProfileInfoSectionView', () => {
  it('строки с текстом и с тегами рендерятся без предупреждения React о ключах списка', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})

    render(<ProfileInfoSectionView section={section} variant="drawer" />)

    expect(screen.getByText('Минск')).toBeInTheDocument()
    expect(screen.getByText('Гриль')).toBeInTheDocument()
    expect(consoleError).not.toHaveBeenCalled()
  })
})
