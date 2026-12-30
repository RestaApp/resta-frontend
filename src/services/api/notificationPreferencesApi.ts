/**
 * API настроек уведомлений (Telegram).
 * Спецификация: GET/PATCH /api/v1/notification_preferences
 */

import { api } from '@/shared/api/api'

export interface NotificationPreference {
  id: number
  urgent_notifications: boolean
  application_notifications: boolean
  vacancy_notifications: boolean
  replacement_notifications: boolean
  /** Telegram о новых заведениях в городе поставщика (фича PRO). */
  new_restaurant_notifications: boolean
}

export interface NotificationPreferencesResponse {
  success: boolean
  data: NotificationPreference
}

/** Partial update — можно передать только изменяемые поля */
export interface UpdateNotificationPreferenceRequest {
  notification_preference: Partial<{
    urgent_notifications: boolean
    application_notifications: boolean
    vacancy_notifications: boolean
    replacement_notifications: boolean
    new_restaurant_notifications: boolean
  }>
}

const notificationPreferencesApi = api.injectEndpoints({
  endpoints: builder => ({
    getNotificationPreferences: builder.query<NotificationPreferencesResponse, void>({
      query: () => ({
        url: '/api/v1/notification_preferences',
        method: 'GET',
      }),
      providesTags: ['NotificationPreferences'],
    }),

    updateNotificationPreferences: builder.mutation<
      NotificationPreferencesResponse,
      UpdateNotificationPreferenceRequest
    >({
      query: body => ({
        url: '/api/v1/notification_preferences',
        method: 'PATCH',
        body,
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data: updated } = await queryFulfilled
          dispatch(
            notificationPreferencesApi.util.updateQueryData(
              'getNotificationPreferences',
              undefined,
              draft => {
                draft.success = updated.success
                draft.data = updated.data
              }
            )
          )
        } catch {
          // Ошибка PATCH будет обработана в UI; кэш не трогаем.
        }
      },
    }),
  }),
})

export const { useGetNotificationPreferencesQuery, useUpdateNotificationPreferencesMutation } =
  notificationPreferencesApi
