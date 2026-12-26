import { describe, expect, it } from 'vitest'
import type { VacancyApiItem } from '@/services/api/shiftsApi'
import { groupAppliedByStatus } from './groupAppliedShifts'

const applied = (id: number, status: string): VacancyApiItem => ({
  id,
  title: `Публикация ${id}`,
  my_application: { id: id * 10, status },
})

describe('groupAppliedByStatus', () => {
  it('отклик на закрытую публикацию идёт отдельной группой — после принятых, перед отклонёнными', () => {
    const pending = applied(1, 'pending')
    const rejected = applied(2, 'rejected')
    const closed = applied(3, 'closed')
    const accepted = applied(4, 'accepted')

    expect(groupAppliedByStatus([pending, rejected, closed, accepted])).toEqual([
      { status: 'pending', label: 'activity.statusPending', items: [pending] },
      { status: 'accepted', label: 'activity.statusAccepted', items: [accepted] },
      { status: 'closed', label: 'activity.statusClosed', items: [closed] },
      { status: 'rejected', label: 'activity.statusRejected', items: [rejected] },
    ])
  })
})
