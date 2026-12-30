import { memo } from 'react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { AVATAR_LG_CLASS, AVATAR_SHAPE_CLASS } from '@/components/ui/avatar-styles'
import { HERO_TITLE_CLASS, PROFILE_NAME_CLASS } from '@/components/ui/ui-patterns'
import { SHIFT_CARD_META_CLASS } from '@/components/ui/shift-card/shift-card-styles'
import { cn } from '@/shared/utils/cn'
import { getAvatarInitials } from '@/shared/utils/avatarInitials'
import { getUserPhotoUrl } from '@/shared/utils/userFieldNormalizers'

type ProfileHeroUser = {
  photo_url?: string | null
  city?: string | null
  location?: string[] | null
}

interface ProfileHeroProps {
  userProfile: ProfileHeroUser
  userName: string
  roleLabel: string
  /** Значок рядом с именем — например, искра PRO у поставщика. */
  nameBadge?: React.ReactNode
  /** Что показать под строками шапки — например, бейдж «Набор открыт». */
  children?: React.ReactNode
}

/**
 * Шапка профиля — одна для своего и чужого профиля любой роли: фото, имя и под ним отдельными
 * строками город и роль. Длинные имя, город и роль переносятся. Строки, для которой нет данных,
 * нет. Значок рядом с именем стоит у первой строки и при переносе имени остаётся на месте. Ник в Telegram — контакт, он в сведениях профиля рядом с телефоном; оценку показывает
 * плитка «Рейтинг».
 */
export const ProfileHero = memo(function ProfileHero({
  userProfile,
  userName,
  roleLabel,
  nameBadge,
  children,
}: ProfileHeroProps) {
  const photoUrl = getUserPhotoUrl(userProfile)
  const firstLocation = userProfile.location?.find(line => line.trim().length > 0)
  const cityOrLocation = userProfile.city?.trim() || firstLocation

  return (
    <div className="flex items-center gap-4 py-1">
      <Avatar className={AVATAR_LG_CLASS}>
        <AvatarImage src={photoUrl} alt={userName} />
        <AvatarFallback className={cn(AVATAR_SHAPE_CLASS, 'bg-[image:var(--gradient-primary)]')}>
          <span className={cn(HERO_TITLE_CLASS, 'text-white')}>{getAvatarInitials(userName)}</span>
        </AvatarFallback>
      </Avatar>

      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="mb-0.5 flex min-w-0 items-start gap-1.5">
          <h1 className={cn(PROFILE_NAME_CLASS, 'min-w-0')}>{userName}</h1>
          {nameBadge}
        </div>

        {cityOrLocation ? <div className={SHIFT_CARD_META_CLASS}>{cityOrLocation}</div> : null}
        {roleLabel ? <div className={SHIFT_CARD_META_CLASS}>{roleLabel}</div> : null}

        {children}
      </div>
    </div>
  )
})
