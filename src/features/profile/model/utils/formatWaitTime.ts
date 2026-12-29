import type { TFunction } from 'i18next'

const SECONDS_IN_MINUTE = 60
const SECONDS_IN_HOUR = 3600
const SECONDS_IN_DAY = 86_400
const MINUTES_IN_HOUR = 60
/** До двух суток ожидание читается в часах («30 ч»), дальше — в днях. */
const HOURS_SHOWN_AS_HOURS = 48

/**
 * Среднее время ожидания коротко: «25 мин», «6 ч», «3 дн». Меньше минуты — «1 мин».
 * Единица выбирается по уже округлённому числу, поэтому «60 мин» и «48 ч» не бывает.
 */
export const formatWaitTime = (seconds: number, t: TFunction): string => {
  const minutes = Math.max(1, Math.round(seconds / SECONDS_IN_MINUTE))
  if (minutes < MINUTES_IN_HOUR) return t('profile.hiring.duration.minutes', { count: minutes })

  const hours = Math.round(seconds / SECONDS_IN_HOUR)
  if (hours < HOURS_SHOWN_AS_HOURS) return t('profile.hiring.duration.hours', { count: hours })

  return t('profile.hiring.duration.days', { count: Math.round(seconds / SECONDS_IN_DAY) })
}
