/**
 * A sitting's closing screen (/sit-done/timer?minutes=5&at=…; docs/phases/phase-8.md, section 5).
 * It takes the player's place at the end, or after Stop once a full minute was sat. Always dark,
 * its overline and small icons (Moon) in the Meditate colour:
 *   "Welcome back.", then "5 minutes of sitting" for the timer or "8 minutes of Kindness" for a
 *   sitting, the week's candles with today's lit, at most one next step (nextStep('sit'): only
 *   "Write a line about it?", opening a free page with "After practice" chosen, or nothing), then
 *   "Done". No "How did that feel?": that question is for Maria's lessons.
 *
 * THE RECORD. The sitting is written in the record of the day when this screen opens, on the day it
 * opens (a sitting that ends after midnight counts on the day it ended): `ref` is "timer" or the
 * sitting's slug. `at` names the session: if an entry already has it (the screen opened again, a
 * reload of the web page), nothing more is written. Without `at` (an address typed by hand), the
 * opening itself names it.
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Moon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SIT_TIMER } from '../../shared/content-schema';

import { slugsForStaticPages } from '@/content/load';
import { dayOf } from '@/content/selectors';
import { useContent } from '@/content/store';
import { nextStep, sitEntry, streak, week } from '@/day/record';
import { useDays } from '@/day/store';
import { useAreas } from '@/lib/areas';
import { routes, useBack } from '@/lib/nav';
import { choiceOf, closingLine, refOf } from '@/meditate/words';
import { strings } from '@/strings';
import { space } from '@/theme';
import { useDarkTop } from '@/theme/statusBar';
import { ThemeScope, useTheme } from '@/theme/ThemeProvider';
import { Arrive, Button, Candlelight, LoadingPage, NotHere, Overline, Screen, size, Text, WeekCard } from '@/ui';

/** Web preview only: the closing screens to prepare when the website is built. */
export function generateStaticParams() {
  return [{ slug: SIT_TIMER }, ...slugsForStaticPages('meditations')];
}

export default function SitDoneScreen() {
  return (
    <ThemeScope scheme="dark">
      <SitDone />
    </ThemeScope>
  );
}

function SitDone() {
  const params = useLocalSearchParams<{ slug: string; minutes?: string; at?: string }>();
  const router = useRouter();
  const { color } = useTheme();
  const available = useAreas();
  const back = useBack(params.slug ? routes.sit(params.slug) : routes.meditate);
  const content = useContent((s) => s.content);
  const status = useContent((s) => s.status);
  const entries = useDays((s) => s.entries);
  useDarkTop(true);

  // One name per session: the player's `at`, else this opening.
  const [session] = useState(() => (typeof params.at === 'string' && params.at.length > 0 ? params.at : new Date().toISOString()));
  const choice = choiceOf(params.slug, content.meditations ?? []);
  const ref = choice ? refOf(choice) : undefined;
  const asked = Math.floor(Number(params.minutes));
  const minutes = Number.isFinite(asked) && asked >= 1 ? asked : 1;

  // Written once, as soon as the screen opens (or as soon as the sitting is known, on a first launch).
  useEffect(() => {
    if (!ref) return;
    const days = useDays.getState();
    if (days.entries.some((e) => e.kind === 'sit' && e.at === session)) return;
    days.add(sitEntry(ref, minutes, new Date(), session), `sit:${session}`);
  }, [ref, minutes, session]);

  if (!choice || !ref) {
    if (status === 'loading') return <LoadingPage />;
    return <NotHere sentence={strings.meditate.gone} actionLabel={strings.meditate.toMeditate} onAction={() => router.replace(routes.meditate)} />;
  }

  const today = dayOf(new Date());
  // Counting this sitting: today's candle is lit, even before the record has drawn again.
  const counted = entries.some((e) => e.kind === 'sit' && e.at === session) ? entries : [...entries, sitEntry(ref, minutes, new Date(), session)];
  const days = week(counted, today);
  const next = nextStep('sit', entries, today, available);

  return (
    <Screen
      backdrop={<Candlelight place="top" />}
      contentStyle={styles.page}
      footer={
        <>
          {next === 'write' ? (
            <Button kind="quiet" label={strings.done.next.write} onPress={() => router.replace(routes.freePage({ prompt: 'after-practice' }))} />
          ) : null}
          <Button label={strings.meditate.close} onPress={back} />
        </>
      }
    >
      <Arrive index={0} style={styles.header}>
        <View style={styles.overline}>
          <Moon size={size.icon.sm} strokeWidth={size.stroke.regular} color={color.area.sit} />
          <Overline tone="area" area="sit">
            {strings.meditate.overline}
          </Overline>
        </View>
        <Text variant="display" center accessibilityRole="header">
          {strings.meditate.closing}
        </Text>
        <Text variant="quote" color="text.secondary" center>
          {closingLine(choice, minutes)}
        </Text>
      </Arrive>

      <Arrive index={1} style={styles.week}>
        <WeekCard days={days} streak={streak(counted, today)} ever />
      </Arrive>
    </Screen>
  );
}

const styles = StyleSheet.create({
  // The words start a little lower than on other pages, under the light (like the lesson's).
  page: { paddingTop: space.xxxl },
  header: { alignItems: 'center', gap: space.sm },
  overline: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  week: { marginTop: space.xxxl },
});
