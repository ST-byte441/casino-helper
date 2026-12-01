jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
)
jest.mock('zustand/middleware', () => {
  const actual = jest.requireActual('zustand/middleware')
  return { ...actual, persist: (config: any) => config, createJSONStorage: () => undefined }
})

import React from 'react'
import { StyleSheet } from 'react-native'
import { render, fireEvent, act } from '@testing-library/react-native'
import { SessionNet } from '../../components/SessionNet'
import { useSessionStore } from '../../features/session/store'
import { useProfileStore } from '../../features/profile/store'
import { emptyStats } from '../../features/profile/stats'
import type { BankrollMode } from '../../features/profile/types'

function withProfile(mode: BankrollMode = 'finite') {
  useProfileStore.getState().addProfile('A', 1000, mode)
}

function setSession(patch: Partial<ReturnType<typeof emptyStats>>) {
  act(() => useSessionStore.setState({ stats: { ...emptyStats(), ...patch } }))
}

const hand = (r: Partial<ReturnType<typeof emptyStats>['blackjack']>) => ({ ...emptyStats().blackjack, ...r })
const textOf = (el: any) => [el.props.children].flat().join('')
const colorOf = (el: any) => StyleSheet.flatten(el.props.style).color

beforeEach(() => {
  useProfileStore.setState({ profiles: [], activeProfileId: null })
  useSessionStore.setState({ stats: emptyStats() })
})

test('hidden with no active profile', () => {
  const { queryByTestId } = render(<SessionNet game="blackjack" />)
  expect(queryByTestId('session-net')).toBeNull()
})

test('shows $0 grey at start', () => {
  withProfile()
  const { getByTestId } = render(<SessionNet game="blackjack" />)
  const t = getByTestId('session-net-text')
  expect(textOf(t)).toBe('Session $0')
  expect(colorOf(t)).toBe('#aaa')
})

test('positive net is +$ green', () => {
  withProfile()
  setSession({ blackjack: hand({ net: 45 }) })
  const t = render(<SessionNet game="blackjack" />).getByTestId('session-net-text')
  expect(textOf(t)).toBe('Session +$45')
  expect(colorOf(t)).toBe('#4caf50')
})

test('negative net is −$ red', () => {
  withProfile()
  setSession({ roulette: hand({ net: -30 }) })
  const t = render(<SessionNet game="roulette" />).getByTestId('session-net-text')
  expect(textOf(t)).toBe('Session −$30')
  expect(colorOf(t)).toBe('#ff5555')
})

test('shown with an unlimited bankroll', () => {
  withProfile('infinite')
  expect(render(<SessionNet game="baccarat" />).getByTestId('session-net')).toBeTruthy()
})

test('accessible as a button with a 44dp target that does not grow the layout', () => {
  withProfile()
  const { getByLabelText, getByTestId } = render(<SessionNet game="blackjack" />)
  const btn = getByLabelText('Session stats')
  expect(btn.props.accessibilityRole).toBe('button')
  // The touch area reaches 44dp through hitSlop, so the footer/header it sits in keeps its height.
  expect(StyleSheet.flatten(btn.props.style)?.minHeight).toBeUndefined()
  const lineHeight = StyleSheet.flatten(getByTestId('session-net-text').props.style).fontSize * 1.3
  const slop = btn.props.hitSlop
  expect(lineHeight + slop.top + slop.bottom).toBeGreaterThanOrEqual(44)
})

test('hold keeps the last net', () => {
  withProfile()
  const r = render(<SessionNet game="craps" hold />)
  setSession({ craps: { ...emptyStats().craps, net: 100 } })
  r.rerender(<SessionNet game="craps" hold />)
  expect(textOf(r.getByTestId('session-net-text'))).toBe('Session $0')
  r.rerender(<SessionNet game="craps" hold={false} />)
  expect(textOf(r.getByTestId('session-net-text'))).toBe('Session +$100')
})

