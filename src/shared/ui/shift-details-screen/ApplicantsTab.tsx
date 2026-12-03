import { memo, useState } from 'react'
import type { TFunction } from 'i18next'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ApplicationPreviewApiItem } from '@/services/api/shiftsApi'
import { ApplicantPreviewCard } from './ApplicantPreviewCard'

interface ApplicantsTabProps {
  applicationsPreview: ApplicationPreviewApiItem[]
  applicationsCount?: number
  fallbackCity?: string | null
  getEmployeePositionLabel: (value?: string | null) => string
  getSpecializationLabel: (value: string) => string
  onSelectApplicant: (userId: number, applicationId: number | null) => void
  t: TFunction
  variant?: 'default' | 'moderation'
  onAcceptApplicant?: (applicationId: number) => void
  isAccepting?: boolean
  acceptingApplicationId?: number | null
}

export const ApplicantsTab = memo(
  ({
    applicationsPreview,
    applicationsCount,
    fallbackCity,
    getEmployeePositionLabel,
    getSpecializationLabel,
    onSelectApplicant,
    t,
    variant = 'default',
    onAcceptApplicant,
    isAccepting = false,
    acceptingApplicationId = null,
  }: ApplicantsTabProps) => {
    // «Принять» стоит в строке списка рядом с «Профиль» — принятие закрывает
    // объявление, поэтому уходит только после подтверждения.
    const [acceptCandidateId, setAcceptCandidateId] = useState<number | null>(null)

    if (!applicationsPreview.length) {
      return (
        <EmptyState
          density="compact"
          image="shift-applicants"
          message={t('shift.noApplicants')}
          description={t('shift.noApplicantsDescription')}
        />
      )
    }

    return (
      <div className="ui-density-stack">
        {applicationsPreview.map((app, index) => {
          const appId = app.shift_application_id ?? app.id
          const key = appId || index

          return (
            <ApplicantPreviewCard
              key={key}
              applicant={app}
              fallbackCity={fallbackCity}
              getEmployeePositionLabel={getEmployeePositionLabel}
              getSpecializationLabel={getSpecializationLabel}
              onSelect={onSelectApplicant}
              t={t}
              variant={variant}
              onAccept={onAcceptApplicant ? setAcceptCandidateId : undefined}
              isAccepting={isAccepting}
              acceptingApplicationId={acceptingApplicationId}
            />
          )
        })}

        {typeof applicationsCount === 'number' && applicationsCount > applicationsPreview.length ? (
          <p className="px-1 text-xs text-muted-foreground">
            {t('shift.applicantsPreviewNote', {
              shown: applicationsPreview.length,
              total: applicationsCount,
            })}
          </p>
        ) : null}

        <ConfirmDialog
          open={acceptCandidateId != null}
          onOpenChange={open => !open && setAcceptCandidateId(null)}
          title={t('shift.acceptApplicationConfirmTitle')}
          description={t('shift.acceptApplicationConfirmDescription')}
          cancelLabel={t('common.cancel')}
          confirmLabel={t('shift.acceptApplication')}
          onConfirm={() => {
            if (acceptCandidateId != null) onAcceptApplicant?.(acceptCandidateId)
            setAcceptCandidateId(null)
          }}
        />
      </div>
    )
  }
)

ApplicantsTab.displayName = 'ApplicantsTab'
