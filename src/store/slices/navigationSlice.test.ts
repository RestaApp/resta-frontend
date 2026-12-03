import { describe, expect, it } from 'vitest'
import reducer, { navigateToTab, consumeCommand } from './navigationSlice'

describe('navigationSlice', () => {
  it('команда перехода на вкладку живёт, пока её не исполнили', () => {
    let state = reducer(undefined, navigateToTab('staff'))
    expect(state.command).toEqual({ type: 'NAVIGATE_TAB', tab: 'staff' })

    state = reducer(state, consumeCommand())
    expect(state.command).toBeNull()
  })
})
