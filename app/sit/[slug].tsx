/**
 * The quiet timer's page (/sit/timer) and a guided sitting's (/sit/kindness;
 * docs/phases/phase-8.md, section 3). In the phone's theme: a cover in the `iris` aura with the
 * title, then
 *
 *   the timer:  the overline "Meditate" and "In silence, any time"; How to sit (three paragraphs);
 *               the length, five chips (5 at first, then the last one chosen); the gold "Begin";
 *               Halfway bell (off at first) and Vibration (on at first); "Why this works";
 *   a sitting:  the overline "Meditate" and what it is good for, the facts ("8 min · Sitting");
 *               its "how"; the gold "Begin · 8 min" (a sitting has its own length: no chips);
 *               Vibration (the same setting); "Why this works", the level in plain words;
 *
 * and, quietly at the bottom of both, "Keep the app open while you sit…" and the safety line.
 * Not under /meditate/: the tab is meditate.html in the web export (src/lib/nav.ts).
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft, Play } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SIT_TIMER } from '../../shared/content-schema';

import { levelWords } from '@/breathe/words';
import { slugsForStaticPages } from '@/content/load';
import { useContent } from '@/content/store';
import { tick } from '@/lib/haptics';
import { routes, useBack } from '@/lib/nav';
import { TIMER_LENGTHS } from '@/meditate/session';
import { useSit } from '@/meditate/settings';
import { choiceOf, howOf, refOf, summaryOf, titleOf, whyOf } from '@/meditate/words';
import { strings } from '@/strings';
import { layout, space } from '@/theme';
import {
  Arrive,
  Button,
  Chip,
  Cover,
  DraftChip,
  IconButton,
  ListCard,
  LoadingPage,
  NotHere,
  Overline,
  RichText,
  Screen,
  SettingsRow,
  size,
  Text,
} from '@/ui';

/** Web preview only: the pages to prepare when the website is built (the timer, and each sitting). */
export function generateStaticParams() {
  return [{ slug: SIT_TIMER }, ...slugsForStaticPages('meditations')];
}

export default function SitScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const back = useBack(routes.meditate);
  const content = useContent((s) => s.content);
  const status = useContent((s) => s.status);
  const chosen = useSit((s) => s.minutes);
  const halfway = useSit((s) => s.halfway);
  const vibration = useSit((s) => s.vibration);
  const settings = useSit((s) => s.set);
  const choice = choiceOf(slug, content.meditations ?? []);

  if (!choice) {
    if (status === 'loading') return <LoadingPage />;
    return <NotHere sentence={strings.meditate.gone} actionLabel={strings.meditate.toMeditate} onAction={() => router.replace(routes.meditate)} />;
  }

  const ref = refOf(choice);
  const sitting = choice.kind === 'sitting' ? choice.sitting : undefined;
  const level = levelWords(whyOf(choice).level);
  const begin = () => router.push(sitting ? routes.sitPlay(ref) : routes.sitPlay(ref, chosen));
  const m = strings.meditate;

  return (
    <Screen bleed darkTop={size.cover.series}>
      <Cover aura="iris" height={size.cover.series} radius="none" scrim>
        <View style={[styles.coverTop, { top: insets.top + space.md }]}>
          <IconButton icon={ChevronLeft} kind="glass" accessibilityLabel={strings.common.back} onPress={back} />
        </View>
        <View style={styles.coverWords}>
          {sitting ? <DraftChip item={sitting} onCover style={styles.draft} /> : null}
          <Text variant="h1" color="onCover.primary" accessibilityRole="header">
            {titleOf(choice)}
          </Text>
          <Text variant="body" color="onCover.secondary">
            {summaryOf(choice)}
          </Text>
        </View>
      </Cover>

      <View style={styles.sections}>
        <Arrive index={0} style={styles.intro}>
          <Overline tone="area" area="sit">
            {m.overline}
          </Overline>
          <Text variant="bodyLarge" color="text.secondary">
            {sitting ? sitting.goodFor : m.timer.goodFor}
          </Text>
          {sitting ? (
            <Text variant="meta" color="text.muted" tabular>
              {m.facts(sitting.minutes, sitting.posture)}
            </Text>
          ) : null}
        </Arrive>

        <Arrive index={1} style={styles.block}>
          {sitting ? null : (
            <Text variant="meta" color="text.muted" accessibilityRole="header">
              {m.howToSit}
            </Text>
          )}
          <RichText blocks={howOf(choice)} ink="text.secondary" />
        </Arrive>

        {/* The length (the timer only), the one gold button, and the settings. */}
        <Arrive index={2} style={styles.block}>
          {sitting ? null : (
            <>
              <Text variant="meta" color="text.muted" accessibilityRole="header">
                {m.length}
              </Text>
              <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={m.length}>
                {TIMER_LENGTHS.map((length) => (
                  <Chip
                    key={length}
                    look="soft"
                    label={m.lengthChip(length)}
                    selected={chosen === length}
                    onPress={() => {
                      tick(); // a light tick in the hand
                      settings({ minutes: length });
                    }}
                  />
                ))}
              </View>
            </>
          )}
          <Button label={sitting ? m.beginFor(sitting.minutes) : m.begin} icon={Play} iconFilled onPress={begin} style={styles.begin} />
        </Arrive>

        <Arrive index={3} style={styles.block}>
          <ListCard>
            {sitting ? null : (
              <SettingsRow label={m.halfway} line={m.halfwayLine} value={halfway} onValueChange={(on) => settings({ halfway: on })} />
            )}
            <SettingsRow
              label={m.vibration}
              line={sitting ? m.vibrationSitting : m.vibrationTimer}
              value={vibration}
              onValueChange={(on) => settings({ vibration: on })}
            />
          </ListCard>
          <ListCard>
            <SettingsRow label={m.why} detail={level?.title} onPress={() => router.push(routes.sitWhy(ref))} />
          </ListCard>
        </Arrive>

        <Arrive index={4} style={styles.quiet}>
          <Text variant="meta" color="text.muted">
            {m.keepOpen}
          </Text>
          <Text variant="meta" color="text.muted">
            {m.safety}
          </Text>
        </Arrive>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  coverTop: { position: 'absolute', left: layout.gutter, right: layout.gutter, flexDirection: 'row' },
  coverWords: { position: 'absolute', left: layout.gutter, right: layout.gutter, bottom: space.xl, gap: space.xs },
  draft: { alignSelf: 'flex-start' },
  sections: { paddingHorizontal: layout.gutter, paddingTop: space.xl, gap: space.xxl },
  intro: { gap: space.xs },
  block: { gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, paddingVertical: space.xxs },
  begin: { marginTop: space.sm },
  quiet: { gap: space.sm },
});
