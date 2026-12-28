import type { VacancyApiItem } from '@/services/api/shiftsApi'
import { isReplacementRequest } from './replacementWording'
import type { PayPeriod, Shift } from './types'
import type { ApiRole } from '@/shared/types/roles.types'
import {
  formatDateRU,
  formatDuration,
  formatTimeRangeRU,
  parseApiDateTime,
  stripMinskPrefixAll,
} from './formatting'
import { toLocationArray } from '@/shared/utils/location'
import { toLocalISODateKey } from '@/shared/utils/datetime'
import i18n from '@/shared/i18n/config'
import { formatUserDisplayName } from '@/shared/utils/userDisplayName'
import { getOwnerShiftListingStatus } from './ownerShiftDisplay'
import { toFiniteNumber as toNumber } from '@/shared/utils/number'
import { getUserPhotoUrl } from '@/shared/utils/userFieldNormalizers'

const getCityFromUser = (item: VacancyApiItem): string | undefined => {
  return item.city ?? item.user?.city ?? item.user?.restaurant_profile?.city ?? undefined
}

const getDistanceKm = (item: VacancyApiItem): number | null => {
  const rawDistance = item.distance_km ?? item.distance
  const distance = toNumber(rawDistance)
  if (distance > 0) return distance

  const meters = toNumber(item.distance_meters)
  if (meters > 0) return meters / 1000

  return null
}

const getVacancyUserPhotoUrl = (item: VacancyApiItem): string | null =>
  getUserPhotoUrl(item.user ?? {})

const getVenueName = (item: VacancyApiItem, fallback = ''): string =>
  item.user?.restaurant_profile?.name?.trim() || formatUserDisplayName(item.user) || fallback

const resolveVacancySpecialization = (item: VacancyApiItem): string | null => {
  const direct = item.specialization?.trim()
  if (direct) return direct
  const fromList = item.specializations?.map(value => value?.trim()).find(Boolean)
  return fromList ?? null
}

/**
 * Оплата за период: для вакансии без конкретного окна времени — «за месяц»;
 * если указаны начало и конец смены — сумма относится к этой смене («за смену»).
 */
const resolvePayPeriodFromVacancy = (item: VacancyApiItem): PayPeriod => {
  if (item.shift_type !== 'vacancy') return 'shift'
  const start = parseApiDateTime(item.start_time ?? undefined)
  const end = parseApiDateTime(item.end_time ?? undefined)
  if (start && end && end.getTime() > start.getTime()) return 'shift'
  return 'month'
}

const getVacancyScheduleFields = (item: VacancyApiItem) => {
  const start = parseApiDateTime(item.start_time ?? undefined)
  const end = parseApiDateTime(item.end_time ?? undefined)

  return {
    date: start ? formatDateRU(start) : '',
    dateKey: start ? toLocalISODateKey(start) : null,
    // Время показываем только при реальном окне смены; одиночное начало без конца
    // (постоянные вакансии «за месяц») вводит в заблуждение — там оставляем дату.
    time: start && end && end.getTime() > start.getTime() ? formatTimeRangeRU(start, end) : '',
  }
}

export const isExpiredOwnerListing = (item: VacancyApiItem): boolean => {
  const status = item.status?.trim().toLowerCase()
  if (status === 'completed' || status === 'cancelled' || status === 'canceled') return false

  const deadline = parseApiDateTime(item.end_time ?? undefined) ?? parseApiDateTime(item.start_time)
  return deadline ? deadline.getTime() < Date.now() : false
}

/**
 * Общая часть карточки чужой публикации — поля, которые лента и карточки
 * откликов заполняют одинаково. Отличия (время с длительностью, адрес, рейтинг,
 * запасное название) каждое преобразование задаёт само.
 */
