/**
 * NudgeCard (Phase 10): the quiet card at the very end of Today, once, after the person's first
 * candle. It asks whether a daily nudge would help, and says plainly what it would be.
 *
 *   ask      "A quiet nudge?", the sentence, "Yes, please" (an outline: Today's gold button is
 *            "Begin") and "Not now" (quiet)
 *   done     "Done. You can change it in You."
 *   blocked  the phone refused: its line about the phone's settings, and "Open settings"
 *
 * Drawn from props, so the gallery shows every state. Words from src/strings.ts.
 */
import { StyleSheet, View } from 'react-native';

import { strings } from '@/strings';
import { space } from '@/theme';

import { Button } from './Button';
import { Card } from './Card';
import { Text } from './Text';

export type NudgeCardProps = {
  state: 'ask' | 'done' | 'blocked';
  /** The sentence of the ask state (the time, and the teacher's news when it can be offered). */
  sentence: string;
  onYes: () => void;
  onNotNow: () => void;
  onOpenSettings: () => void;
  /** True while the phone's question is open: the buttons wait. */
  busy?: boolean;
};

export function NudgeCard({ state, sentence, onYes, onNotNow, onOpenSettings, busy }: NudgeCardProps) {
  return (
    <Card padding="xl" style={styles.card}>
      <Text variant="h3" accessibilityRole="header">
        {strings.notify.cardTitle}
      </Text>
      {state === 'ask' ? (
        <>
          <Text variant="body" color="text.secondary">
            {sentence}
          </Text>
          <View style={styles.buttons}>
            <Button kind="ghost" small label={strings.notify.yes} onPress={onYes} disabled={busy} />
            <Button kind="quiet" label={strings.notify.notNow} onPress={onNotNow} disabled={busy} />
          </View>
        </>
      ) : state === 'done' ? (
        <Text variant="body" color="text.secondary" accessibilityLiveRegion="polite">
          {strings.notify.cardDone}
        </Text>
      ) : (
        <>
          <Text variant="body" color="text.secondary" accessibilityLiveRegion="polite">
            {strings.notify.blocked}
          </Text>
          <Button kind="quiet" label={strings.notify.openSettings} onPress={onOpenSettings} style={styles.settings} />
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xs, marginTop: space.xs },
  // The quiet button's words line up with the text above.
  settings: { alignSelf: 'flex-start', marginLeft: -space.md },
});
