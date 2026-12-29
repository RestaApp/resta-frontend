/**
 * API аналитики. Спецификация: Frontend/ANALYTICS_API_SPEC.
 * Фронт обязан слать события контактов/прайс-листа (fire-and-forget, 204).
 */

import { api } from '@/shared/api/api'

export type ContactType = 'phone' | 'telegram' | 'email' | 'website'
export type AnalyticsEventType = 'contact_clicked' | 'price_list_requested'

export interface TrackEventArgs {
  event_type: AnalyticsEventType
  /** Сейчас фронт трекает только контакты пользователя. */
  trackable_type: 'User' | 'Shift'
  /** ID того, чей контакт/прайс запросили (НЕ текущий пользователь). */
  trackable_id: number
  metadata?: Record<string, unknown>
}

/** Сводка за текущий месяц — сотруднику и заведению. */
export interface AnalyticsSummary {
  views_this_month: number
  contact_clicks_this_month: number
}

/** Показатели профиля поставщика за месяц. `contact_clicks` содержит только типы с кликами. */
export interface AnalyticsMonth {
  views: number
  unique_viewers: number
  contact_clicks: Partial<Record<ContactType, number>>
  price_list_requests: number
  /** Доля посетителей, нажавших хотя бы на один контакт, в процентах; не больше 100. */
  ctr: number
}

/** Просмотры профиля за один день. `date` — `ГГГГ-ММ-ДД`. */
export interface AnalyticsDay {
  date: string
  views: number
}

/**
 * Кто смотрел профиль в текущем месяце: просмотры профиля заведениями — просмотры, а не люди.
 * В обоих списках сначала группы, где просмотров больше; профиль не открывали — оба списка пусты.
 */
export interface AnalyticsAudience {
  /** По формату заведения. */
  formats: { restaurant_format: string; views: number }[]
  /** По городу заведения; `city: null` — город не указан. */
  cities: { city: string | null; views: number }[]
}

/**
 * Разбивка поставщика: текущий месяц и прошлый — для сравнения; текущий месяц — ещё и по дням
 * и по тому, кто смотрел.
 */
export interface AnalyticsBreakdown {
  current_month: AnalyticsMonth
  previous_month: AnalyticsMonth
  /** Дни текущего месяца с первого числа по сегодня, без пропусков. */
  daily_views: AnalyticsDay[]
  audience: AnalyticsAudience
}

/** Воронка найма за календарный месяц: что произошло в этом месяце. */
export interface AnalyticsHiringMonth {
  publications: number
  views: number
  applications: number
  hires: number
}

/** Сводка заведения по найму. Время — в секундах; `null` — считать не по чему. */
export interface AnalyticsHiring {
  /** Принятые отклики за всё время. */
  hires_total: number
  /** Отклики, которые сейчас ждут решения. */
  pending_applications: number
  current_month: AnalyticsHiringMonth
  previous_month: AnalyticsHiringMonth
  /** Через сколько в среднем приходил первый отклик на публикации текущего месяца. */
  first_application_seconds: number | null
}

/**
 * GET /analytics/my — аналитика своего профиля, один эндпоинт для всех ролей. Что есть у
 * пользователя, решает бэкенд; раздел, которого нет, приходит как `null`:
 *  - сотрудник, заведение: `summary`;
 *  - заведение: ещё и `hiring`;
 *  - поставщик с PRO: `breakdown`;
 *  - поставщик без PRO: `analytics_locked: true`, разделов нет.
 */
export interface MyAnalyticsData {
  /** Просмотры профиля за всё время. */
  total_views: number
  /** true → остальное закрыто планом; показывать `total_views` и локап. */
  analytics_locked: boolean
  summary: AnalyticsSummary | null
  breakdown: AnalyticsBreakdown | null
  hiring: AnalyticsHiring | null
}

export interface MyAnalyticsResponse {
  success: boolean
  data: MyAnalyticsData
}

export const analyticsApi = api.injectEndpoints({
  endpoints: builder => ({
    // Бэкенд отвечает 204 — responseHandler 'text', чтобы не падать на пустом теле.
    trackEvent: builder.mutation<void, TrackEventArgs>({
      query: ({ metadata, ...rest }) => ({
        url: '/api/v1/analytics/track',
        method: 'POST',
        body: { ...rest, metadata: metadata ?? {} },
        responseHandler: 'text',
      }),
    }),

    // GET /analytics/my — аналитика своего профиля (разделы зависят от роли и плана).
    getMyAnalytics: builder.query<MyAnalyticsResponse, void>({
      query: () => ({
        url: '/api/v1/analytics/my',
        method: 'GET',
      }),
      providesTags: ['Analytics'],
      keepUnusedDataFor: 3600, // аналитику смотрят редко — держим час
    }),
  }),
})

export const { useTrackEventMutation, useGetMyAnalyticsQuery } = analyticsApi
