import { afterEach, describe, expect, it } from 'vitest'
import { setAppLanguage } from '@/shared/i18n/config'
import type { VacancyApiItem } from '@/services/api/shiftsApi'
import { formatBoostDeadline, isEditableOwnerListing } from './ownerShiftDisplay'

const vacancy = (overrides: Partial<VacancyApiItem> = {}): VacancyApiItem =>
  ({
    id: 1,
    title: 'Повар',
    status: 'open',
    shift_type: 'vacancy',
    ...overrides,
  }) as VacancyApiItem

describe('isEditableOwnerListing', () => {
  it.each(['filled', 'completed', 'cancelled', 'canceled', 'closed'])(
    'запрещает редактирование для статуса %s',
    status => {
      expect(isEditableOwnerListing(vacancy({ status }))).toBe(false)
    }
  )

  it('запрещает редактирование, если кандидат уже выбран', () => {
    expect(
      isEditableOwnerListing(
        vacancy({
          selected_applicant: {
            user_id: 2,
            full_name: 'Иван Петров',
          },
        })
      )
    ).toBe(false)
  })

  it.each(['open', undefined])('разрешает редактирование активной публикации', status => {
    expect(isEditableOwnerListing(vacancy({ status }))).toBe(true)
  })

  it('разрешает редактирование срочной активной публикации', () => {
    expect(isEditableOwnerListing(vacancy({ urgent: true }))).toBe(true)
  })
})

describe('formatBoostDeadline', () => {
  // Локальное время машины: формат не должен зависеть от часового пояса CI.
  const boostedUntil = new Date(2026, 11, 5, 14, 30).toISOString()

  afterEach(async () => {
    await setAppLanguage('ru')
  })

  it('показывает день и время окончания буста', () => {
    expect(formatBoostDeadline(boostedUntil)).toBe('5 дек., 14:30')
  })

  it('следует языку приложения', async () => {
    await setAppLanguage('en')

    expect(formatBoostDeadline(boostedUntil)).toBe('5 Dec, 14:30')
  })

  it('понимает формат дат бэкенда', () => {
    expect(formatBoostDeadline('2026-12-05 14:30:00 +0300')).toBe(
      formatBoostDeadline('2026-12-05T14:30:00+03:00')
    )
    expect(formatBoostDeadline('2026-12-05 14:30:00 +0300')).not.toBe('')
  })

  it.each([null, undefined, '', 'не дата'])('без даты (%s) — пусто', value => {
    expect(formatBoostDeadline(value)).toBe('')
  })
})
