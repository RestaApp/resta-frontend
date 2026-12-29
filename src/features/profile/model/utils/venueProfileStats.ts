import type { VacancyApiItem } from '@/services/api/shiftsApi'
import { isOpenForVenueKpi } from '@/shared/shifts/ownerShiftDisplay'

export const countOpenVenueListings = (items: VacancyApiItem[]): number =>
  items.filter(isOpenForVenueKpi).length
