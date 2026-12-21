/**
 * Адрес почты по правилу HTML (`<input type="email">`); тем же выражением почту проверяет
 * сервер, всё остальное он отклоняет с 422.
 */
const EMAIL_REGEXP =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/

export function isEmail(value: string): boolean {
  return EMAIL_REGEXP.test(value)
}
