import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { useTranslation } from 'react-i18next'
import '@/shared/i18n/config'
import { useAddShiftForm } from '../model/useAddShiftForm'
import { useAddShiftDrawerController } from './useAddShiftDrawerController'

// vi.mock хойстится выше импортов — спаи создаём через vi.hoisted.
const mocks = vi.hoisted(() => ({
  createShift: vi.fn(),
  updateUser: vi.fn(),
  requestPurchase: vi.fn(),
  showToast: vi.fn(),
}))

vi.mock('@/services/api/shiftsApi', () => ({
  useCreateShiftMutation: () => [mocks.createShift, { isLoading: false }],
  useUpdateShiftMutation: () => [vi.fn(), { isLoading: false }],
  useGetMyShiftsQuery: () => ({ data: undefined }),
}))
vi.mock('@/app/contexts/auth', () => ({ useAuth: () => ({ isAuthenticated: true }) }))
vi.mock('@/shared/lib/hooks/useUsers', () => ({
  useUpdateUser: () => ({ updateUser: mocks.updateUser }),
}))
vi.mock('@/store/hooks', () => ({ useAppSelector: () => ({ id: 7 }) }))
vi.mock('@/store/slices/userSlice', () => ({ selectUserData: vi.fn() }))
vi.mock('@/shared/lib/monetization/purchaseFlowContext', () => ({
  usePurchaseFlow: () => ({ requestPurchase: mocks.requestPurchase }),
}))
vi.mock('@/shared/lib/hooks/useToast', () => ({ useToast: () => ({ showToast: mocks.showToast }) }))
vi.mock('@/shared/utils/haptics', () => ({ triggerHapticFeedback: vi.fn() }))

const VENUE_ADDRESS = ['пр-т Независимости, 47']

// Заполненная вакансия заведения из Минска, открытая на последнем шаге — там, где «Сохранить».
const renderFilledVacancyOnLastStep = () => {
  const view = renderHook(() => {
    const { t } = useTranslation()
    const form = useAddShiftForm({
      initialShiftType: 'vacancy',
      initialLocation: VENUE_ADDRESS,
      initialCity: 'Минск',
      userCity: 'Минск',
    })
    const controller = useAddShiftDrawerController({
      onOpenChange: vi.fn(),
      spendsLimit: false,
      t,
      form,
    })
    return { form, controller }
  })
  act(() => {
    const { form, controller } = view.result.current
    form.setTitle('Второй су-шеф')
    form.setPosition('chef')
    form.setSpecializations(['sous_chef'])
    form.setDescription('Работа на горячем цехе')
    form.setRequirements('Опыт от года')
    controller.actions.setStep(2)
  })
  return view
}

const rejected = (error: unknown) => ({ unwrap: () => Promise.reject(error) })

beforeEach(() => {
  vi.clearAllMocks()
})

describe('форма публикации · отказ сервера при сохранении', () => {
  it('дубль вакансии с первого нажатия открывает шаг со специализациями и называет причину', async () => {
    mocks.createShift.mockReturnValue(
      rejected({
        status: 422,
        data: {
          success: false,
          code: 'duplicate_vacancy',
          errors: ['A vacancy with this position and overlapping specializations already exists.'],
        },
      })
    )
    const { result } = renderFilledVacancyOnLastStep()

    act(() => result.current.controller.actions.requestSubmit())

    await waitFor(() => expect(result.current.controller.state.step).toBe(1))
    expect(result.current.controller.derived.errors.specializationFieldError).toBe(
      'Вакансия с такой позицией и пересекающимися специализациями уже существует.'
    )
  })
})

describe('форма публикации · незаполненное поле', () => {
  it('«Сохранить» без названия ничего не отправляет и открывает шаг с названием', async () => {
    const { result } = renderFilledVacancyOnLastStep()
    act(() => result.current.form.setTitle(''))

    act(() => result.current.controller.actions.requestSubmit())

    await waitFor(() => expect(result.current.controller.state.step).toBe(0))
    expect(mocks.createShift).not.toHaveBeenCalled()
  })
})
