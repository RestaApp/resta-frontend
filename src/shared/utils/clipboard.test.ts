import { afterEach, describe, expect, it, vi } from 'vitest'
import { copyToClipboard } from './clipboard'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('copyToClipboard', () => {
  it('кладёт текст в буфер обмена и сообщает об успехе', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })

    await expect(copyToClipboard('+375291234567')).resolves.toBe(true)
    expect(writeText).toHaveBeenCalledWith('+375291234567')
  })

  it('сообщает о неудаче, если браузер запретил запись в буфер', async () => {
    vi.stubGlobal('navigator', {
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error('NotAllowedError')) },
    })

    await expect(copyToClipboard('+375291234567')).resolves.toBe(false)
  })

  it('сообщает о неудаче, если буфера обмена в окружении нет', async () => {
    vi.stubGlobal('navigator', {})

    await expect(copyToClipboard('+375291234567')).resolves.toBe(false)
  })
})
