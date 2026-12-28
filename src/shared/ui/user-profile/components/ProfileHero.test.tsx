import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ProfileHero } from './ProfileHero'

describe('ProfileHero', () => {
  it('показывает имя и строку «ник · город · роль»', () => {
    render(
      <ProfileHero
        userProfile={{ username: 'veranda', city: 'Минск' }}
        userName="Ресторан Веранда"
        roleLabel="Ресторан полного сервиса"
      />
    )

    expect(screen.getByRole('heading', { name: 'Ресторан Веранда' })).toBeInTheDocument()
    expect(screen.getByText('@veranda · Минск · Ресторан полного сервиса')).toBeInTheDocument()
  })

  it('без ника и города остаётся одна роль', () => {
    render(<ProfileHero userProfile={{}} userName="Иван Петров" roleLabel="Повар" />)

    expect(screen.getByText('Повар')).toBeInTheDocument()
  })
})
