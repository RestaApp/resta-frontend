import { describe, it, expect } from 'vitest'
import { isHttpUrl, normalizeExternalUrl } from './externalUrl'

describe('normalizeExternalUrl', () => {
  it('адрес без схемы дополняет до https', () => {
    expect(normalizeExternalUrl(' example.by/menu ')).toBe('https://example.by/menu')
  })

  it('адрес со схемой и пустую строку не меняет', () => {
    expect(normalizeExternalUrl('http://example.by')).toBe('http://example.by')
    expect(normalizeExternalUrl('  ')).toBe('')
  })
})

describe('isHttpUrl', () => {
  it('принимает абсолютную ссылку http(s), в том числе с кириллицей', () => {
    expect(isHttpUrl('https://example.by')).toBe(true)
    expect(isHttpUrl('http://example.by/price.pdf?v=2#top')).toBe(true)
    expect(isHttpUrl('HTTPS://Example.by')).toBe(true)
    expect(isHttpUrl('https://пример.бел/прайс-лист')).toBe(true)
  })

  it('отклоняет другую схему и адрес без схемы', () => {
    expect(isHttpUrl('javascript:alert(1)')).toBe(false)
    expect(isHttpUrl('javascript:alert(1)//http://x')).toBe(false)
    expect(isHttpUrl('ftp://files.example.by/price.pdf')).toBe(false)
    expect(isHttpUrl('example.by')).toBe(false)
  })

  it('отклоняет ссылку без хоста', () => {
    expect(isHttpUrl('https://')).toBe(false)
    expect(isHttpUrl('https:///price')).toBe(false)
    expect(isHttpUrl('https://?q=1')).toBe(false)
  })

  it('отклоняет пробелы, переводы строк и управляющие символы', () => {
    expect(isHttpUrl('https://example.by/price list.pdf')).toBe(false)
    expect(isHttpUrl('https://example.by\njavascript:alert(1)')).toBe(false)
    expect(isHttpUrl(`https://example.by${String.fromCharCode(160)}`)).toBe(false)
    expect(isHttpUrl(`https://example.by/${String.fromCharCode(7)}`)).toBe(false)
  })
})
