import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { PageHeader } from '@/components/ui/PageHeader'
import { Card } from '@/components/ui/card'
import { SECTION_TITLE_CLASS } from '@/components/ui/ui-patterns'
import { resetAppScroll } from '@/shared/ui/appScroll'
import { setupTelegramBackButton } from '@/shared/utils/telegram'
import { HelpTopicContent } from '@/components/ui/help-hint/HelpTopicContent'
import { isHelpTopicShown, type HelpTopic } from '@/shared/help/helpTopics'
import { useHelpTopicTitle } from '@/shared/help/useHelpTopicTexts'
import { useRoleCategory } from '@/shared/lib/hooks/useRoleCategory'
import { useMonetization } from '@/shared/lib/monetization/useMonetization'

/** Порядок тем на экране FAQ. */
const FAQ_TOPICS: HelpTopic[] = [
  'urgent',
  'pro',
  'limits',
  'accept',
  'priceList',
  'analytics',
  'venueStats',
  'shiftStats',
  'hiringStats',
]

/** Карточка темы: заголовок и контент в формулировке текущей роли. */
const FaqTopicCard = memo(function FaqTopicCard({ topic }: { topic: HelpTopic }) {
  const title = useHelpTopicTitle(topic)

  return (
    <Card className="flex flex-col gap-3">
      <h2 className={SECTION_TITLE_CLASS}>{title}</h2>
      <HelpTopicContent topic={topic} />
    </Card>
  )
})

/** Экран FAQ: темы справки текущей роли одним списком. Тот же контент, что и «?»-хинты. */
export const FaqPage = memo(function FaqPage({ onBack }: { onBack: () => void }) {
  const { t } = useTranslation()
  const role = useRoleCategory()
  const hasFreeLimits = useMonetization().usage != null

  // Каждая роль видит только свои темы (поставщик — B2B-темы, employee/restaurant — про смены);
  // тема про бесплатные лимиты — только пока они есть.
  const topics = useMemo(
    () => FAQ_TOPICS.filter(topic => isHelpTopicShown(topic, { role, hasFreeLimits })),
    [role, hasFreeLimits]
  )

  const onBackRef = useRef(onBack)
  useLayoutEffect(() => {
    onBackRef.current = onBack
  })
  const stableBack = useCallback(() => onBackRef.current(), [])

  useEffect(() => {
    resetAppScroll()
  }, [])

  useEffect(() => {
    return setupTelegramBackButton(stableBack)
  }, [stableBack])

  return (
    <div className="flex flex-col bg-background">
      <PageHeader title={t('faq.title')} />
      <div className="ui-density-page ui-density-stack pt-3">
        {topics.map(topic => (
          <FaqTopicCard key={topic} topic={topic} />
        ))}
      </div>
    </div>
  )
})
