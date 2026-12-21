import { useCallback, useRef, useState } from 'react'

/**
 * Не даёт запустить сценарий второй раз, пока идёт первый: повторный вызов получает
 * результат уже идущего запуска.
 *
 * Флаг запроса (`isLoading` мутации) держит кнопку только на время одного запроса, а сценарий
 * бывает длиннее: несколько запросов подряд, окно покупки, паузы между повторами. Здесь занятость
 * длится от запуска до конца сценария.
 */
export const useSingleFlight = <T>(scenario: () => Promise<T>) => {
  // Ref — потому что состояние обновится только к следующему рендеру, а второе нажатие
  // может прийти раньше.
  const flightRef = useRef<Promise<T> | null>(null)
  const [isRunning, setIsRunning] = useState(false)

  const run = useCallback((): Promise<T> => {
    if (flightRef.current) return flightRef.current

    setIsRunning(true)
    const flight = scenario().finally(() => {
      flightRef.current = null
      setIsRunning(false)
    })
    flightRef.current = flight
    return flight
  }, [scenario])

  return { isRunning, run }
}
