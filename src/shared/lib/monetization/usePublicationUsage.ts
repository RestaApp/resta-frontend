import type { UsageEntry } from '@/services/api/subscriptionsApi'
import type { ShiftType } from '@/shared/shifts/types'
import { useMonetization } from './useMonetization'

/**
 * Месячный лимит публикаций этого типа: вакансии и разовые публикации считаются
 * отдельно. `null` — лимита нет (полная монетизация или данные ещё не пришли).
 */
export const usePublicationUsage = (shiftType: ShiftType): UsageEntry | null => {
  const { usage } = useMonetization()
  if (!usage) return null

  return (shiftType === 'vacancy' ? usage.monthly_vacancies : usage.monthly_replacements) ?? null
}
