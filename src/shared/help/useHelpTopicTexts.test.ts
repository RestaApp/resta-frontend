import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import '@/shared/i18n/config'
import type { BoostTerms, MonetizationTerms, Usage } from '@/services/api/subscriptionsApi'
import type { RoleCategory } from '@/shared/types/roles.types'
import { HELP_TOPICS, type HelpTopic } from './helpTopics'
import { useHelpTopicTexts, useHelpTopicTitle } from './useHelpTopicTexts'

// vi.mock хойстится выше импортов — спаи создаём через vi.hoisted.
const mocks = vi.hoisted(() => ({ useMonetization: vi.fn(), useRoleCategory: vi.fn() }))

vi.mock('@/shared/lib/monetization/useMonetization', () => ({
  useMonetization: mocks.useMonetization,
}))

vi.mock('@/shared/lib/hooks/useRoleCategory', () => ({
  useRoleCategory: mocks.useRoleCategory,
}))

const BODY =
  'Срочная смена поднимается в топ ленты и помечается ярким бейджем SOS — соискатели видят её первой. Закрывает смену в разы быстрее, когда человек нужен «на вчера».'
const EMPLOYEE_BODY =
  'Срочная просьба о замене поднимается в топ ленты и помечается ярким бейджем SOS — коллеги видят её первой. Так замена находится в разы быстрее, когда она нужна «на вчера».'

// Условия буста заведения — как их отдаёт бэкенд.
const boostTerms: BoostTerms = {
  price: 100,
  duration_hours: { replacement: 24, vacancy: 72 },
}

/** `usage` фазы бесплатных лимитов: столько бесплатных бустов в месяц даёт план. */
const freeBoosts = (limit: number): Usage => ({
  monthly_boosts: { used: 0, limit, remaining: limit },
})

// Бэкенд отдаёт `usage` только в фазе бесплатных лимитов; при полной монетизации — null.
const respond = (
  terms: MonetizationTerms | null,
  enabled = false,
  usage: Usage | null = enabled ? null : freeBoosts(1)
) => mocks.useMonetization.mockReturnValue({ enabled, terms, usage })

const respondBoost = (overrides: Partial<BoostTerms> = {}, usage?: Usage | null) =>
  respond({ boost: { ...boostTerms, ...overrides } }, usage === null, usage)

const as = (role: RoleCategory) => mocks.useRoleCategory.mockReturnValue(role)

const texts = (topic: HelpTopic) =>
  renderHook(() => ({ title: useHelpTopicTitle(topic), ...useHelpTopicTexts(topic) })).result
    .current

beforeEach(() => {
  mocks.useMonetization.mockReset()
  as('restaurant')
})

describe('useHelpTopicTexts · формулировка по роли', () => {
  beforeEach(() => respond(null))

  it('срочность: заведению — «смена», сотруднику — «замена»', () => {
    expect(texts('urgent')).toMatchObject({ title: 'Срочная смена', body: BODY })

    as('employee')
    expect(texts('urgent')).toMatchObject({ title: 'Срочная замена', body: EMPLOYEE_BODY })
  })

  it('лимиты: каждый читает про свои публикации', () => {
    expect(texts('limits').body).toContain('бесплатные вакансии, смены и бусты')

    as('employee')
    const { body } = texts('limits')
    expect(body).toContain('бесплатные замены и бусты')
    expect(body).not.toContain('ваканси')
  })

  it('принятие отклика: заведению — про открытие контактов, сотруднику — про обмен в Telegram', () => {
    expect(texts('accept').body).toContain('вам открываются его контакты')

    as('employee')
    const { body } = texts('accept')
    expect(body).toContain('Контактами вы обмениваетесь в уведомлениях Telegram')
    expect(body).not.toContain('заведени')
  })

  it('у темы без варианта роли — общий текст', () => {
    as('employee')

    expect(texts('accept').title).toBe('Принятие отклика')
  })

  it('заголовок условий монетизации не запрашивает: он нужен и закрытой иконке «?»', () => {
    mocks.useMonetization.mockClear()

    expect(renderHook(() => useHelpTopicTitle('urgent')).result.current).toBe('Срочная смена')
    expect(mocks.useMonetization).not.toHaveBeenCalled()
  })

  it('у каждой темы есть заголовок и текст для каждой её роли', () => {
    const topics = Object.keys(HELP_TOPICS) as HelpTopic[]

    for (const topic of topics) {
      for (const role of HELP_TOPICS[topic].roles) {
        as(role)
        const { title, body } = texts(topic)

        expect(title, `${topic} · ${role}`).not.toContain('help.')
        expect(body, `${topic} · ${role}`).not.toContain('help.')
      }
    }
  })
})

