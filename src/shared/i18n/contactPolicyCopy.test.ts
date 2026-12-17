import { describe, expect, it } from 'vitest'
import ru from './locales/ru.json'
import en from './locales/en.json'

describe('тексты о том, кто и когда видит контакты', () => {
  it('сотруднику при отклике сказано, что автор объявления получит его контакты', () => {
    expect(ru.shift.applyPrivacyTitle).toBe('Автор объявления получит ваши контакты')
    expect(ru.shift.applyPrivacyDescription).toContain('увидит сразу')
    expect(en.shift.applyPrivacyTitle).toBe('The listing author will get your contacts')
  })

  it('сотруднику сказано, кто видит его номер: при отклике — автор, в каталоге — заведения', () => {
    expect(ru.onboarding.telegram.copy.employee.phoneHint).toBe(
      'Номер видят те, кому ты откликнулся.'
    )
    expect(ru.profile.openToWorkDescription).toContain('смогут открыть ваши контакты')
    expect(en.onboarding.telegram.copy.employee.phoneHint).not.toContain('hidden')
  })

  it('сотруднику не обещано открыть контакты заведения после принятия: они доступны сразу', () => {
    expect(ru.feed.applicationSentSuccess).not.toContain('доступ к контактам')
    expect(ru.onboarding.complete.employee.features.chat).toContain('доступны сразу')
    expect(en.feed.applicationSentSuccess).not.toContain('access to contacts')
  })

  it('заведению: контакты кандидата — сразу после отклика, свои контакты сотрудники видят всегда', () => {
    expect(ru.help.accept.body).toContain('Контакты кандидата доступны вам сразу после отклика')
    expect(ru.help.accept.body).toContain('Ваши контакты сотрудники видят всегда')
    expect(ru.onboarding.telegram.copy.venue.phoneHint).toBe(
      'Номер виден сотрудникам в профиле заведения.'
    )
  })

  it('автору замены: контакты кандидата — сразу после отклика, свои открываются ему после принятия', () => {
    expect(ru.help.accept.body_employee).toContain(
      'Контакты кандидата доступны вам сразу после отклика'
    )
    expect(ru.help.accept.body_employee).toContain('ваши контакты открываются ему')
  })
})
