import React, { useState, useRef } from 'react'
import { View, ScrollView, StyleSheet, TouchableOpacity, useWindowDimensions } from 'react-native'
import { Text } from '../../../../components/Text'
import { BackButton } from '../../../../components/BackButton'
import { SessionNet } from '../../../../components/SessionNet'
import { FlashingBalance } from '../../../../components/FlashingBalance'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { useCrapsStore } from '../../store'
import { shownBalance } from '../../bankroll'
import { useProfileStore } from '../../../profile/store'
import { formatMoney } from '../../../profile/format'
import { getBetQuality } from '../../strategy'
import {
  isValidBetForVariant, isValidBetForPhase, suggestedBetIncrement, getMaxOdds, getMaxLayOdds, isCleanOdds, isCleanLayOdds,
  isCleanPlace,
} from '../../engine'
import { DiceDisplay } from '../DiceDisplay'
import { BetCategoryPanel } from '../BetCategoryPanel'
import { BetRow } from '../BetRow'
import { OddsRow } from '../OddsRow'
import { HopBetGrid } from '../HopBetGrid'
import { RollButton } from '../RollButton'
import { RollResultBanner } from '../RollResultBanner'
import { RollOverlay } from '../RollOverlay'
import { AssistInfo } from '../AssistInfo'
import { InfoButton } from '../../../../components/InfoSheet'
import { BetType } from '../../../../lib/types'
import { CLEAR_COLOR } from '../../../../lib/constants'

type CrapsSnapshot = Pick<ReturnType<typeof useCrapsStore.getState>,
  'phase' | 'dice' | 'point' | 'bets' | 'lastRoll' | 'lastDelta'>

