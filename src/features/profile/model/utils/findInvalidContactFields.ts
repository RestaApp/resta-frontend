import { isEmail } from '@/shared/utils/email'
import { isHttpUrl, normalizeExternalUrl } from '@/shared/utils/externalUrl'
import type { ProfileFormData } from './buildUpdateUserRequest'

export type ProfileContactField = 'email' | 'website' | 'priceListUrl'

// Ссылку проверяем в том виде, в каком форма отправит её на сервер: со схемой.
const isInvalidLink = (current: string, stored: string) => {
  const link = normalizeExternalUrl(current)
  return link !== '' && link !== normalizeExternalUrl(stored) && !isHttpUrl(link)
}

/**
 * Почта и ссылки, которые сервер отклонит. Проверяются только изменённые поля — как и на
 * сервере: значение, сохранённое до появления проверки, не должно запирать остальной профиль
 * (прайс-лист без PRO в форме вообще не редактируется).
 */
export function findInvalidContactFields(
  formData: ProfileFormData,
  source: ProfileFormData
): ProfileContactField[] {
  const email = formData.email.trim()
  const invalid: ProfileContactField[] = []

  if (email !== '' && email !== source.email.trim() && !isEmail(email)) invalid.push('email')
  if (isInvalidLink(formData.website, source.website)) invalid.push('website')
  if (isInvalidLink(formData.priceListUrl, source.priceListUrl)) invalid.push('priceListUrl')

  return invalid
}
