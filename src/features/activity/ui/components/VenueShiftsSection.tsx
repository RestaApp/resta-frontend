import { OwnerShiftCardsList } from '@/features/activity/ui/components/OwnerShiftCardsList'
import type { VacancyApiItem } from '@/services/api/shiftsApi'

interface VenueShiftsSectionProps {
  items: VacancyApiItem[]
}

export const VenueShiftsSection = ({ items }: VenueShiftsSectionProps) => (
  <section className="ui-density-stack">
    <OwnerShiftCardsList items={items} />
  </section>
)
