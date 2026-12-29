import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ProfileHero } from './ProfileHero'

describe('ProfileHero', () => {
  it('показывает имя, а город и роль — отдельными строками', () => {
    render(
      <ProfileHero
        userProfile={{ city: 'Минск' }}
        userName="Ресторан Веранда"
        roleLabel="Ресторан полного сервиса"
      />
    )

    expect(screen.getByRole('heading', { name: 'Ресторан Веранда' })).toBeInTheDocument()
    expect(screen.getByText('Минск')).toBeInTheDocument()
    expect(screen.getByText('Ресторан полного сервиса')).toBeInTheDocument()
  })

  it('длинное имя переносится на следующую строку, а не обрезается многоточием', () => {
    render(
      <ProfileHero
        userProfile={{}}
        userName="Кофейня «Утро на Немиге» и пекарня"
        roleLabel="Кофейня"
      />
    )

    const name = screen.getByRole('heading', { name: 'Кофейня «Утро на Немиге» и пекарня' })
    expect(name).toHaveClass('line-clamp-3', 'break-words')
    expect(name).not.toHaveClass('truncate')
  })

  it('без города остаётся одна роль', () => {
    render(<ProfileHero userProfile={{}} userName="Иван Петров" roleLabel="Повар" />)

    expect(screen.getByText('Повар')).toBeInTheDocument()
  })

  it('города нет — показывает первый адрес', () => {
    render(
      <ProfileHero
        userProfile={{ location: ['', 'Минск, пр. Независимости, 10'] }}
        userName="Ресторан Веранда"
        roleLabel="Ресторан"
      />
    )

    expect(screen.getByText('Минск, пр. Независимости, 10')).toBeInTheDocument()
  })

  it('под строками показывает переданное содержимое', () => {
    render(
      <ProfileHero userProfile={{}} userName="Ресторан Веранда" roleLabel="Ресторан">
        <span>Набор открыт</span>
      </ProfileHero>
    )

    expect(screen.getByText('Набор открыт')).toBeInTheDocument()
  })
})
