import { useRef, useState } from 'react'
import { StyleProp, StyleSheet, TextStyle, TouchableOpacity, ViewStyle } from 'react-native'
import { Text } from './Text'
import { InfoSheet, infoStyles } from './InfoSheet'
import { useSessionStore, sessionNet } from '../features/session/store'
import { useProfileStore } from '../features/profile/store'
import { formatMoney, formatSigned, signColor } from '../features/profile/format'
import { winRate } from '../features/profile/stats'
import type { CrapsRecord, GameId, HandRecord } from '../features/profile/types'
import { sizedStyles, TableSize } from '../lib/tableSize'

type Props = {
  game: GameId
  size?: TableSize
  /** Keep showing the last net (e.g. while craps dice animate, so the line doesn't give the roll away). */
  hold?: boolean
  style?: StyleProp<TextStyle>
  /** Extra style for the touch area (e.g. alignment in a header). */
  containerStyle?: StyleProp<ViewStyle>
}

// The line is small; hitSlop takes the touch area to 44dp without making the footer or header taller.
// 15 + 15 + an 11pt line (~14dp, the smallest size used, in the roulette/craps headers) = 44dp.
const HIT_SLOP = { top: 15, bottom: 15, left: 10, right: 10 }

/** "Session +$45": this sitting's net at a game. Tap for the session's W/L (or craps roll) stats. */
export function SessionNet({ game, size = 'regular', hold = false, style, containerStyle }: Props) {
  const hasProfile = useProfileStore(s => s.profiles.some(p => p.id === s.activeProfileId))
  const stats = useSessionStore(s => s.stats)
  const [open, setOpen] = useState(false)
  // While held, the line and the sheet both show the record as it stood when the hold began. The store update
  // and the caller's hold flag land in the same render (one press handler, batched), so nothing slips through.
  const shown = useRef(stats)
  if (!hold) shown.current = stats
  if (!hasProfile) return null

  const net = sessionNet(shown.current, game)
  const s = SHEETS[size]
  const lines = game === 'craps' ? crapsLines(shown.current.craps) : handLines(shown.current[game], game)
  return (
    <>
      <TouchableOpacity testID="session-net" accessibilityRole="button" accessibilityLabel="Session stats"
        onPress={() => setOpen(true)} hitSlop={HIT_SLOP} style={[s.touch, containerStyle]}>
        {/* On a narrow screen the session line shrinks before the balance beside it does. */}
        <Text testID="session-net-text" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[s.text, style, { color: net === 0 ? ZERO : signColor(net) }]}>
          Session {formatSigned(net)}
        </Text>
      </TouchableOpacity>
      <InfoSheet visible={open} testID="session-stats" title="Session stats" onClose={() => setOpen(false)}>
        {lines.map(l => <Text key={l} style={infoStyles.body}>{l}</Text>)}
      </InfoSheet>
    </>
  )
}

/** Labels match the profile's stats: a roulette round is a spin, a 0-net baccarat hand is a tie. */
function handLines(r: HandRecord, game: Exclude<GameId, 'craps'>): string[] {
  const rate = winRate(r)
  const rounds = game === 'roulette' ? 'Spins' : 'Hands'
  const draws = game === 'baccarat' ? 'ties' : 'pushes'
  return [
    `${rounds}: ${r.wins + r.losses + r.pushes}`,
    `Wins / losses / ${draws}: ${r.wins} / ${r.losses} / ${r.pushes}`,
    `Win rate: ${rate == null ? '—' : `${Math.round(rate * 100)}%`}`,
    `Biggest win: ${formatMoney(r.biggestWin)}`,
    `Net: ${formatSigned(r.net)}`,
  ]
}

function crapsLines(r: CrapsRecord): string[] {
  return [
    `Rolls: ${r.rolls}`,
    `Points made: ${r.pointsMade}`,
    `Seven-outs: ${r.sevenOuts}`,
    `Longest roll: ${r.longestRoll}`,
    `Biggest win: ${formatMoney(r.biggestWin)}`,
    `Net: ${formatSigned(r.net)}`,
  ]
}

const ZERO = '#aaa'

const base = StyleSheet.create({
  touch: { flexShrink: 1 },
  text: { fontSize: 13, fontWeight: '700' },
})

const SHEETS = sizedStyles(base, {
  text: { fontSize: 17 },
})
