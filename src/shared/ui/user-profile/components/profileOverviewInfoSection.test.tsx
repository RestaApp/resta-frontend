import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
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

const mocks = vi.hoisted(() => ({ copyToClipboard: vi.fn() }))

vi.mock('@/shared/utils/clipboard', () => ({ copyToClipboard: mocks.copyToClipboard }))
vi.mock('@/shared/lib/hooks/useToast', () => ({ useToast: () => ({ showToast: vi.fn() }) }))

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

  it('нажатие на телефон копирует номер и учитывается как клик по контакту', () => {
    const onContactClick = vi.fn()
    mocks.copyToClipboard.mockResolvedValue(true)
    const contacts: ProfileInfoSection = {
      id: 'main',
      title: 'Контакты',
      rows: [
        {
          id: 'phone',
          label: 'Телефон',
          value: {
            kind: 'text',
            value: '+375 (29) 123-45-67',
            href: 'tel:+375291234567',
            copyText: '+375291234567',
          },
        },
      ],
    }
    render(
      <ProfileInfoSectionView section={contacts} variant="drawer" onContactClick={onContactClick} />
    )

    fireEvent.click(screen.getByRole('link', { name: '+375 (29) 123-45-67' }))

    expect(mocks.copyToClipboard).toHaveBeenCalledWith('+375291234567')
    expect(onContactClick).toHaveBeenCalledWith('phone')
  })

  it('нажатие на ник в Telegram учитывается как клик по контакту «telegram»', () => {
    const onContactClick = vi.fn()
    const contacts: ProfileInfoSection = {
      id: 'main',
      title: 'Контакты',
      rows: [
        {
          id: 'telegram',
          label: 'Telegram',
          value: { kind: 'text', value: '@veranda', href: 'https://t.me/veranda' },
        },
      ],
    }
    render(
      <ProfileInfoSectionView section={contacts} variant="drawer" onContactClick={onContactClick} />
    )

    fireEvent.click(screen.getByRole('link', { name: '@veranda' }))

    expect(onContactClick).toHaveBeenCalledWith('telegram')
  })

  it('строка без ссылки контактом не считается', () => {
    const onContactClick = vi.fn()
    render(
      <ProfileInfoSectionView section={section} variant="drawer" onContactClick={onContactClick} />
    )

    fireEvent.click(screen.getByText('Минск'))

    expect(onContactClick).not.toHaveBeenCalled()
  })
})
