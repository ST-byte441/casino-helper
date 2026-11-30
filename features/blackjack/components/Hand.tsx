import { View, ScrollView, StyleSheet } from 'react-native'
import { Text } from '../../../components/Text'
import { Card as CardType } from '../../../lib/types'
import { Card, CardPlaceholder } from './Card'
import { formatHandTotal, scoreHand } from '../engine'
import { sizedStyles, TableSize } from '../../../lib/tableSize'

type Props = {
  hand: CardType[]
  label: string
  hideScore?: boolean
  active?: boolean
  status?: 'bust' | 'stood'
  /** Show soft hands as both totals, e.g. "7/17" */
  showSoftTotal?: boolean
  size?: TableSize
  /** Money on this hand; above 0 it shows as a chip badge next to the label. */
  stake?: number
  /** Muted text after the badge (or alone with no badge), e.g. "· last bet". */
  stakeNote?: string
  /** With no cards, this many dashed card outlines mark where the cards will land. */
  placeholderCards?: number
}

export function Hand({ hand, label, hideScore, active, status, showSoftTotal, size = 'regular', stake, stakeNote, placeholderCards }: Props) {
  const s = SHEETS[size]
  const showStake = stake != null && stake > 0
  // Without a badge or note the label renders exactly as before (dealer, sandbox).
  const inRow = showStake || !!stakeNote
  const labelText = <Text style={inRow ? [s.label, s.labelInRow, active && s.activeLabel] : [s.label, active && s.activeLabel]}>{label}</Text>
  const score = hand.some(c => c.faceDown) ? '?' : showSoftTotal ? formatHandTotal(hand) : scoreHand(hand)
  return (
    <View style={[s.container, active && s.activeContainer]}>
      {!inRow ? labelText : (
      <View style={s.labelRow}>
        {labelText}
        {showStake && (
          <View testID="hand-stake" style={s.stake}>
            <View style={s.stakeChip} />
            <Text style={s.stakeText}>${stake}</Text>
          </View>
        )}
        {stakeNote && <Text testID="hand-stake-note" style={s.stakeNote}>{stakeNote}</Text>}
      </View>
      )}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.cards}>
        {hand.map((card, i) => <Card key={i} card={card} size={size} />)}
        {hand.length === 0 && Array.from({ length: placeholderCards ?? 0 }, (_, i) => <CardPlaceholder key={i} size={size} />)}
      </ScrollView>
      {status === 'bust' && (
        <View style={[s.badge, s.bustBadge]}>
          <Text style={s.badgeText}>Bust</Text>
        </View>
      )}
      {status === 'stood' && (
        <View style={[s.badge, s.stoodBadge]}>
          <Text style={s.badgeText}>Stood</Text>
        </View>
      )}
      {!hideScore && <Text style={s.score}>Score: {score}</Text>}
    </View>
  )
}

const base = StyleSheet.create({
  container: { alignItems: 'center', marginVertical: 8, borderRadius: 12, borderWidth: 2, borderColor: 'transparent', paddingVertical: 6, paddingHorizontal: 12 },
  activeContainer: { borderColor: '#FFD700', backgroundColor: 'rgba(255,215,0,0.08)' },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  label: { color: '#aaa', fontSize: 13, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 1 },
  labelInRow: { marginBottom: 0 },
  stake: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(0,0,0,0.35)',
    borderRadius: 10, paddingLeft: 2, paddingRight: 7, paddingVertical: 2 },
  stakeChip: { width: 14, height: 14, borderRadius: 7, backgroundColor: '#FFD700',
    borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.6)' },
  stakeText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  stakeNote: { color: 'rgba(255,255,255,0.5)', fontSize: 11 },
  activeLabel: { color: '#FFD700' },
  cards: { flexDirection: 'row', paddingHorizontal: 8 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, marginTop: 4 },
  bustBadge: { backgroundColor: '#c0392b' },
  stoodBadge: { backgroundColor: '#444' },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  score: { color: '#fff', fontSize: 16, fontWeight: '600', marginTop: 6 },
})

const SHEETS = sizedStyles(base, {
  container: { paddingVertical: 9, paddingHorizontal: 18, marginVertical: 12 },
  label: { fontSize: 18 },
  labelRow: { gap: 8, marginBottom: 6 },
  stake: { borderRadius: 13, paddingLeft: 3, paddingRight: 9 },
  stakeChip: { width: 19, height: 19, borderRadius: 10 },
  stakeText: { fontSize: 16 },
  stakeNote: { fontSize: 15 },
  badgeText: { fontSize: 15 },
  score: { fontSize: 22 },
})
