import type { TFunction } from 'i18next'

/**
 * Тело ошибки API. Единая форма: `{ success: false, errors: string[], code? }`.
 * `code` — стабильный доменный код причины (проставляется, только когда причина
 * реально известна): `profile_incomplete` | `purchase_required` | `validation` |
 * `duplicate_vacancy` | `too_late_accepted` | `shift_not_found`. Спецслучаи:
 * `profile_incomplete` отдаёт `missing_fields` вместо `errors`; монетизация — одиночный
 * `error` + доп. поля.
 */
export type ApiErrorData = {
  code?: string
  errors?: string[]
  /**
   * Поля, которые сервер не принял (`['city', 'supplier_profile.supplier_types']`). По ним приложение
   * находит поле формы и показывает свой текст: английский текст из `errors` для экрана не годится.
   */
  invalid_fields?: string[]
  missing_fields?: string[]
  /** Спецслучай монетизации отдаёт одиночный текст в `error` (не массив). */
  error?: string
  /** Legacy-фолбэк: бэк больше не кладёт текст в `message`, читаем только на всякий случай. */
  message?: string
}

/** Первый человекочитаемый текст из тела ошибки (errors[0] → error → message). */
const firstErrorText = (data: ApiErrorData): string | undefined =>
  data.errors?.[0] ?? data.error ?? data.message ?? undefined

export type ProfileIncompleteError = {
  kind: 'profile_incomplete'
  missingFields: string[]
  missingFieldsLabels: string[]
  message: string
}

export type NormalizedApiError = ProfileIncompleteError | { kind: 'generic'; message: string }

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

const mapMissingFieldsToLabels = (fields: string[], t: TFunction): string[] =>
  fields.map(f => t(`profileFields.${f}`) || f)

/** Доменный `code` из тела ошибки RTK Query (undefined, если его нет). */
export const getApiErrorCode = (error: unknown): string | undefined => {
  if (!isObject(error) || !('data' in error) || !isObject(error.data)) return undefined
  const code = (error.data as ApiErrorData).code
  return typeof code === 'string' ? code : undefined
}

/** `invalid_fields` из тела ошибки RTK Query; пусто, если отказ к полям не привязан или ответа не было. */
export const getApiInvalidFields = (error: unknown): string[] => {
  if (!isObject(error) || !('data' in error) || !isObject(error.data)) return []
  const invalidFields = (error.data as ApiErrorData).invalid_fields
  return Array.isArray(invalidFields) ? invalidFields : []
}

const isNormalizedApiError = (v: unknown): v is NormalizedApiError =>
  isObject(v) && 'kind' in v && typeof v.kind === 'string'

export const normalizeApiError = (
  error: unknown,
  fallbackMessage: string,
  t: TFunction
): NormalizedApiError => {
  if (isNormalizedApiError(error)) return error

  if (isObject(error) && 'data' in error && isObject(error.data)) {
    const data = error.data as ApiErrorData

    if (data.code === 'profile_incomplete') {
      const missingFields = Array.isArray(data.missing_fields) ? data.missing_fields : []
      const missingFieldsLabels = mapMissingFieldsToLabels(missingFields, t)
      const fieldsText = missingFieldsLabels.length
        ? missingFieldsLabels.join(', ')
        : t('common.unknownFields')

      return {
        kind: 'profile_incomplete',
        missingFields,
        missingFieldsLabels,
        message: t('errors.profileIncomplete', { fields: fieldsText }),
      }
    }

    return { kind: 'generic', message: firstErrorText(data) || fallbackMessage }
  }

  if (error instanceof Error) {
    return { kind: 'generic', message: error.message || fallbackMessage }
  }

  return { kind: 'generic', message: fallbackMessage }
}
