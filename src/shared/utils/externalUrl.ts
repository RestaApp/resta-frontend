/**
 * Добавляет схему https для ссылок без протокола (для href и открытия в новой вкладке)
 */
export function normalizeExternalUrl(raw: string): string {
  const t = raw.trim()
  if (!t) return ''
  if (/^https?:\/\//i.test(t)) return t
  return `https://${t}`
}

/**
 * Абсолютная ссылка http(s) без пробельных и управляющих символов — то же правило, что у
 * сервера (HttpUrlValidator): всё остальное он отклоняет с 422.
 */
export function isHttpUrl(value: string): boolean {
  return /^https?:\/\/[^\s\p{Cc}/?#][^\s\p{Cc}]*$/iu.test(value)
}