/** Today's phone-portrait craps screen: the bet list (panels and rows), the dice and the roll footer. */
export function CrapsListView() {
  const router = useRouter()
  const { width } = useWindowDimensions()
  const live = useCrapsStore()
  // The dice thrown over the list after ROLL. The store has already rolled; until the dice land the list shows
  // `before` (the table as it was, and its balance), so nothing gives the result away. Actions stay live.
  const [rolling, setRolling] = useState<{ dice: [number, number]; before: CrapsSnapshot; shown: number | null } | null>(null)
  const store = rolling ? { ...live, ...rolling.before } : live
  const { profiles, activeProfileId } = useProfileStore()
  const active = profiles.find(p => p.id === activeProfileId)
  const isInfinite = active?.bankrollMode === 'infinite'
  // The balance less the chips on the table, as on a digital craps machine.
  const liveShown = active && !isInfinite ? shownBalance(active.balance, live.bets) : null
  const shown = rolling ? rolling.shown : liveShown
  const balance = !active ? '—' : shown == null ? '∞' : formatMoney(shown)

  const [showBanner, setShowBanner] = useState(false)
  const [infoOpen, setInfoOpen] = useState(false)
  const [showFundsWarning, setFundsWarning] = useState(false)
  const fundsTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  function triggerFundsWarning() {
    setFundsWarning(true)
    clearTimeout(fundsTimer.current)
    fundsTimer.current = setTimeout(() => setFundsWarning(false), 2000)
  }

  const { phase, dice, point, bets, tableRules, assistEnabled, lastRoll, lastDelta } = store

  const variant = tableRules.variant
  // Clear: take down every bet allowed (contract bets keep their flat bet, lose their odds).
  const notice = useCrapsStore(s => s.notice)
  const canClear = useCrapsStore(s => s.canClear())
  const clearOff = !canClear || rolling !== null
  const passBet = bets.find(b => b.type === 'pass')
  const dontPassBet = bets.find(b => b.type === 'dont-pass')

  function handleRoll() {
    const s0 = useCrapsStore.getState()
    const before: CrapsSnapshot = {
      phase: s0.phase, dice: s0.dice, point: s0.point, bets: s0.bets, lastRoll: s0.lastRoll, lastDelta: s0.lastDelta,
    }
    setShowBanner(false)
    live.roll()
    const s1 = useCrapsStore.getState()
    // The store refused (no new roll): don't replay the old dice.
    if (s1.lastRoll === s0.lastRoll || !s1.dice) return
    setRolling({ dice: s1.dice, before, shown: liveShown })
  }

  function rollShown() {
    setRolling(null)
    setShowBanner(true)
  }

  function getQuality(type: BetType, number?: number) {
    if (!assistEnabled) return null
    const bet = bets.find(b => b.type === type && (number == null || b.number === number))
    const hasOdds = (bet?.odds ?? 0) > 0
    // Each line bet's odds are measured against its own cap: take odds for Pass, lay odds for Don't Pass.
    const maxOdds = !point || !bet ? 0
      : type === 'dont-pass' ? getMaxLayOdds(bet.amount, point, tableRules.oddsMultiple)
      : getMaxOdds(bet.amount, point, tableRules.oddsMultiple)
    const oddsAtMax = hasOdds && (bet?.odds ?? 0) >= maxOdds
    return getBetQuality(type, hasOdds, oddsAtMax, number)
  }

  function betAmount(type: string, number?: number) {
    return bets.filter(b => b.type === type && (number == null || b.number === number)).reduce((s, b) => s + b.amount, 0)
  }

  function tryPlaceBet(type: BetType, amount: number, num?: number, hopDice?: [number, number]) {
    if (active && !isInfinite && amount > shownBalance(active.balance, bets)) {
      triggerFundsWarning()
      return
    }
    store.placeBet(type, amount, num, hopDice)
  }

  function addBet(type: BetType, num?: number, amount?: number) {
    tryPlaceBet(type, amount ?? suggestedBetIncrement(type, num), num)
  }

  // Sums win deltas for a set of bet type+number specs across ALL matching bets in the last roll
  function categoryWin(...specs: Array<[BetType, number?]>): number | undefined {
    if (!showBanner || !lastRoll) return undefined
    const total = lastRoll.outcomes.reduce((sum, o) => {
      if (o.result !== 'win') return sum
      const bet = bets.find(b => b.id === o.betId)
      if (!bet) return sum
      const matches = specs.some(([type, num]) => bet.type === type && (num == null || bet.number === num))
      return matches ? sum + o.delta : sum
    }, 0)
    return total > 0 ? total : undefined
  }

  // Returns the delta from the last roll for a specific bet (used for place bet win indicators)
  function lastWinDelta(type: BetType, number?: number): number | undefined {
    if (!showBanner || !lastRoll) return undefined
    const bet = bets.find(b => b.type === type && (number == null || b.number === number))
    if (!bet) return undefined
    const outcome = lastRoll.outcomes.find(o => o.betId === bet.id)
    return outcome?.result === 'win' ? outcome.delta : undefined
  }

  function removeBet(type: BetType, num?: number) {
    const bet = bets.find(b => b.type === type && (num == null || b.number === num))
    if (bet) store.removeBet(bet.id)
  }

  const placeNumbers = variant === 'craps' ? [4, 5, 6, 8, 9, 10] : [2, 3, 4, 5, 6, 8, 9, 10, 11, 12]
  const hardwayNumbers = [4, 6, 8, 10]


  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <BackButton onPress={() => router.back()} style={styles.back} />
        <Text style={styles.headerTitle} numberOfLines={1}>CRAPS · {tableRules.oddsMultiple}</Text>
        <View style={styles.assistGroup}>
          {/* Left of Assist, clear of its on/off dot. */}
          <InfoButton testID="assist-info-button" label="How to play and what Assist shows" onPress={() => setInfoOpen(true)} style={styles.info} />
          <TouchableOpacity onPress={store.toggleAssist}>
            <Text style={[styles.assist, assistEnabled && styles.assistOn]}>Assist {assistEnabled ? '●' : '○'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <DiceDisplay dice={dice} point={point} />
      <Text testID="craps-rotate-hint" style={styles.rotateHint}>Rotate for the table ⟳</Text>

      <ScrollView style={styles.scroll}>
        {isValidBetForVariant('pass', variant) && (
          <BetCategoryPanel
            title="Pass Line"
            totalWagered={betAmount('pass') + (passBet?.odds ?? 0)}
            defaultExpanded
            quality={getQuality('pass')}
            winDelta={categoryWin(['pass'])}
          >
            <BetRow
              label="Pass Line"
              amount={betAmount('pass')}
              increment={1}
              increments={[1, 5, 10]}
              disabled={!isValidBetForPhase('pass', phase)}
              quality={getQuality('pass')}
              onAdd={(amt) => addBet('pass', undefined, amt)}
              onRemove={() => removeBet('pass')}
            />
            {passBet && point && (
              <OddsRow
                odds={passBet.odds ?? 0}
                maxOdds={getMaxOdds(passBet.amount, point, tableRules.oddsMultiple)}
                increments={[1, 5, 10]}
                canAdd={store.canAfford}
                quality={assistEnabled && isCleanOdds(passBet.odds ?? 0, point) ? 'optimal' : null}
                onAdd={amt => store.addOdds(passBet.id, amt)}
                onRemove={amt => store.addOdds(passBet.id, -Math.min(amt, passBet.odds ?? 0))}
              />
            )}
          </BetCategoryPanel>
        )}

        {isValidBetForVariant('dont-pass', variant) && (
          <BetCategoryPanel title="Don't Pass" totalWagered={betAmount('dont-pass')} quality={getQuality('dont-pass')} winDelta={categoryWin(['dont-pass'])}>
            <BetRow
              label="Don't Pass"
              amount={betAmount('dont-pass')}
              increment={1}
              disabled={!isValidBetForPhase('dont-pass', phase)}
              quality={getQuality('dont-pass')}
              onAdd={() => addBet('dont-pass')}
              onRemove={() => removeBet('dont-pass')}
            />
            {dontPassBet && point && (
              <OddsRow
                odds={dontPassBet.odds ?? 0}
                maxOdds={getMaxLayOdds(dontPassBet.amount, point, tableRules.oddsMultiple)}
                increments={[1, 5, 10]}
                canAdd={store.canAfford}
                quality={assistEnabled && isCleanLayOdds(dontPassBet.odds ?? 0, point) ? 'optimal' : null}
                onAdd={amt => store.addOdds(dontPassBet.id, amt)}
                onRemove={amt => store.addOdds(dontPassBet.id, -Math.min(amt, dontPassBet.odds ?? 0))}
              />
            )}
          </BetCategoryPanel>
        )}

        {isValidBetForVariant('come', variant) && (
          <BetCategoryPanel title="Come" totalWagered={betAmount('come')} quality={getQuality('come')} winDelta={categoryWin(['come'])}>
            <BetRow
              label="Come"
              amount={betAmount('come')}
              increment={1}
              disabled={!isValidBetForPhase('come', phase)}
              quality={getQuality('come')}
              onAdd={() => addBet('come')}
              onRemove={() => removeBet('come')}
            />
          </BetCategoryPanel>
        )}

        <BetCategoryPanel
          title="Place Bets"
          totalWagered={placeNumbers.reduce((s, n) => s + betAmount('place', n), 0)}
          winDelta={categoryWin(...placeNumbers.map(n => ['place', n] as [BetType, number]))}
        >
          {placeNumbers.map(n => {
            const placeBet = bets.find(b => b.type === 'place' && b.number === n)
            return (
              <BetRow
                key={n}
                label={`Place ${n}`}
                amount={betAmount('place', n)}
                increment={1}
                increments={[1, 5, 10]}
                showWorking={phase === 'come-out' && !!placeBet}
                working={placeBet?.working}
                quality={assistEnabled ? getBetQuality('place', false, false, n) : null}
                cleanPayout={assistEnabled && isCleanPlace(betAmount('place', n), n)}
                winDelta={lastWinDelta('place', n)}
                onAdd={(amt) => tryPlaceBet('place', amt ?? 1, n)}
                onRemove={() => removeBet('place', n)}
                onToggleWorking={() => placeBet && store.toggleWorking(placeBet.id)}
              />
            )
          })}
        </BetCategoryPanel>

        <BetCategoryPanel title="Field" totalWagered={betAmount('field')} quality={getQuality('field')} winDelta={categoryWin(['field'], ['low-field'], ['high-field'])}>
          <BetRow
            label={`Field (2=2:1, 12=${tableRules.fieldPays3on12 ? '3' : '2'}:1)`}
            amount={betAmount('field')}
            increment={1}
            quality={getQuality('field')}
            onAdd={() => addBet('field')}
            onRemove={() => removeBet('field')}
          />
          {variant === 'easy' && (
            <>
              <BetRow label="Low Field (2,3,4 = 2:1)" amount={betAmount('low-field')} increment={1} quality={assistEnabled ? getBetQuality('low-field', false, false) : null} onAdd={() => addBet('low-field')} onRemove={() => removeBet('low-field')} />
              <BetRow label="High Field (10,11,12 = 3:1)" amount={betAmount('high-field')} increment={1} quality={assistEnabled ? getBetQuality('high-field', false, false) : null} onAdd={() => addBet('high-field')} onRemove={() => removeBet('high-field')} />
            </>
          )}
        </BetCategoryPanel>

        <BetCategoryPanel title="Hardways" totalWagered={hardwayNumbers.reduce((s, n) => s + betAmount('hardway', n), 0)} winDelta={categoryWin(...hardwayNumbers.map(n => ['hardway', n] as [BetType, number]))}>
          {hardwayNumbers.map(n => (
            <BetRow
              key={n}
              label={`Hard ${n} (${n === 6 || n === 8 ? '9' : '7'}:1)`}
              amount={betAmount('hardway', n)}
              increment={1}
              quality={assistEnabled ? getBetQuality('hardway', false, false) : null}
              onAdd={() => tryPlaceBet('hardway', 1, n)}
              onRemove={() => removeBet('hardway', n)}
            />
          ))}
        </BetCategoryPanel>

        <BetCategoryPanel
          title="Proposition Bets"
          totalWagered={(['any-7','any-craps','craps-2','craps-3','yo-11','craps-12','hi-lo','ce','horn','world'] as BetType[]).reduce((s, t) => s + betAmount(t), 0)}
          winDelta={categoryWin(...(['any-7','any-craps','craps-2','craps-3','yo-11','craps-12','hi-lo','ce','horn','world','hop-hard','hop-easy'] as BetType[]).map(t => [t] as [BetType]))}
        >
          {([
            ['any-7', 'Any 7 (4:1)'],
            ['any-craps', 'Any Craps (7:1)'],
            ['craps-2', 'Craps 2 (30:1)'],
            ['craps-3', 'Craps 3 (15:1)'],
            ['yo-11', 'Yo 11 (15:1)'],
            ['craps-12', 'Craps 12 (30:1)'],
            ['hi-lo', 'Hi-Lo (15:1)'],
            ['ce', 'C&E (3:1 / 7:1)'],
            ['horn', 'Horn ($4 unit)'],
            ['world', 'World ($5 unit)'],
          ] as [BetType, string][]).map(([type, label]) => (
            <BetRow
              key={type}
              label={label}
              amount={betAmount(type)}
              increment={suggestedBetIncrement(type)}
              quality={assistEnabled ? getBetQuality(type, false, false) : null}
              onAdd={() => addBet(type)}
              onRemove={() => removeBet(type)}
            />
          ))}
          <HopBetGrid
            increment={1}
            onPlace={(hopDice, isHard) => tryPlaceBet(isHard ? 'hop-hard' : 'hop-easy', 1, undefined, hopDice)}
          />
        </BetCategoryPanel>

        {isValidBetForVariant('buy', variant) && (
          <BetCategoryPanel title="Buy / Lay" totalWagered={placeNumbers.reduce((s, n) => s + betAmount('buy', n) + betAmount('lay', n), 0)} winDelta={categoryWin(...placeNumbers.flatMap(n => [['buy', n], ['lay', n]] as [BetType, number][]))}>
            {placeNumbers.map(n => (
              <React.Fragment key={n}>
                <BetRow label={`Buy ${n}`} amount={betAmount('buy', n)} increment={suggestedBetIncrement('buy', n)} quality={assistEnabled ? getBetQuality('buy', false, false) : null} onAdd={() => tryPlaceBet('buy', suggestedBetIncrement('buy', n), n)} onRemove={() => removeBet('buy', n)} />
                {isValidBetForVariant('lay', variant) && (
                  <BetRow label={`Lay ${n}`} amount={betAmount('lay', n)} increment={suggestedBetIncrement('lay', n)} quality={assistEnabled ? getBetQuality('lay', false, false) : null} onAdd={() => tryPlaceBet('lay', suggestedBetIncrement('lay', n), n)} onRemove={() => removeBet('lay', n)} />
                )}
              </React.Fragment>
            ))}
          </BetCategoryPanel>
        )}

        {isValidBetForVariant('big6', variant) && (
          <BetCategoryPanel title="Big 6 / Big 8" totalWagered={betAmount('big6') + betAmount('big8')} winDelta={categoryWin(['big6'], ['big8'])}>
            <BetRow label="Big 6 (1:1)" amount={betAmount('big6')} increment={1} quality={assistEnabled ? getBetQuality('big6', false, false) : null} onAdd={() => addBet('big6')} onRemove={() => removeBet('big6')} />
            <BetRow label="Big 8 (1:1)" amount={betAmount('big8')} increment={1} quality={assistEnabled ? getBetQuality('big8', false, false) : null} onAdd={() => addBet('big8')} onRemove={() => removeBet('big8')} />
          </BetCategoryPanel>
        )}

        <View style={{ height: 20 }} />
      </ScrollView>

      <View style={styles.footer}>
        {showFundsWarning && <Text style={styles.fundsWarning}>Insufficient funds</Text>}
        {/* The store's reason line (e.g. what Clear left up); only shown when there is one. */}
        {notice && !showFundsWarning && <Text testID="craps-list-notice" style={styles.notice}>{notice}</Text>}
        {/* Balance and this session's net side by side; the net is held while the dice roll. */}
        <View style={styles.moneyRow}>
          <FlashingBalance testID="craps-balance" value={shown} color={shown != null && shown < 0 ? '#ff5555' : '#aaa'}
            style={styles.balanceText}>
            Balance: {balance}
          </FlashingBalance>
          <SessionNet game="craps" hold={rolling !== null} style={styles.sessionText} />
        </View>
        <View style={styles.actions}>
          <TouchableOpacity testID="craps-clear" disabled={clearOff} style={[styles.clear, clearOff ? styles.clearOff : styles.clearOn]}
            onPress={() => useCrapsStore.getState().clearTable()}>
            <Text style={styles.clearText}>Clear</Text>
          </TouchableOpacity>
          <RollButton testID="craps-roll" onRoll={handleRoll} disabled={bets.length === 0 || rolling !== null}
            style={styles.roll} />
        </View>
      </View>

      {showBanner && (
        <RollResultBanner
          resolution={lastRoll}
          delta={lastDelta}
          onDismiss={() => setShowBanner(false)}
        />
      )}
      <AssistInfo visible={infoOpen} view="list" onClose={() => setInfoOpen(false)} />
      {rolling && <RollOverlay dice={rolling.dice} size={Math.round(Math.min(width * 0.26, 110))} onDone={rollShown} />}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#13131f' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, borderBottomWidth: 1, borderColor: '#2a2a3e' },
  back: { color: '#aaa', fontSize: 15 },
  headerTitle: { color: '#FFD700', fontWeight: '700', fontSize: 15, flexShrink: 1, marginHorizontal: 8 },
  assist: { color: '#aaa', fontSize: 13 },
  assistGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  info: { color: '#aaa', fontSize: 16 },
  assistOn: { color: '#FFD700' },
  rotateHint: { color: '#888', fontSize: 12, textAlign: 'center', paddingBottom: 6 },
  scroll: { flex: 1 },
  footer: { borderTopWidth: 1, borderColor: '#2a2a3e', paddingBottom: 4 },
  balanceText: { fontSize: 13, textAlign: 'center', paddingTop: 8, fontWeight: '700' },
  moneyRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', gap: 12, paddingHorizontal: 12 },
  sessionText: { fontSize: 13 },
  notice: { color: '#aaa', fontSize: 12, textAlign: 'center', paddingTop: 6, paddingHorizontal: 12 },
  // Clear beside ROLL: ROLL keeps its margins and most of the width.
  actions: { flexDirection: 'row', alignItems: 'stretch', paddingLeft: 16 },
  clear: { marginVertical: 16, paddingHorizontal: 18, borderRadius: 10, backgroundColor: '#2a2a3e',
    alignItems: 'center', justifyContent: 'center' },
  clearOn: { backgroundColor: CLEAR_COLOR },
  clearOff: { opacity: 0.4 },
  clearText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  roll: { flex: 1, marginLeft: 10 },
  fundsWarning: { color: '#e74c3c', fontSize: 12, fontWeight: '600', textAlign: 'center', paddingTop: 6 },
})
