import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import '@/shared/i18n/config'
import type { VacancyApiItem } from '@/services/api/shiftsApi'
import { useShiftOwnerActions } from './useShiftOwnerActions'

// vi.mock хойстится выше импортов — спаи создаём через vi.hoisted.
const mocks = vi.hoisted(() => ({ deleteShift: vi.fn(), showToast: vi.fn() }))

vi.mock('@/shared/lib/hooks/useDeleteShift', () => ({
  useDeleteShift: () => ({ deleteShift: mocks.deleteShift, isLoading: false }),
}))
vi.mock('@/shared/lib/hooks/useToast', () => ({ useToast: () => ({ showToast: mocks.showToast }) }))

const openVacancy: VacancyApiItem = { id: 42, title: 'Официант', status: 'open' }
const onClose = vi.fn()

const renderActions = (vacancyData: VacancyApiItem | null = openVacancy) =>
  renderHook(() => useShiftOwnerActions({ shiftId: 42, vacancyData, onClose }))

beforeEach(() => {
  vi.clearAllMocks()
})

describe('useShiftOwnerActions · редактирование', () => {
  it('открытую публикацию можно редактировать', () => {
    expect(renderActions().result.current.canEdit).toBe(true)
  })

  it.each([
    ['кандидат выбран', { ...openVacancy, selected_applicant: { id: 7 } }],
    ['публикация закрыта', { ...openVacancy, status: 'closed' }],
    ['вакансия занята', { ...openVacancy, status: 'filled' }],
  ] as [string, VacancyApiItem][])('%s — редактирование недоступно', (_name, vacancyData) => {
    expect(renderActions(vacancyData).result.current.canEdit).toBe(false)
  })

  it('без ответа API форму заполнить нечем — редактирование недоступно', () => {
    expect(renderActions(null).result.current.canEdit).toBe(false)
  })
})

describe('useShiftOwnerActions · удаление', () => {
  it('после удаления сообщает об успехе и закрывает детали', async () => {
    mocks.deleteShift.mockResolvedValue({ success: true })
    const { result } = renderActions()

    await act(() => result.current.remove())

    expect(mocks.deleteShift).toHaveBeenCalledWith('42')
    expect(mocks.showToast).toHaveBeenCalledWith('Объявление удалено', 'success')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('удаление не удалось — детали остаются открытыми, видна ошибка', async () => {
    mocks.deleteShift.mockRejectedValue({ status: 500 })
    const { result } = renderActions()

    await act(() => result.current.remove())

    expect(mocks.showToast).toHaveBeenCalledWith('Не удалось удалить объявление.', 'error')
    expect(onClose).not.toHaveBeenCalled()
  })
})
