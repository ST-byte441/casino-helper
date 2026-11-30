import { View, TouchableOpacity, StyleSheet } from 'react-native'
import { Text } from '../../../components/Text'
import { CHIP_DENOMINATIONS, CLEAR_COLOR, TABLE_MINIMUM } from '../../../lib/constants'
import { sizedStyles, TableSize } from '../../../lib/tableSize'

type Props = {
  bet: number
  balance: number
  isInfinite: boolean
  onPlaceBet: (amount: number) => void
  onClearBet: () => void
  onDeal: () => void
  onInsufficientFunds?: () => void
  size?: TableSize
}

export function BetControls({ bet, balance, isInfinite, onPlaceBet, onClearBet, onDeal, onInsufficientFunds, size = 'regular' }: Props) {
  const s = SHEETS[size]
  return (
    <View style={s.container}>
      <View style={s.chips}>
        {CHIP_DENOMINATIONS.map(denom => {
          const canAfford = isInfinite || bet + denom <= balance
          return (
            <TouchableOpacity
              key={denom}
              style={[s.chip, !canAfford && s.chipDisabled]}
              onPress={() => {
                if (!canAfford) { onInsufficientFunds?.(); return }
                onPlaceBet(denom)
              }}
            >
              <Text style={s.chipText}>${denom}</Text>
            </TouchableOpacity>
          )
        })}
        {/* Red while there is a bet to take back; grey and dimmed at $0, like Deal. */}
        <TouchableOpacity
          style={[s.clear, bet > 0 ? s.clearActive : s.clearDisabled]}
          disabled={bet <= 0}
          onPress={onClearBet}
        >
          <Text
            style={bet > 0 ? [s.clearText, s.clearTextActive] : s.clearText}
            // Large text in the narrow landscape panel: keep "Clear" on one line (phones unchanged).
            {...(size === 'large' ? { numberOfLines: 1, adjustsFontSizeToFit: true } : {})}
          >
            Clear
          </Text>
        </TouchableOpacity>
      </View>
      {/* Two halves with the chip row's gap: Deal spans exactly the $50 and Clear boxes above it. */}
      <View style={s.betRow}>
        <View style={s.betHalf}>
          <Text style={s.betLabel}>Bet: <Text style={s.betAmount}>${bet}</Text></Text>
        </View>
        <TouchableOpacity
          style={[s.deal, bet < TABLE_MINIMUM && s.dealDisabled]}
          disabled={bet < TABLE_MINIMUM}
          onPress={onDeal}
        >
          <Text style={s.dealText}>Deal</Text>
        </TouchableOpacity>
      </View>
    </View>
  )
}

const base = StyleSheet.create({
  container: { padding: 12, backgroundColor: '#1e1e2e', borderRadius: 12, margin: 8 },
  chips: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  chip: { flex: 1, paddingVertical: 12, backgroundColor: '#FFD700', borderRadius: 8, alignItems: 'center' },
  chipDisabled: { opacity: 0.3 },
  chipText: { fontWeight: '700', fontSize: 15, color: '#000' },
  clear: { flex: 1, paddingVertical: 12, backgroundColor: '#3a3a4e', borderRadius: 8, alignItems: 'center' },
  clearActive: { backgroundColor: CLEAR_COLOR },
  clearDisabled: { opacity: 0.3 },
  clearText: { color: '#aaa', fontWeight: '600' },
  clearTextActive: { color: '#fff' },
  betRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  betHalf: { flex: 1 },
  betLabel: { color: '#aaa', fontSize: 15 },
  betAmount: { color: '#fff', fontWeight: '700' },
  deal: { flex: 1, backgroundColor: '#22c55e', paddingVertical: 12, borderRadius: 8, alignItems: 'center' },
  dealDisabled: { opacity: 0.3 },
  dealText: { color: '#fff', fontWeight: '700', fontSize: 16 },
})

const SHEETS = sizedStyles(base, {
  chips: { gap: 12, marginBottom: 18 },
  betRow: { gap: 12 },
  chip: { paddingVertical: 18 },
  chipText: { fontSize: 22 },
  clear: { paddingVertical: 18 },
  clearText: { fontSize: 22 },
  betLabel: { fontSize: 22 },
  deal: { paddingVertical: 18 },
  dealText: { fontSize: 22 },
})
