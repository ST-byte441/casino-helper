import { useEffect, useState } from 'react'
import { View, TouchableOpacity, StyleSheet, useWindowDimensions } from 'react-native'
import { Text } from '../../components/Text'
import { BackButton } from '../../components/BackButton'
import { InfoButton } from '../../components/InfoSheet'
import { HowToPlay } from '../../features/roulette/components/HowToPlay'
import { FlashingBalance } from '../../components/FlashingBalance'
import { shownBalanceFor } from '../../lib/bankroll'
import { totalStake } from '../../features/roulette/engine'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { useOrientationStore } from '../../lib/orientation'
import { useRouletteStore } from '../../features/roulette/store'
import { useProfileStore } from '../../features/profile/store'
import { useSessionStore } from '../../features/session/store'
import { SessionNet } from '../../components/SessionNet'
import { usePreferencesStore } from '../../features/preferences/store'
import { formatMoney } from '../../features/profile/format'
import { RouletteSetup } from '../../features/roulette/components/RouletteSetup'
import { BettingTable } from '../../features/roulette/components/BettingTable'
import { ResultPanel } from '../../features/roulette/components/ResultPanel'
import { Wheel } from '../../features/roulette/components/Wheel'
import { BoardOrientation } from '../../features/roulette/layout'
import { RouletteSettings, RouletteSpeed, RouletteWheel } from '../../lib/types'

const WHEEL_LABEL: Record<RouletteWheel, string> = {
  single: 'Single zero',
  double: 'Double zero',
  triple: 'Triple zero',
}
const SPEED_LABEL: Record<RouletteSpeed, string> = { slow: 'Slow', fast: 'Fast' }

const noop = () => {}
const BALANCE = '#FFD700'
const NEGATIVE = '#ff5555'

export default function RouletteScreen() {
  const router = useRouter()
  const [setupDone, setSetupDone] = useState(false)
  const [howOpen, setHowOpen] = useState(false)

  const store = useRouletteStore()
  const { profiles, activeProfileId } = useProfileStore()
  const { rouletteSettings, saveRouletteSettings } = usePreferencesStore()
  const active = profiles.find(p => p.id === activeProfileId)
  const isInfinite = active?.bankrollMode === 'infinite'
  // The header shows the balance less the chips on the layout (winning bets left up after a spin count too).
  const shown = shownBalanceFor(active, totalStake(store.bets))
  const balance = !active ? '—' : shown == null ? '∞' : formatMoney(shown)
  const isNegative = shown != null && shown < 0

  const { width, height } = useWindowDimensions()
  const orientation: BoardOrientation = width > height ? 'landscape' : 'portrait'

  // The root layout owns the orientation lock (lib/orientation.ts); the table asks for rotation while it is open.
  useEffect(() => {
    if (setupDone) useOrientationStore.getState().setRotationRequested(true)
  }, [setupDone])

  // Opening the screen starts a new session (the setup step stays in it).
  useEffect(() => { useSessionStore.getState().reset('roulette') }, [])

  // Leaving withdraws the rotation request, settles a spin in flight and starts the next visit fresh.
  useEffect(() => () => {
    useOrientationStore.getState().setRotationRequested(false)
    useRouletteStore.getState().abandon()
  }, [])

  function handleStart(s: RouletteSettings) {
    saveRouletteSettings(s)
    store.setSettings(s)
    setSetupDone(true)
  }

  if (!setupDone) return <RouletteSetup initial={rouletteSettings} onStart={handleStart} />

  const { settings, phase, result } = store
  const pill = `${WHEEL_LABEL[settings.wheel]} · ${SPEED_LABEL[settings.speed]}`

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <BackButton onPress={() => router.back()} style={styles.back} />
        <View style={styles.titleGroup}>
          <Text style={styles.pill}>{pill}</Text>
          <InfoButton testID="how-to-play-info" label="How to play" onPress={() => setHowOpen(true)} style={styles.info} />
        </View>
        {/* Balance with this session's net under it; the net shrinks to fit rather than widening the column. */}
        <View style={styles.money}>
          <FlashingBalance testID="balance" value={shown} color={isNegative ? NEGATIVE : BALANCE} style={styles.balance}>
            {balance}
          </FlashingBalance>
          <SessionNet game="roulette" style={styles.session} />
        </View>
      </View>

      {phase === 'betting' && (
        // Keyed on orientation: a rotation remounts the table, which cancels an in-progress drag.
        <BettingTable key={orientation} wheel={settings.wheel} orientation={orientation} onSpin={() => store.spin()} />
      )}

      {phase !== 'betting' && result !== null && (
        <View style={styles.wheelArea}>
          {phase === 'spinning' ? (
            <Wheel key="spinning" wheel={settings.wheel} result={result} speed={settings.speed} onDone={store.finishSpin} />
          ) : (
            // A fresh instance: `frozen` only applies at mount.
            <Wheel key="frozen" wheel={settings.wheel} result={result} speed={settings.speed} onDone={noop} frozen />
          )}
        </View>
      )}

      {phase === 'result' && result !== null && (
        <ResultPanel result={result} net={store.lastNet} onBack={store.backToTable} />
      )}
      <HowToPlay visible={howOpen} onClose={() => setHowOpen(false)} />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#13131f' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderColor: '#2a2a3e' },
  back: { color: '#fff', fontSize: 15 },
  pill: { color: '#FFD700', fontSize: 12, fontWeight: '600' },
  titleGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  info: { color: '#FFD700', fontSize: 16 },
  balance: { fontSize: 15, fontWeight: '700' },
  money: { alignItems: 'flex-end', flexShrink: 1, maxWidth: '35%' },
  session: { fontSize: 11 },
  // Flex-bounded so the wheel's onLayout sizing grows and shrinks with rotation.
  wheelArea: { flex: 1, padding: 12 },
})
