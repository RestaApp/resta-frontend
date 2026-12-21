import { describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useSingleFlight } from './useSingleFlight'

describe('useSingleFlight', () => {
  it('занят от запуска сценария до его конца', async () => {
    let finish: (value: string) => void = () => {}
    const scenario = () => new Promise<string>(resolve => (finish = resolve))
    const { result } = renderHook(() => useSingleFlight(scenario))

    act(() => {
      void result.current.run()
    })
    expect(result.current.isRunning).toBe(true)

    await act(async () => finish('готово'))
    expect(result.current.isRunning).toBe(false)
  })

  it('второй запуск до конца первого сценарий не начинает и получает тот же результат', async () => {
    let finish: (value: string) => void = () => {}
    const scenario = vi.fn(() => new Promise<string>(resolve => (finish = resolve)))
    const { result } = renderHook(() => useSingleFlight(scenario))

    const results: string[] = []
    act(() => {
      void result.current.run().then(value => results.push(value))
      void result.current.run().then(value => results.push(value))
    })
    await act(async () => finish('готово'))

    expect(scenario).toHaveBeenCalledTimes(1)
    expect(results).toEqual(['готово', 'готово'])
  })

  it('после ошибки сценария снова свободен', async () => {
    const scenario = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error('сбой'))
      .mockResolvedValueOnce('готово')
    const { result } = renderHook(() => useSingleFlight(scenario))

    await act(async () => {
      await expect(result.current.run()).rejects.toThrow('сбой')
    })
    expect(result.current.isRunning).toBe(false)

    await act(async () => {
      await expect(result.current.run()).resolves.toBe('готово')
    })
  })
})
