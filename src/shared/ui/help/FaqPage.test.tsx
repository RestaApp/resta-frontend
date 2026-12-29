import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import '@/shared/i18n/config'
import type { Usage } from '@/services/api/subscriptionsApi'
import type { RoleCategory } from '@/shared/types/roles.types'
import { FaqPage } from './FaqPage'

// vi.mock хойстится выше импортов — спаи создаём через vi.hoisted.
const mocks = vi.hoisted(() => ({ useMonetization: vi.fn(), useRoleCategory: vi.fn() }))

vi.mock('@/shared/lib/monetization/useMonetization', () => ({
  useMonetization: mocks.useMonetization,
}))
vi.mock('@/shared/lib/hooks/useRoleCategory', () => ({
  useRoleCategory: mocks.useRoleCategory,
}))
// jsdom не реализует window.scrollTo — сброс прокрутки к проверяемому не относится.
vi.mock('@/shared/ui/appScroll', () => ({ resetAppScroll: vi.fn() }))

const FREE_LIMITS: Usage = { monthly_replacements: { used: 0, limit: 1, remaining: 1 } }

const renderFaq = (role: RoleCategory, usage: Usage | null) => {
  mocks.useRoleCategory.mockReturnValue(role)
  mocks.useMonetization.mockReturnValue({ enabled: usage === null, usage, terms: null })
  render(<FaqPage onBack={vi.fn()} />)
}

const topicTitles = () => screen.getAllByRole('heading', { level: 2 }).map(h => h.textContent)

beforeEach(() => {
  mocks.useMonetization.mockReset()
  mocks.useRoleCategory.mockReset()
})

describe('FaqPage · темы по роли и фазе монетизации', () => {
  it('сотрудник в фазе бесплатных лимитов видит темы про публикации, включая лимиты', () => {
    renderFaq('employee', FREE_LIMITS)

    expect(topicTitles()).toEqual([
      'Срочная замена',
      'Бесплатные лимиты',
      'Принятие отклика',
      'Показатели публикации',
    ])
  })

  it('при полной монетизации бесплатных лимитов нет — темы про них тоже', () => {
    renderFaq('restaurant', null)

    expect(topicTitles()).toEqual([
      'Срочная смена',
      'Принятие отклика',
      'Показатели заведения',
      'Показатели публикации',
      'Найм за месяц',
    ])
  })

  it('поставщик видит свои темы; лимиты публикаций к нему не относятся', () => {
    renderFaq('supplier', FREE_LIMITS)

    expect(topicTitles()).toEqual(['PRO для поставщиков', 'Прайс-лист', 'Аналитика профиля'])
  })
})
