import { useEffect, useRef } from 'react'
import { View, ScrollView, StyleSheet, type ScrollViewInstance } from 'react-native'
import { Card as CardType } from '../../../../lib/types'
import { Hand } from '../Hand'
import { TableSize } from '../../../../lib/tableSize'

type Props = {
  size: TableSize
  /** Large screens: split hands sit side by side and wrap into rows. Phones: one hand per row. */
  wrap: boolean
  hands: CardType[][]
  activeHandIndex: number
  getHandStatus: (i: number) => 'bust' | 'stood' | undefined
  /** Each hand's stake, shown as a chip badge by its label. */
  stakes: number[]
  /** While betting: the bet on the table and whether it was carried from the last hand; null otherwise. */
  betting: { bet: number; carried: boolean } | null
}

function bettingNote(bet: number, carried: boolean): string | undefined {
  if (bet === 0) return 'Tap a chip to bet'
  return carried ? '· last bet' : undefined
}

/** The player's hands; scrolls to the active hand when it changes. */
export function HandsArea({ size, wrap, hands, activeHandIndex, getHandStatus, stakes, betting }: Props) {
  const scrollRef = useRef<ScrollViewInstance>(null)
  const handOffsets = useRef<number[]>([])
  // A rotation remounts this area with no offsets measured yet, so the effect below scrolls to 0.
  // Scroll to the active hand once, as soon as its own layout arrives.
  const scrollOnFirstLayout = useRef(true)

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: handOffsets.current[activeHandIndex] ?? 0, animated: true })
  }, [activeHandIndex])

  const items = hands.map((hand, i) => (
    <View
      key={i}
      onLayout={e => {
        handOffsets.current[i] = e.nativeEvent.layout.y
        if (scrollOnFirstLayout.current && i === activeHandIndex) {
          scrollOnFirstLayout.current = false
          scrollRef.current?.scrollTo({ y: e.nativeEvent.layout.y, animated: false })
        }
      }}
    >
      {betting ? (
        <Hand
          hand={[]}
          label="You"
          hideScore
          placeholderCards={2}
          stake={betting.bet}
          stakeNote={bettingNote(betting.bet, betting.carried)}
          size={size}
        />
      ) : (
        <Hand
          hand={hand}
          label={hands.length > 1 ? `Hand ${i + 1}` : 'You'}
          active={hands.length > 1 && i === activeHandIndex}
          status={getHandStatus(i)}
          showSoftTotal
          size={size}
          stake={stakes[i]}
          // The first moment of the deal has no cards yet: keep the betting outlines, no "Score: 0".
          placeholderCards={2}
          hideScore={hand.length === 0}
        />
      )}
    </View>
  ))

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.playerScroll}
      contentContainerStyle={wrap ? styles.playerContentWrap : styles.playerContent}
    >
      {wrap ? <View testID="bj-hands" style={styles.wrapRow}>{items}</View> : items}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  playerScroll: { flex: 1 },
  playerContent: { paddingVertical: 8 },
  playerContentWrap: { paddingVertical: 12, paddingHorizontal: 12 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 12 },
})
