import { describe, expect, it } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useRetainedValue } from './useRetainedValue'

const render = (initial: { value: number | null; isCurrent: boolean }) =>
  renderHook(({ value, isCurrent }) => useRetainedValue(value, isCurrent), {
    initialProps: initial,
  })

describe('useRetainedValue', () => {
  it('пока значение актуально, отдаёт его как есть — в том числе пустое', () => {
    const { result, rerender } = render({ value: 1, isCurrent: true })
    expect(result.current).toBe(1)

    rerender({ value: null, isCurrent: true })
    expect(result.current).toBeNull()
  })

  it('после сброса держит последнее актуальное значение', () => {
    const { result, rerender } = render({ value: 1, isCurrent: true })

    rerender({ value: 2, isCurrent: true })
    rerender({ value: null, isCurrent: false })

    expect(result.current).toBe(2)
  })

  it('снова актуальное значение сразу заменяет удержанное', () => {
    const { result, rerender } = render({ value: 1, isCurrent: true })
    rerender({ value: null, isCurrent: false })

    rerender({ value: 3, isCurrent: true })

    expect(result.current).toBe(3)
  })
})
