/**
 * The end of each teacher's form (Phase 12): why it cannot go yet, or why the last send did not
 * go; the one gold button; and, for a post that exists, "Take this away", which asks once.
 * When the sign-in has ended, "Sign in again" opens the sign-in page, which comes back here after.
 */
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { tick } from '@/lib/haptics';
import { routes } from '@/lib/nav';
import { strings } from '@/strings';
import { space } from '@/theme';
import { Button, Text } from '@/ui';

import type { Failure } from './useSend';
import { failureLine } from './words';

const words = strings.posting;

export type SendBlockProps = {
  label: string;
  onSend: () => void;
  busy: boolean;
  /** The form was sent with fields that need a look. */
  fixFirst: boolean;
  failure?: Failure;
  /** For a post that exists: the words of "Take this away", and what it does once confirmed. */
  takeAway?: { label: string; onConfirm: () => void };
};

export function SendBlock({ label, onSend, busy, fixFirst, failure, takeAway }: SendBlockProps) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const line = failure ? failureLine(failure) : fixFirst ? words.fixFirst : undefined;
  return (
    <View style={styles.block}>
      {/* Read out when it appears. */}
      <View accessibilityLiveRegion="polite" aria-live="polite">
        {line ? (
          <Text variant="body" color="support.ember">
            {line}
          </Text>
        ) : null}
      </View>
      {failure === 'teachersOnly' ? (
        <Button kind="ghost" label={words.signInAgain} onPress={() => router.push(routes.teacherSignInAgain)} />
      ) : null}
      <Button label={busy ? words.sending : label} onPress={onSend} disabled={busy} />
      {takeAway ? (
        asking ? (
          <View style={styles.ask} accessibilityLiveRegion="polite" aria-live="polite">
            <Text variant="body">{words.deleteAsk}</Text>
            <View style={styles.buttons}>
              <Button
                kind="danger"
                label={words.deleteYes}
                disabled={busy}
                onPress={() => {
                  tick();
                  setAsking(false);
                  takeAway.onConfirm();
                }}
              />
              <Button kind="quiet" label={words.notNow} onPress={() => setAsking(false)} />
            </View>
          </View>
        ) : (
          <Button kind="quiet" label={takeAway.label} disabled={busy} onPress={() => setAsking(true)} style={styles.takeAway} />
        )
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: space.md },
  ask: { gap: space.sm },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  takeAway: { alignSelf: 'center' },
});
