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
  ctr: number
}

/** Разбивка поставщика: текущий месяц и прошлый — для сравнения. */
export interface AnalyticsBreakdown {
  current_month: AnalyticsMonth
  previous_month: AnalyticsMonth
}

/**
 * GET /analytics/my — аналитика своего профиля, один эндпоинт для всех ролей. Что есть у
 * пользователя, решает бэкенд; раздел, которого нет, приходит как `null`:
 *  - сотрудник, заведение: `summary`;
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
