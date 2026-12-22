import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import '@/shared/i18n/config'
import { RoleSelector } from './RoleSelector'

// Главный шаг выбора роли: остальные шаги сюда не попадают (`flow: 'main'`).
const mocks = vi.hoisted(() => ({
  vm: {
    flow: 'main',
    completedRole: null,
    selectedRole: null,
    mainRoles: [] as unknown[],
    isLoading: false,
    isFetching: false,
    error: undefined as unknown,
    refetchRoles: vi.fn(),
    errorDialogOpen: false,
  },
}))

vi.mock('../model/useRoleSelector', () => ({ useRoleSelector: () => mocks.vm }))
vi.mock('@/components/ui/LoadingPage', () => ({
  LoadingPage: () => <div data-testid="loading-page" />,
}))

beforeEach(() => {
  vi.clearAllMocks()
  mocks.vm.mainRoles = []
  mocks.vm.isLoading = false
  mocks.vm.isFetching = false
  mocks.vm.error = undefined
})

describe('RoleSelector · каталог ролей не получен', () => {
  it('запрос ролей упал — сообщение и «Повторить», который запрашивает роли заново', () => {
    mocks.vm.error = { status: 500 }
    render(<RoleSelector onSelectRole={vi.fn()} />)

    expect(screen.getByText('Не удалось загрузить роли')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    expect(mocks.vm.refetchRoles).toHaveBeenCalledTimes(1)
  })

  it('каталог пришёл пустым — то же сообщение и «Повторить»', () => {
    render(<RoleSelector onSelectRole={vi.fn()} />)

    expect(screen.getByText('Не удалось загрузить роли')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Повторить' })).toBeInTheDocument()
  })

  it('пока идёт повторный запрос — экран загрузки вместо ошибки', () => {
    mocks.vm.error = { status: 500 }
    mocks.vm.isFetching = true
    render(<RoleSelector onSelectRole={vi.fn()} />)

    expect(screen.getByTestId('loading-page')).toBeInTheDocument()
    expect(screen.queryByText('Не удалось загрузить роли')).not.toBeInTheDocument()
  })
})
