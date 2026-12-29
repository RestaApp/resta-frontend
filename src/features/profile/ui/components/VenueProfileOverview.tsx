import { memo, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { motion } from 'motion/react'
import { ArrowRight, ChevronDown } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ExpandableText } from '@/components/ui/expandable-text'
import { HelpHint } from '@/components/ui/help-hint'
import { KpiRow, type KpiItem } from '@/components/ui/kpi-row'
import { PROFILE_KPI_TILE_CLASS, PROFILE_SECTION_LABEL_CLASS } from '@/components/ui/ui-patterns'
import {
  SHIFT_CARD_CLASS,
  SHIFT_CARD_TITLE_CLASS,
} from '@/components/ui/shift-card/shift-card-styles'
import { cn } from '@/shared/utils/cn'
import type {
  ProfileInfoRow,
  ProfileViewModel,
} from '@/shared/ui/user-profile/buildProfileViewModel'
import { ProfileHero } from '@/shared/ui/user-profile/components/ProfileHero'
import { ProfileInfoRowView } from '@/shared/ui/user-profile/components/profileOverviewInfoSection'
import { ProfileReviewsSection } from '@/shared/ui/user-profile/components/ProfileReviewsSection'
import type { AnalyticsHiring } from '@/services/api/analyticsApi'
import { VenueHiringSection } from './VenueHiringSection'

interface VenueProfileOverviewProps {
  profile: ProfileViewModel
  infoRows: ProfileInfoRow[]
  openShiftsCount: number
  /** Сводка по найму из GET /analytics/my; `null` — ответ ещё не пришёл. */
  hiring: AnalyticsHiring | null
  onFill?: () => void
}

const VenueAboutSection = ({ bio }: { bio: string }) => {
  const { t } = useTranslation()

  return (
    <div className="flex flex-col gap-2">
      <h4 className={SHIFT_CARD_TITLE_CLASS}>{t('profile.venue.aboutUs')}</h4>
      {/* key: после правки описания абзац замеряется заново. */}
      <ExpandableText key={bio} text={bio} />
    </div>
  )
}

export const VenueProfileOverview = memo(function VenueProfileOverview({
  profile,
  infoRows,
  openShiftsCount,
  hiring,
  onFill,
}: VenueProfileOverviewProps) {
  const { t } = useTranslation()
  const [isInfoOpen, setIsInfoOpen] = useState(false)

  const showFillAction = !profile.isActionReady && Boolean(onFill)
  const bio = profile.userProfile.bio?.trim() ?? ''
  const rating = Number(profile.userProfile.average_rating)
  const hasRating = Number.isFinite(rating) && rating > 0
  const hiresCount = hiring?.hires_total ?? 0

  const kpiItems = useMemo<KpiItem[]>(
    () => [
      {
        id: 'open-shifts',
        value: openShiftsCount,
        label: t('profile.venue.kpi.openShifts'),
      },
      {
        id: 'rating',
        value: hasRating ? rating.toFixed(1) : '—',
        label: t('profile.kpi.rating'),
        tone: hasRating ? 'success' : 'muted',
      },
      {
        id: 'hires',
        value: hiresCount,
        label: t('profile.venue.kpi.hires'),
      },
    ],
    [hasRating, hiresCount, openShiftsCount, rating, t]
  )

  return (
    <div className="flex flex-col gap-3">
      <ProfileHero
        userProfile={profile.userProfile}
        userName={profile.userName}
        roleLabel={profile.roleLabel}
      >
        {openShiftsCount > 0 ? (
          <Badge variant="ok" className="mt-1.5 self-start normal-case tracking-normal">
            <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
            {t('profile.venue.hiringOpen')}
          </Badge>
        ) : null}
      </ProfileHero>

      {/* Плашка «заполните профиль» — только на своём профиле (есть onFill).
          На чужом (карточка ресторана/автор смены) её быть не должно. */}
      {showFillAction ? (
        <div className="flex flex-col gap-3 rounded-lg border border-primary/15 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent p-3 text-center">
          <p className="text-sm leading-relaxed text-foreground/80">{profile.fillRequiredText}</p>
          <div className="flex justify-center">
            <motion.div whileTap={{ scale: 0.98 }}>
              <Button
                onClick={onFill}
                variant="gradient"
                size="md"
                className="min-w-39"
                type="button"
              >
                {t('common.fill')}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </motion.div>
          </div>
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-1.5">
          <span className={PROFILE_SECTION_LABEL_CLASS}>{t('profile.venue.statsTitle')}</span>
          <HelpHint topic="venueStats" />
        </div>
        <KpiRow items={kpiItems} className="gap-2" itemClassName={PROFILE_KPI_TILE_CLASS} />
        {profile.analyticsKpis.length > 0 ? (
          <KpiRow
            items={profile.analyticsKpis}
            className="gap-2"
            itemClassName={PROFILE_KPI_TILE_CLASS}
          />
        ) : null}
      </div>

      {hiring ? <VenueHiringSection hiring={hiring} /> : null}

      <ProfileReviewsSection profile={profile} variant="page" />

      {infoRows.length > 0 ? (
        <Card className={SHIFT_CARD_CLASS}>
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => setIsInfoOpen(value => !value)}
              data-haptic="light"
              className="flex w-full items-center gap-2 rounded-sm transition-colors hover:text-primary"
              aria-expanded={isInfoOpen}
            >
              <h4 className={cn(SHIFT_CARD_TITLE_CLASS, 'min-w-0 flex-1 truncate text-left')}>
                {t('common.aboutVenue')}
              </h4>
              <motion.span
                animate={{ rotate: isInfoOpen ? 180 : 0 }}
                transition={{ duration: 0.2 }}
                className="ml-auto rounded-sm bg-secondary/60 p-1"
              >
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              </motion.span>
            </button>

            {isInfoOpen ? (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="overflow-hidden"
              >
                <div className="divide-y divide-border/50 text-sm">
                  {infoRows.map(row => (
                    <ProfileInfoRowView key={row.id} row={row} />
                  ))}
                </div>
              </motion.div>
            ) : null}
          </div>
        </Card>
      ) : null}

      {bio ? <VenueAboutSection bio={bio} /> : null}
    </div>
  )
})
