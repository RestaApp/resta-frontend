import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import '@/shared/i18n/config'
import { TelegramConfirmStep } from './TelegramConfirmStep'
import type { UiRole } from '@/shared/types/roles.types'

const mocks = vi.hoisted(() => ({
  step: {
    displayName: 'Анна',
    editedName: '',
    setEditedName: vi.fn(),
    displayUsername: '@anna',
    manualPhone: '',
    selectedCity: 'Минск',
    address: '',
    isBusiness: false,
    nameError: null as string | null,
    phoneError: null,
    cityError: null,
    addressError: null,
    isPhoneFilled: false,
    isPhoneShared: false,
    isRequestingPhone: false,
    isRequestingLocation: false,
    isSaving: false,
    handlePhoneShare: vi.fn(),
    handleLocationShare: vi.fn(),
    handleContinue: vi.fn(),
    setManualPhone: vi.fn(),
    setSelectedCity: vi.fn(),
    setAddress: vi.fn(),
    setNameError: vi.fn(),
    setPhoneError: vi.fn(),
    setCityError: vi.fn(),
    setAddressError: vi.fn(),
  },
}))

vi.mock('../../model/useTelegramConfirmStep', () => ({
  useTelegramConfirmStep: () => mocks.step,
}))
vi.mock('@/store/hooks', () => ({ useAppSelector: () => ({ id: 7 }) }))
vi.mock('@/components/ui/city-autocomplete-field', () => ({
  CityAutocompleteField: () => <div data-testid="city-field" />,
}))

const onBusinessNameChange = vi.fn()
// jsdom прокрутку не умеет: подменяем, чтобы видеть, к какому разделу прокрутили.
const scrollIntoView = vi.fn()
Element.prototype.scrollIntoView = scrollIntoView

const renderStep = (selectedRole: UiRole, businessName = '') =>
  render(
    <TelegramConfirmStep
      selectedRole={selectedRole}
      businessName={businessName}
      onBusinessNameChange={onBusinessNameChange}
      onContinue={vi.fn()}
      onBack={vi.fn()}
    />
  )

beforeEach(() => {
  vi.clearAllMocks()
  mocks.step.isBusiness = false
  mocks.step.nameError = null
})

describe('TelegramConfirmStep · название заведения и компании', () => {
  it('заведение: обязательное поле «Название заведения» с пояснением, имя в карточке не правится', () => {
    mocks.step.isBusiness = true
    renderStep('venue')

    expect(screen.getByRole('textbox', { name: 'НАЗВАНИЕ ЗАВЕДЕНИЯ' })).toHaveValue('')
    expect(screen.getByPlaceholderText('Например: Централь')).toBeInTheDocument()
    expect(
      screen.getByText('Под этим названием заведение увидят сотрудники и поставщики.')
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Имя' })).not.toBeInTheDocument()
  })

  it('поставщик: поле называется «Название компании»', () => {
    mocks.step.isBusiness = true
    renderStep('supplier')

    expect(screen.getByRole('textbox', { name: 'НАЗВАНИЕ КОМПАНИИ' })).toBeInTheDocument()
    expect(screen.getByText('Под этим названием компанию увидят заведения.')).toBeInTheDocument()
  })

  it('ввод названия уходит родителю и снимает ошибку поля', () => {
    mocks.step.isBusiness = true
    mocks.step.nameError = 'Обязательное поле.'
    renderStep('venue')

    expect(screen.getByText('Обязательное поле.')).toBeInTheDocument()

    fireEvent.change(screen.getByRole('textbox', { name: 'НАЗВАНИЕ ЗАВЕДЕНИЯ' }), {
      target: { value: 'Централь' },
    })

    expect(onBusinessNameChange).toHaveBeenCalledWith('Централь')
    expect(mocks.step.setNameError).toHaveBeenCalledWith(null)
  })

  it('ошибка под названием — экран прокручивается к этому полю', async () => {
    mocks.step.isBusiness = true
    mocks.step.nameError = 'Обязательное поле.'
    renderStep('venue')

    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1))
    expect(scrollIntoView.mock.contexts[0]).toContainElement(
      screen.getByRole('textbox', { name: 'НАЗВАНИЕ ЗАВЕДЕНИЯ' })
    )
  })

  it('пока ошибок нет, экран никуда не прокручивается', () => {
    mocks.step.isBusiness = true
    renderStep('venue')

    expect(scrollIntoView).not.toHaveBeenCalled()
  })

  it('сотрудник: поля названия нет, имя правится карандашом в карточке', () => {
    renderStep('chef')

    expect(screen.queryByRole('textbox', { name: /НАЗВАНИЕ/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Имя' })).toBeInTheDocument()
  })
})
