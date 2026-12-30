/**
 * API in-app уведомлений (инбокс).
 * Спецификация: NOTIFICATIONS_FRONTEND_SPEC.
 * Лёгкий `has_unread` — для polling индикатора; список — на экране уведомлений.
 */

import { api } from '@/shared/api/api'
import type { PaginationMeta } from '@/shared/api/pagination'

export type NotificationType =
  | 'shift_created'
  | 'shift_applied'
  | 'shift_accepted'
  | 'shift_rejected'
  | 'shift_cancelled'
  | 'shift_completed'
  | 'application_cancelled'
  | 'review_received'
  | 'review_reminder'
  | 'system_message'
  | 'new_restaurant'

export type NotificationStatus = 'unread' | 'read' | 'archived'

export interface NotificationItem {
  id: number
  title: string
  message: string
  notification_type: NotificationType | string
  status: NotificationStatus
  created_at: string
  read_at: string | null
  notifiable_type: string | null
  notifiable_id: number | null
  /**
   * Смена, к которой относится уведомление. Бэк отдаёт её для уведомлений об
   * откликах (notifiable = ShiftApplication → shift_id) и о самой смене. Нужна,
   * чтобы по тапу открыть вакансию с откликами. Опционально: старые/прочие типы
   * уведомлений могут не содержать поля.
   */
  shift_id?: number | null
}

export interface NotificationsListResponse {
  success: boolean
  data: NotificationItem[]
  pagination?: PaginationMeta
  meta?: { has_unread?: boolean }
}

export interface HasUnreadResponse {
  success: boolean
  data: { has_unread: boolean }
}

export interface MarkAllReadResponse {
  success: boolean
  data: { updated: number }
}

/**
 * Ответ PATCH /api/v1/notifications/:id (read/archive).
 * Бэк возвращает полный ресурс (render_resource(NotificationBlueprint)); UI опирается
 * только на `success` + оптимистичные апдейты, но тип отражает реальную форму ответа.
 */
export interface NotificationMutationResponse {
  success: boolean
  data?: NotificationItem
}

export interface GetNotificationsParams {
  status?: NotificationStatus
  type?: NotificationType | string
  page?: number
  per_page?: number
}

/** Понизить has_unread-кэш до false, если в списке не осталось непрочитанных. */
const recomputeHasUnread = (items: NotificationItem[]): boolean =>
  items.some(item => item.status === 'unread')

const removeNotificationFromList = (
  items: NotificationItem[],
  id: number
): { removedUnread: boolean } => {
  const index = items.findIndex(item => item.id === id)
  if (index === -1) return { removedUnread: false }

  const [removed] = items.splice(index, 1)
  return { removedUnread: removed?.status === 'unread' }
}

export const notificationsApi = api.injectEndpoints({
  endpoints: builder => ({
    getNotifications: builder.query<NotificationsListResponse, GetNotificationsParams | void>({
      query: (params = {}) => ({
        url: '/api/v1/notifications',
        method: 'GET',
        params: params ?? {},
      }),
      // Бэкенд до 1.108.2 отдавал и архивные без фильтра status — удалённое в
      // приложении уведомление возвращалось при следующем открытии списка.
      transformResponse: (response: NotificationsListResponse) => ({
        ...response,
        data: response.data.filter(item => item.status !== 'archived'),
      }),
      // Все страницы накапливаем в одном кэш-кей ('getNotifications'), чтобы
      // load-more дописывал, а оптимистичные апдейты (arg=undefined) попадали в ту же запись.
      serializeQueryArgs: ({ endpointName }) => endpointName,
      merge: (currentCache, newData, { arg }) => {
        const page = (arg && typeof arg === 'object' ? arg.page : undefined) ?? 1
        if (page <= 1) return newData // первая страница / refresh — заменяем целиком
        currentCache.data.push(...newData.data)
        currentCache.pagination = newData.pagination
        if (newData.meta) currentCache.meta = newData.meta
        return undefined
      },
      forceRefetch: ({ currentArg, previousArg }) => {
        const cur = currentArg && typeof currentArg === 'object' ? currentArg.page : undefined
        const prev = previousArg && typeof previousArg === 'object' ? previousArg.page : undefined
        return cur !== prev
      },
      providesTags: ['Notification'],
    }),

    getHasUnread: builder.query<HasUnreadResponse, void>({
      query: () => ({
        url: '/api/v1/notifications/has_unread',
        method: 'GET',
      }),
      providesTags: ['Notification'],
    }),

    markNotificationRead: builder.mutation<NotificationMutationResponse, number>({
      query: id => ({
        url: `/api/v1/notifications/${id}`,
        method: 'PATCH',
        body: { status: 'read' },
      }),
      // Оптимистично: помечаем запись прочитанной и пересчитываем индикатор.
      async onQueryStarted(id, { dispatch, queryFulfilled }) {
        let stillUnread = true
        const listPatch = dispatch(
          notificationsApi.util.updateQueryData('getNotifications', undefined, draft => {
            const item = draft.data.find(notification => notification.id === id)
            if (item) item.status = 'read'
            stillUnread = recomputeHasUnread(draft.data)
            if (draft.meta) draft.meta.has_unread = stillUnread
          })
        )
        // Если это было последнее непрочитанное — гасим точку сразу.
        const unreadPatch = dispatch(
          notificationsApi.util.updateQueryData('getHasUnread', undefined, draft => {
            if (!stillUnread) draft.data.has_unread = false
          })
        )
        try {
          await queryFulfilled
        } catch {
          listPatch.undo()
          unreadPatch.undo()
        }
      },
    }),

    archiveNotification: builder.mutation<NotificationMutationResponse, number>({
      query: id => ({
        url: `/api/v1/notifications/${id}`,
        method: 'PATCH',
        body: { status: 'archived' },
      }),
      async onQueryStarted(id, { dispatch, queryFulfilled }) {
        let stillUnread = true
        const listPatch = dispatch(
          notificationsApi.util.updateQueryData('getNotifications', undefined, draft => {
            removeNotificationFromList(draft.data, id)
            stillUnread = recomputeHasUnread(draft.data)
            if (draft.meta) draft.meta.has_unread = stillUnread
          })
        )
        const unreadPatch = dispatch(
          notificationsApi.util.updateQueryData('getHasUnread', undefined, draft => {
            if (!stillUnread) draft.data.has_unread = false
          })
        )
        try {
          await queryFulfilled
        } catch {
          listPatch.undo()
          unreadPatch.undo()
        }
      },
    }),

    markAllNotificationsRead: builder.mutation<MarkAllReadResponse, void>({
      query: () => ({
        url: '/api/v1/notifications/mark_all_read',
        method: 'PATCH',
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        const listPatch = dispatch(
          notificationsApi.util.updateQueryData('getNotifications', undefined, draft => {
            draft.data.forEach(item => {
              if (item.status === 'unread') item.status = 'read'
            })
            if (draft.meta) draft.meta.has_unread = false
          })
        )
        const unreadPatch = dispatch(
          notificationsApi.util.updateQueryData('getHasUnread', undefined, draft => {
            draft.data.has_unread = false
          })
        )
        try {
          await queryFulfilled
        } catch {
          listPatch.undo()
          unreadPatch.undo()
        }
      },
    }),
  }),
})

export const {
  useGetNotificationsQuery,
  useGetHasUnreadQuery,
  useMarkNotificationReadMutation,
  useArchiveNotificationMutation,
  useMarkAllNotificationsReadMutation,
} = notificationsApi