test('tap opens hand stats', () => {
  withProfile()
  setSession({ blackjack: hand({ wins: 2, losses: 1, pushes: 1, net: 40, biggestWin: 50 }) })
  const { getByTestId, getByText } = render(<SessionNet game="blackjack" />)
  fireEvent.press(getByTestId('session-net'))
  expect(getByTestId('session-stats')).toBeTruthy()
  for (const line of ['Session stats', 'Hands: 4', 'Wins / losses / pushes: 2 / 1 / 1', 'Win rate: 67%',
    'Biggest win: $50', 'Net: +$40']) expect(getByText(line)).toBeTruthy()
})

test('win rate is — with no decided hands', () => {
  withProfile()
  const { getByTestId, getByText } = render(<SessionNet game="baccarat" />)
  fireEvent.press(getByTestId('session-net'))
  expect(getByText('Win rate: —')).toBeTruthy()
})

test('tap opens craps stats', () => {
  withProfile()
  setSession({ craps: { rolls: 5, pointsMade: 1, sevenOuts: 1, longestRoll: 4, biggestWin: 30, net: -15 } })
  const { getByTestId, getByText } = render(<SessionNet game="craps" />)
  fireEvent.press(getByTestId('session-net'))
  for (const line of ['Rolls: 5', 'Points made: 1', 'Seven-outs: 1', 'Longest roll: 4', 'Biggest win: $30',
    'Net: −$15']) expect(getByText(line)).toBeTruthy()
})

describe('final review fixes', () => {
  test('hold also freezes the stats sheet, so a tap mid-roll does not give the roll away', () => {
    withProfile()
    const r = render(<SessionNet game="craps" hold />)
    setSession({ craps: { rolls: 1, pointsMade: 0, sevenOuts: 0, longestRoll: 1, biggestWin: 5, net: 5 } })
    r.rerender(<SessionNet game="craps" hold />)
    fireEvent.press(r.getByTestId('session-net'))
    expect(r.getByText('Rolls: 0')).toBeTruthy()
    expect(r.getByText('Net: $0')).toBeTruthy()
    expect(r.queryByText('Net: +$5')).toBeNull()
  })

  test('the session line yields to the balance on narrow screens: one line, shrinks to fit', () => {
    withProfile()
    const { getByTestId } = render(<SessionNet game="blackjack" />)
    const text = getByTestId('session-net-text')
    expect(text.props.numberOfLines).toBe(1)
    expect(text.props.adjustsFontSizeToFit).toBe(true)
    expect(StyleSheet.flatten(getByTestId('session-net').props.style).flexShrink).toBe(1)
  })

  test('the touch target reaches 44dp even at the 11pt header size', () => {
    withProfile()
    const { getByLabelText } = render(<SessionNet game="roulette" style={{ fontSize: 11 }} />)
    const slop = getByLabelText('Session stats').props.hitSlop
    expect(11 * 1.3 + slop.top + slop.bottom).toBeGreaterThanOrEqual(44)
  })
})

describe('per-game labels', () => {
  test('roulette counts spins, not hands', () => {
    withProfile()
    setSession({ roulette: hand({ wins: 2, losses: 3, pushes: 1, net: -10 }) })
    const { getByTestId, getByText, queryByText } = render(<SessionNet game="roulette" />)
    fireEvent.press(getByTestId('session-net'))
    expect(getByText('Spins: 6')).toBeTruthy()
    expect(queryByText(/^Hands:/)).toBeNull()
  })

  test('baccarat calls its pushes ties, as the profile does', () => {
    withProfile()
    setSession({ baccarat: hand({ wins: 1, losses: 1, pushes: 2 }) })
    const { getByTestId, getByText } = render(<SessionNet game="baccarat" />)
    fireEvent.press(getByTestId('session-net'))
    expect(getByText('Hands: 4')).toBeTruthy()
    expect(getByText('Wins / losses / ties: 1 / 1 / 2')).toBeTruthy()
  })
})
