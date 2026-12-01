import { View, StyleSheet } from 'react-native'
import { Text } from '../../../../components/Text'
import { FlashingBalance } from '../../../../components/FlashingBalance'
import { SessionNet } from '../../../../components/SessionNet'
import { sizedStyles, TableSize } from '../../../../lib/tableSize'

type Props = {
  size: TableSize
  balanceText: string
  /** The shown balance, for the red/green flash; null (infinite, no profile) never flashes. */
  value: number | null
  negative: boolean
  showFundsWarning: boolean
  /** 'bar': full-width footer strip (phone, large portrait). 'panel': pinned to the bottom of the landscape side panel. */
  variant?: 'bar' | 'panel'
}

export function BalanceFooter({ size, balanceText, value, negative, showFundsWarning, variant = 'bar' }: Props) {
  const s = SHEETS[size]
  const balance = (
    <FlashingBalance testID="balance" value={value} color={negative ? NEGATIVE : BALANCE} style={s.footerText}>
      Balance: {balanceText}
    </FlashingBalance>
  )
  if (variant === 'panel') {
    // Stacked at the bottom of the side panel: warning, session net, balance.
    return (
      <View style={[s.footer, panelStyles.footer]}>
        {showFundsWarning && <Text style={s.fundsWarning}>Insufficient funds</Text>}
        <SessionNet game="blackjack" size={size} />
        {balance}
      </View>
    )
  }
  // Bar: session net on the left, the warning and balance on the right.
  return (
    <View style={[s.footer, barStyles.footer]}>
      <SessionNet game="blackjack" size={size} />
      <View style={barStyles.right}>
        {showFundsWarning && <Text style={s.fundsWarning}>Insufficient funds</Text>}
        {balance}
      </View>
    </View>
  )
}

const BALANCE = '#aaa'
const NEGATIVE = '#ff5555'

const base = StyleSheet.create({
  footer: { padding: 12, backgroundColor: '#0a4a24', alignItems: 'flex-end' },
  footerText: { fontSize: 14 },
  fundsWarning: { color: '#e74c3c', fontSize: 12, fontWeight: '600', marginBottom: 2 },
})

const SHEETS = sizedStyles(base, {
  footer: { padding: 16 },
  footerText: { fontSize: 18 },
  fundsWarning: { fontSize: 16, marginBottom: 4 },
})

const barStyles = StyleSheet.create({
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  right: { alignItems: 'flex-end', flexShrink: 0, marginLeft: 8 },
})

// The panel already has the header's background; push the balance to the panel's bottom edge.
const panelStyles = StyleSheet.create({
  footer: { marginTop: 'auto', backgroundColor: 'transparent', alignItems: 'flex-start' },
})
