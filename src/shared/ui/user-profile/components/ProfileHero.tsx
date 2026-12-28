import { memo } from 'react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { AVATAR_LG_CLASS, AVATAR_SHAPE_CLASS } from '@/components/ui/avatar-styles'
import { HERO_TITLE_CLASS, SCREEN_TITLE_CLASS } from '@/components/ui/ui-patterns'
import { SHIFT_CARD_META_CLASS } from '@/components/ui/shift-card/shift-card-styles'
import { cn } from '@/shared/utils/cn'
import { getAvatarInitials } from '@/shared/utils/avatarInitials'
import { getUserPhotoUrl } from '@/shared/utils/userFieldNormalizers'

type ProfileHeroUser = {
  photo_url?: string | null
  city?: string | null
  location?: string[] | null
  username?: string | null
}

interface ProfileHeroProps {
  userProfile: ProfileHeroUser
  userName: string
  roleLabel: string
}

/** Шапка профиля: фото, имя и строка «ник · город · роль». Оценку показывает плитка «Рейтинг». */
export const ProfileHero = memo(({ userProfile, userName, roleLabel }: ProfileHeroProps) => {
  const photoUrl = getUserPhotoUrl(userProfile)
  const firstLocation = userProfile.location?.find(line => line.trim().length > 0)
  const cityOrLocation = userProfile.city || firstLocation
  const username = userProfile.username?.trim()
  const metaItems = [username ? `@${username}` : null, cityOrLocation, roleLabel].filter(Boolean)

  return (
    <div className="flex items-center gap-4 py-1">
      <Avatar className={AVATAR_LG_CLASS}>
        <AvatarImage src={photoUrl} alt={userName} />
        <AvatarFallback className={cn(AVATAR_SHAPE_CLASS, 'bg-[image:var(--gradient-primary)]')}>
          <span className={cn(HERO_TITLE_CLASS, 'text-white')}>{getAvatarInitials(userName)}</span>
        </AvatarFallback>
      </Avatar>

      <div className="min-w-0 flex flex-1 flex-col gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <h1 className={SCREEN_TITLE_CLASS}>{userName}</h1>
        </div>

        <div className={cn(SHIFT_CARD_META_CLASS, 'min-w-0')}>
          {metaItems.length > 0 ? metaItems.join(' · ') : roleLabel}
        </div>
      </div>
    </div>
  )
})
ProfileHero.displayName = 'ProfileHero'
