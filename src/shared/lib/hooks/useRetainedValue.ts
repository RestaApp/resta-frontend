import { useState } from 'react'

/**
 * Отдаёт `value`, пока оно актуально (`isCurrent`), а после — последнее актуальное.
 *
 * Нужно шторкам: при закрытии состояние «что открыто» сбрасывается сразу, а
 * панель ещё уезжает. Без удержания содержимое пропало бы посреди анимации —
 * или шторка исчезла бы мгновенно, если её рендер зависит от этого значения.
 */
export const useRetainedValue = <T>(value: T, isCurrent: boolean): T => {
  const [retained, setRetained] = useState(value)
  // Обновление state во время рендера — штатный способ хранить «прошлое значение».
  if (isCurrent && !Object.is(retained, value)) setRetained(value)
  return isCurrent ? value : retained
}
