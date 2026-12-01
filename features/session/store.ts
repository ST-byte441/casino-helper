import { create } from 'zustand'
import type { GameId, ProfileStats, SettledHand, SettledRoll } from '../profile/types'
import { emptyStats, applyHands, applyCrapsRoll } from '../profile/stats'

/**
 * Stats for the current sitting at each game: not persisted. The profile store feeds it from the same
 * results it records for lifetime stats; each game screen resets its game's record when it opens.
 */
type SessionStore = {
  stats: ProfileStats
  reset: (game: GameId) => void
  addHands: (game: Exclude<GameId, 'craps'>, hands: SettledHand[]) => void
  addCrapsRoll: (roll: SettledRoll) => void
}

export const useSessionStore = create<SessionStore>()((set) => ({
  stats: emptyStats(),
  reset: (game) => set(s => ({ stats: { ...s.stats, [game]: emptyStats()[game] } })),
  addHands: (game, hands) => set(s => ({ stats: { ...s.stats, [game]: applyHands(s.stats[game], hands) } })),
  addCrapsRoll: (roll) => set(s => ({ stats: { ...s.stats, craps: applyCrapsRoll(s.stats.craps, roll) } })),
}))

export function sessionNet(stats: ProfileStats, game: GameId): number {
  return stats[game].net
}
