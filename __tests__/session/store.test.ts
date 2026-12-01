jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
)
jest.mock('zustand/middleware', () => {
  const actual = jest.requireActual('zustand/middleware')
  return { ...actual, persist: (config: any) => config, createJSONStorage: () => undefined }
})

import { useSessionStore, sessionNet } from '../../features/session/store'
import { useProfileStore } from '../../features/profile/store'
import { emptyStats } from '../../features/profile/stats'

beforeEach(() => {
  useProfileStore.setState({ profiles: [], activeProfileId: null })
  useSessionStore.setState({ stats: emptyStats() })
})

const session = () => useSessionStore.getState()

test('addHands accumulates W/L/P and net', () => {
  session().addHands('blackjack', [{ result: 'win', delta: 50 }, { result: 'loss', delta: -20 }])
  const r = session().stats.blackjack
  expect(r).toEqual({ wins: 1, losses: 1, pushes: 0, net: 30, biggestWin: 50 })
  expect(sessionNet(session().stats, 'blackjack')).toBe(30)
})

test('games are independent', () => {
  session().addHands('blackjack', [{ result: 'win', delta: 50 }])
  expect(session().stats.baccarat).toEqual(emptyStats().baccarat)
})

test('reset clears only that game', () => {
  session().addHands('blackjack', [{ result: 'win', delta: 50 }])
  session().addHands('roulette', [{ result: 'loss', delta: -5 }])
  session().reset('blackjack')
  expect(session().stats.blackjack).toEqual(emptyStats().blackjack)
  expect(session().stats.roulette.net).toBe(-5)
})

test('addCrapsRoll skips rolls without bets', () => {
  session().addCrapsRoll({ delta: 0, hadBets: false, shooterRolls: 0 })
  expect(session().stats.craps.rolls).toBe(0)
})

test('recordHands feeds the session', () => {
  useProfileStore.getState().addProfile('A', 1000, 'finite')
  useProfileStore.getState().recordHands('baccarat', [{ result: 'win', delta: 25 }])
  expect(session().stats.baccarat.net).toBe(25)
})

test('recordCrapsRoll feeds the session', () => {
  useProfileStore.getState().addProfile('A', 1000, 'finite')
  useProfileStore.getState().recordCrapsRoll({ delta: -10, hadBets: true, phaseChange: 'seven-out', shooterRolls: 3 })
  const c = session().stats.craps
  expect([c.rolls, c.sevenOuts, c.net]).toEqual([1, 1, -10])
})

test('no active profile records nothing', () => {
  useProfileStore.getState().recordHands('blackjack', [{ result: 'win', delta: 10 }])
  expect(session().stats.blackjack.net).toBe(0)
})
