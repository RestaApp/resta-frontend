import { describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import type { TFunction } from 'i18next'
import type { AppDispatch } from '@/store'
import { useFeedApplyFlow } from './useFeedApplyFlow'

const t = ((key: string) => key) as unknown as TFunction
const dispatch = vi.fn() as unknown as AppDispatch

const renderFlow = (handleApply: (shiftId: number, message?: string) => Promise<void>) =>
  renderHook(() => useFeedApplyFlow({ dispatch, t, handleApply }))

describe('useFeedApplyFlow — отклик из деталей', () => {
  it('передаёт сообщение и после успеха показывает экран «отклик отправлен»', async () => {
    const handleApply = vi.fn().mockResolvedValue(undefined)
    const { result } = renderFlow(handleApply)

    await act(() => result.current.applyFromDetails(7, 'Готов выйти'))

    expect(handleApply).toHaveBeenCalledWith(7, 'Готов выйти')
    expect(result.current.applicationSuccess).toEqual({ open: true, shiftId: 7 })
    expect(result.current.profileAlert.open).toBe(false)
  })

  it('при ошибке показывает причину и пробрасывает её — шаг с сообщением остаётся открытым', async () => {
    const error = { kind: 'generic', message: 'Профиль не заполнен' }
    const { result } = renderFlow(vi.fn().mockRejectedValue(error))

    await act(async () => {
      await expect(result.current.applyFromDetails(7)).rejects.toBe(error)
    })

    expect(result.current.profileAlert.open).toBe(true)
    expect(result.current.applicationSuccess.open).toBe(false)
  })
})