describe('useHelpTopicTexts · срочная смена, срок буста', () => {
  it('заведению — срок смены и срок вакансии', () => {
    respondBoost()

    expect(texts('urgent').body).toBe(
      `${BODY} Срочность действует 24 часа для смены и 72 часа для вакансии; потом буст можно включить снова.`
    )
  })

  it('сотруднику бэкенд отдаёт только срок замены — про вакансии текста нет', () => {
    as('employee')
    respondBoost({ duration_hours: { replacement: 24 } })

    const { body } = texts('urgent')

    expect(body).toBe(
      `${EMPLOYEE_BODY} Срочность действует 24 часа; потом буст можно включить снова.`
    )
    expect(body).not.toContain('ваканси')
  })

  it('роль публикует один тип — срок один, какой бы это ни был тип', () => {
    respondBoost({ duration_hours: { vacancy: 72 } })

    expect(texts('urgent').body).toBe(
      `${BODY} Срочность действует 72 часа; потом буст можно включить снова.`
    )
  })

  it('срок поменяли на бэкенде — текст меняется без правки переводов', () => {
    respondBoost({ duration_hours: { replacement: 48, vacancy: 96 } })

    expect(texts('urgent').body).toContain('48 часов для смены и 96 часов для вакансии')
  })

  it('срока нет — основной текст без фразы про срок', () => {
    respondBoost({ duration_hours: {} })

    expect(texts('urgent').body).toBe(BODY)
  })
})

describe('useHelpTopicTexts · срочная смена, оплата', () => {
  it('есть бесплатные бусты — их число и цена следующего', () => {
    respondBoost()

    expect(texts('urgent').paid).toBe('1 буст в месяц — бесплатно. Дальше — 100 ⭐ за каждый.')
  })

  it('цену и лимит поменяли в БД — текст меняется без правки переводов', () => {
    respondBoost({ price: 150 }, freeBoosts(3))

    expect(texts('urgent').paid).toBe('3 буста в месяц — бесплатно. Дальше — 150 ⭐ за каждый.')
  })

  it('полная монетизация (usage нет) — бесплатных бустов нет, каждый платный', () => {
    respondBoost({}, null)

    expect(texts('urgent').paid).toBe('Каждый буст — 100 ⭐.')
  })

  it('лимит бесплатных бустов в плане — ноль: каждый платный', () => {
    respondBoost({}, freeBoosts(0))

    expect(texts('urgent').paid).toBe('Каждый буст — 100 ⭐.')
  })

  it('цены нет — строки про оплату нет', () => {
    respondBoost({ price: null })

    expect(texts('urgent').paid).toBeNull()
  })

  it('лимита бустов в usage нет (бесплатные бусты не ограничены) — строки про оплату нет', () => {
    respondBoost({}, { monthly_replacements: { used: 0, limit: 1, remaining: 1 } })

    expect(texts('urgent').paid).toBeNull()
  })

  it('условия не пришли (загрузка, ошибка) — только основной текст', () => {
    respond(null)

    expect(texts('urgent')).toEqual({ title: 'Срочная смена', body: BODY, paid: null })
  })
})

describe('useHelpTopicTexts · PRO', () => {
  const pro = { plan_name: 'supplier_pro', price: 750 }

  it('при включённой монетизации — цена PRO с бэкенда', () => {
    respond({ pro }, true)
    expect(texts('pro').paid).toBe('750 ⭐ в месяц.')

    respond({ pro: { ...pro, price: 900 } }, true)
    expect(texts('pro').paid).toBe('900 ⭐ в месяц.')
  })

  it('монетизация выключена или цена не пришла — строки про оплату нет', () => {
    respond({ pro }, false)
    expect(texts('pro').paid).toBeNull()

    respond({}, true)
    expect(texts('pro').paid).toBeNull()
  })
})

describe('useHelpTopicTexts · темы без чисел', () => {
  it('тема без строки про оплату — null в любой фазе', () => {
    respond({}, true)

    expect(texts('limits')).toMatchObject({ title: 'Бесплатные лимиты', paid: null })
  })

  it('аналитика: строка только при включённой монетизации', () => {
    respond({}, false)
    expect(texts('analytics').paid).toBeNull()

    respond({}, true)
    expect(texts('analytics').paid).toBe('Доступно на PRO.')
  })
})
