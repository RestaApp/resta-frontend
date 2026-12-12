import { describe, expect, it } from 'vitest'
import ru from './locales/ru.json'
import en from './locales/en.json'

describe('тексты доступа сотрудника к контактам заведения', () => {
  it('не обещает открыть уже доступные контакты после принятия отклика', () => {
    expect(ru.feed.applicationSentSuccess).not.toContain('доступ к контактам')
    expect(ru.shift.applyPrivacyDescription).toBe('Контакты заведения доступны в его профиле.')
    expect(ru.onboarding.complete.employee.features.chat).toContain('доступны сразу')

    expect(en.feed.applicationSentSuccess).not.toContain('access to contacts')
    expect(en.shift.applyPrivacyDescription).toContain('available')
  })

  it('заведению: его контакты сотрудники видят всегда, контакты кандидата — после принятия', () => {
    expect(ru.help.accept.body).toContain('Ваши контакты сотрудники видят всегда')
    expect(ru.help.accept.body).toContain('вам открываются его контакты')
  })

  it('сотруднику: контакты коллеги в приложении не открываются — только в Telegram', () => {
    expect(ru.help.accept.body_employee).toContain('в уведомлениях Telegram')
    expect(ru.help.accept.body_employee).not.toContain('открываются')
  })
})
