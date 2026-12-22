import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, renderHook } from '@testing-library/react'
import { STORAGE_KEYS } from '@/shared/constants/storage'

const { setAppLanguage, telegram } = vi.hoisted(() => ({
  setAppLanguage: vi.fn(),
  telegram: { languageCode: 'en' as string | null },
}))

vi.mock('@/shared/utils/telegram', () => ({
  getTelegramLanguageCode: () => telegram.languageCode,
}))
vi.mock('@/shared/i18n/config', () => ({
  setAppLanguage,
  telegramCodeToLocale: (code: string | null) => (code === 'en' ? 'en' : 'ru'),
}))

import { useTelegramAutoLocale } from './useTelegramAutoLocale'

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  telegram.languageCode = 'en'
  setAppLanguage.mockResolvedValue(undefined)
})

afterEach(() => cleanup())

describe('useTelegramAutoLocale', () => {
  it('вход не состоялся, язык не выбран — берётся язык устройства Telegram', () => {
    renderHook(() => useTelegramAutoLocale(true))

    expect(setAppLanguage).toHaveBeenCalledWith('en')
  })

  it('вход не состоялся, язык уже выбран — остаётся выбранный', () => {
    localStorage.setItem(STORAGE_KEYS.LOCALE, 'ru')

    renderHook(() => useTelegramAutoLocale(true))

    expect(setAppLanguage).not.toHaveBeenCalled()
  })

  it('пока вход идёт или состоялся, язык не трогается — его задаст профиль', () => {
    renderHook(() => useTelegramAutoLocale(false))

    expect(setAppLanguage).not.toHaveBeenCalled()
  })
})
