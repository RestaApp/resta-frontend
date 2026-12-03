import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import type { TFunction } from 'i18next'
import type { ApplicationPreviewApiItem } from '@/services/api/shiftsApi'
import { ApplicantsTab } from './ApplicantsTab'

vi.mock('./ApplicantPreviewCard', () => ({
  ApplicantPreviewCard: ({ onAccept }: { onAccept?: (id: number) => void }) => (
    <button type="button" onClick={() => onAccept?.(7)}>
      quick-accept
    </button>
  ),
}))

const t = ((key: string) => key) as unknown as TFunction
const applications = [{ id: 7 }] as unknown as ApplicationPreviewApiItem[]

const renderTab = (onAcceptApplicant: (id: number) => void) =>
  render(
    <ApplicantsTab
      applicationsPreview={applications}
      getEmployeePositionLabel={() => ''}
      getSpecializationLabel={value => value}
      onSelectApplicant={vi.fn()}
      t={t}
      variant="moderation"
      onAcceptApplicant={onAcceptApplicant}
    />
  )

describe('ApplicantsTab — принятие кандидата', () => {
  it('быстрое «Принять» сначала спрашивает подтверждение', () => {
    const onAccept = vi.fn()
    renderTab(onAccept)

    fireEvent.click(screen.getByRole('button', { name: 'quick-accept' }))

    expect(screen.getByText('shift.acceptApplicationConfirmTitle')).toBeInTheDocument()
    expect(onAccept).not.toHaveBeenCalled()
  })

  it('принимает именно этого кандидата после подтверждения', () => {
    const onAccept = vi.fn()
    renderTab(onAccept)
    fireEvent.click(screen.getByRole('button', { name: 'quick-accept' }))

    fireEvent.click(screen.getByRole('button', { name: 'shift.acceptApplication' }))

    expect(onAccept).toHaveBeenCalledWith(7)
  })
})
