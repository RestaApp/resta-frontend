import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import '@/shared/i18n/config'
import { ExpandableText } from './expandable-text'

// В jsdom нет вёрстки: высоту абзаца и его содержимого задаём сами.
const layOut = ({
  contentHeight,
  visibleHeight,
}: {
  contentHeight: number
  visibleHeight: number
}) => {
  vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(contentHeight)
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(visibleHeight)
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('ExpandableText', () => {
  it('короткий текст показан целиком, кнопки нет', () => {
    layOut({ contentHeight: 40, visibleHeight: 40 })

    render(<ExpandableText text="Платят вовремя" />)

    expect(screen.getByText('Платят вовремя')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('длинный текст свёрнут до трёх строк и разворачивается по «Читать далее»', () => {
    layOut({ contentHeight: 400, visibleHeight: 60 })
    render(<ExpandableText text="Очень длинный отзыв" />)
    expect(screen.getByText('Очень длинный отзыв')).toHaveClass('line-clamp-3')

    fireEvent.click(screen.getByRole('button', { name: 'Читать далее' }))

    expect(screen.getByText('Очень длинный отзыв')).not.toHaveClass('line-clamp-3')
  })

  it('развёрнутый текст сворачивается обратно по «Свернуть»', () => {
    layOut({ contentHeight: 400, visibleHeight: 60 })
    render(<ExpandableText text="Очень длинный отзыв" />)
    fireEvent.click(screen.getByRole('button', { name: 'Читать далее' }))

    fireEvent.click(screen.getByRole('button', { name: 'Свернуть' }))

    expect(screen.getByText('Очень длинный отзыв')).toHaveClass('line-clamp-3')
  })

  it('переносы строк автора сохраняются, длинное слово переносится', () => {
    layOut({ contentHeight: 40, visibleHeight: 40 })

    render(<ExpandableText text={'Плюсы:\n— кормят'} />)

    expect(screen.getByText(/Плюсы:/)).toHaveClass('whitespace-pre-wrap', 'break-words')
  })
})
