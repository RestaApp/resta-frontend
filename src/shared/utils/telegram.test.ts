import { afterEach, describe, expect, it, vi } from 'vitest'
import { openExternalLink } from './telegram'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('openExternalLink', () => {
  it('в Telegram открывает ссылку его средствами — во внешнем браузере', () => {
    const openLink = vi.fn()
    vi.stubGlobal('Telegram', { WebApp: { version: '7.0', openLink } })

    expect(openExternalLink('https://veranda.by')).toBe(true)
    expect(openLink).toHaveBeenCalledWith('https://veranda.by')
  })

  it('клиент Telegram старше 6.1 открывать ссылки не умеет — оставляет это браузеру', () => {
    const openLink = vi.fn()
    vi.stubGlobal('Telegram', { WebApp: { version: '6.0', openLink } })

    expect(openExternalLink('https://veranda.by')).toBe(false)
    expect(openLink).not.toHaveBeenCalled()
  })

  it('вне Telegram оставляет ссылку браузеру', () => {
    expect(openExternalLink('https://veranda.by')).toBe(false)
  })
})