const mapPublicationBase = (item: VacancyApiItem) => {
  const { date, dateKey, time } = getVacancyScheduleFields(item)

  return {
    id: item.id,
    title: item.title?.trim() || null,
    position: item.position ?? 'chef',
    specialization: resolveVacancySpecialization(item),
    date,
    dateKey,
    time,
    pay: toNumber(item.payment),
    currency: 'BYN',
    payPeriod: resolvePayPeriodFromVacancy(item),
    urgent: Boolean(item.urgent),
    boostedUntil: item.boosted_until ?? null,
    boostDurationHours: item.boost_duration_hours,
    applicationId: item.my_application?.id ?? null,
    // Только статус заявки. НЕ подмешивать item.status (статус смены) —
    // иначе бейдж заявки показывает «В обработке» по статусу смены (open).
    applicationStatus: item.my_application?.status ?? null,
    ownerId: item.user?.id ?? null,
    photoUrl: getVacancyUserPhotoUrl(item),
    city: getCityFromUser(item) ?? null,
    distanceKm: getDistanceKm(item),
    shiftType: item.shift_type,
    isReplacementRequest: isReplacementRequest(item.shift_type, item.user?.role),
  } satisfies Partial<Shift>
}

/** Публикация для ленты и экрана деталей. */
export const vacancyToShift = (item: VacancyApiItem): Shift => {
  const base = mapPublicationBase(item)
  const duration = formatDuration(item.duration)
  const address = stripMinskPrefixAll(item.location)
  const city = getCityFromUser(item)

  return {
    ...base,
    restaurant: getVenueName(item, item.title?.trim() || '—'),
    rating: toNumber(item.user?.average_rating),
    // Экран деталей показывает длительность рядом со временем.
    time: base.time && duration ? `${base.time} (${duration})` : base.time,
    duration,
    location: address.length > 0 ? address : city ? [city] : [],
    canApply: item.can_apply,
    activeApplicationsCount: item.active_applications_count,
  }
}

/** Автор публикации: в списке «мои публикации» (`my_shifts`) поля `user` нет. */
interface PublicationOwner {
  photoUrl?: string | null
  role?: ApiRole | null
}

/** Карточка «моя публикация» — без названия заведения, `isMine`. */
export const mapOwnerVacancyToCardShift = (
  item: VacancyApiItem,
  owner: PublicationOwner = {}
): Shift => {
  const { date, dateKey, time } = getVacancyScheduleFields(item)

  return {
    id: item.id,
    title: item.title?.trim() || null,
    restaurant: '',
    rating: 0,
    position: item.position ?? 'chef',
    specialization: resolveVacancySpecialization(item),
    date,
    dateKey,
    time,
    pay: toNumber(item.payment ?? item.hourly_rate ?? 0),
    currency: 'BYN',
    payPeriod: resolvePayPeriodFromVacancy(item),
    shiftType: item.shift_type,
    isReplacementRequest: isReplacementRequest(item.shift_type, item.user?.role ?? owner.role),
    location: item.shift_type === 'vacancy' ? undefined : toLocationArray(item.location),
    urgent: Boolean(item.urgent),
    boostedUntil: item.boosted_until ?? null,
    boostDurationHours: item.boost_duration_hours,
    applicationId: null,
    ownerId: item.user?.id ?? null,
    photoUrl: getVacancyUserPhotoUrl(item) ?? owner.photoUrl ?? null,
    canApply: false,
    activeApplicationsCount: item.active_applications_count ?? 0,
    isMine: true,
    statusTag: isExpiredOwnerListing(item) ? 'expired' : undefined,
    city: getCityFromUser(item) ?? null,
    listingStatus: getOwnerShiftListingStatus(item),
    viewsCount: item.views_count,
  }
}

export const partitionListingsByShiftType = <T extends { shift_type?: string | null }>(
  items: T[]
): { vacancies: T[]; replacements: T[] } => ({
  vacancies: items.filter(item => item.shift_type === 'vacancy'),
  replacements: items.filter(item => item.shift_type !== 'vacancy'),
})

/** Публикация для карточек откликов и списка публикаций заведения. */
export const mapVacancyToCardShift = (v: VacancyApiItem): Shift => {
  const address = toLocationArray(v.location)
  const city = getCityFromUser(v)

  return {
    ...mapPublicationBase(v),
    restaurant: getVenueName(v, v.title?.trim() || i18n.t('feedFallback.venue')),
    rating: 0,
    location: address.length > 0 ? address : city ? [city] : undefined,
    canApply: Boolean(v.can_apply),
    activeApplicationsCount: v.active_applications_count ?? 0,
  }
}
