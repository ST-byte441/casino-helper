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
const HIT_SLOP = { top: 14, bottom: 14, left: 10, right: 10 }

/** "Session +$45": this sitting's net at a game. Tap for the session's W/L (or craps roll) stats. */
export function SessionNet({ game, size = 'regular', hold = false, style, containerStyle }: Props) {
  const hasProfile = useProfileStore(s => s.profiles.some(p => p.id === s.activeProfileId))
  const stats = useSessionStore(s => s.stats)
  const [open, setOpen] = useState(false)
  const shownNet = useRef(sessionNet(stats, game))
  if (!hold) shownNet.current = sessionNet(stats, game)
  if (!hasProfile) return null

  const net = shownNet.current
  const s = SHEETS[size]
  const lines = game === 'craps' ? crapsLines(stats.craps) : handLines(stats[game])
  return (
    <>
      <TouchableOpacity testID="session-net" accessibilityRole="button" accessibilityLabel="Session stats"
        onPress={() => setOpen(true)} hitSlop={HIT_SLOP} style={containerStyle}>
        <Text testID="session-net-text" style={[s.text, style, { color: net === 0 ? ZERO : signColor(net) }]}>
          Session {formatSigned(net)}
        </Text>
      </TouchableOpacity>
      <InfoSheet visible={open} testID="session-stats" title="Session stats" onClose={() => setOpen(false)}>
        {lines.map(l => <Text key={l} style={infoStyles.body}>{l}</Text>)}
      </InfoSheet>
    </>
  )
}

function handLines(r: HandRecord): string[] {
  const rate = winRate(r)
  return [
    `Hands: ${r.wins + r.losses + r.pushes}`,
    `Wins / losses / pushes: ${r.wins} / ${r.losses} / ${r.pushes}`,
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
  text: { fontSize: 13, fontWeight: '700' },
})

const SHEETS = sizedStyles(base, {
  text: { fontSize: 17 },
})
