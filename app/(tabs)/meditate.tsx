/**
 * Meditate: the quiet timer and the guided sittings (docs/phases/phase-8.md, section 2). In the
 * phone's theme, from the top (docs/V2.md, limit 1):
 *
 *   the title, "Meditate";
 *   the one suggestion: a cover in the `iris` aura, "For this evening", then the sitting of the time
 *     of day, or the quiet timer (sitNow in src/meditate/words.ts), and the gold "Begin · 8 min" (or
 *     "Begin · 5 min" for the timer) to the player at once. Once anything was sat today: the sage
 *     tick and "Done today", and the card opens the page of what it shows;
 *   the shelf: the timer first ("3 to 20 min"), then every sitting by order ("8 min · Sitting").
 *
 * Nothing else: no filter, no search, no "See all" (eight sittings at most). Meditate is never
 * empty: the timer needs no content, so the tab always exists.
 */
import { useRouter } from 'expo-router';
import { Play } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { SIT_TIMER, type Meditation } from '../../shared/content-schema';

import { dayOf } from '@/content/selectors';
import { useContent } from '@/content/store';
import { useDays } from '@/day/store';
import { partOfDay } from '@/lib/greeting';
import { routes } from '@/lib/nav';
import { SIT_FOR_FIVE } from '@/meditate/session';
import { refOf, satOn, sitNow, sittingsByOrder, summaryOf, titleOf, type SitChoice } from '@/meditate/words';
import { strings } from '@/strings';
import { layout, space } from '@/theme';
import { ThemeScope } from '@/theme/ThemeProvider';
import { Arrive, Button, Cover, DoneTick, DraftChip, ListCard, Overline, PressableScale, Screen, ShelfRow, size, Text } from '@/ui';

export default function MeditateScreen() {
  const router = useRouter();
  const content = useContent((s) => s.content);
  const entries = useDays((s) => s.entries);

  const now = new Date();
  const sittings = sittingsByOrder(content.meditations ?? []);
  const suggested = sitNow(sittings, now);
  const done = satOn(entries, dayOf(now));
  const m = strings.meditate;

  return (
    <Screen tabBar contentStyle={styles.sections}>
      <Arrive index={0}>
        <Text variant="display" accessibilityRole="header">
          {m.title}
        </Text>
      </Arrive>

      <Arrive index={1}>
        <Suggestion choice={suggested} overline={m.forPart[partOfDay(now)]} done={done} />
      </Arrive>

      <Arrive index={2}>
        <ListCard>
          <ShelfRow aura="iris" title={m.timer.title} line={m.timer.shelfLine} onPress={() => router.push(routes.sit(SIT_TIMER))} />
          {sittings.map((sitting: Meditation) => (
            <ShelfRow
              key={sitting.slug}
              aura="iris"
              title={sitting.title}
              line={m.facts(sitting.minutes, sitting.posture)}
              item={sitting}
              onPress={() => router.push(routes.sit(sitting.slug))}
            />
          ))}
        </ListCard>
      </Arrive>
    </Screen>
  );
}

/** The one suggestion, on the `iris` aura (a cover: always dark, words in onCover). */
function Suggestion({ choice, overline, done }: { choice: SitChoice; overline: string; done: boolean }) {
  const router = useRouter();
  const m = strings.meditate;
  const ref = refOf(choice);
  const minutes = choice.kind === 'timer' ? SIT_FOR_FIVE : choice.sitting.minutes;
  const begin = () => router.push(choice.kind === 'timer' ? routes.sitPlay(ref, minutes) : routes.sitPlay(ref));
  const open = done ? () => router.push(routes.sit(ref)) : begin;
  const label = [overline, titleOf(choice), summaryOf(choice), done ? m.doneToday : m.beginFor(minutes)].join(', ');

  return (
    <PressableScale onPress={open} accessibilityLabel={label}>
      <Cover aura="iris" height={size.todayPage} radius="xl" scrim>
        {choice.kind === 'sitting' ? <DraftChip item={choice.sitting} onCover style={styles.draft} /> : null}
        <View style={styles.cardWords}>
          <Overline tone="cover">{overline}</Overline>
          <Text variant="h2" color="onCover.primary">
            {titleOf(choice)}
          </Text>
          <Text variant="body" color="onCover.secondary">
            {summaryOf(choice)}
          </Text>
          {done ? (
            <View style={styles.done}>
              {/* Over a cover, the sage of the dark palette (covers are night pictures). */}
              <ThemeScope scheme="dark">
                <DoneTick />
              </ThemeScope>
              <Text variant="label" color="onCover.primary">
                {m.doneToday}
              </Text>
            </View>
          ) : (
            <Button label={m.beginFor(minutes)} icon={Play} iconFilled shape="pill" onPress={begin} style={styles.go} />
          )}
        </View>
      </Cover>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  sections: { gap: layout.sectionGap },
  cardWords: { position: 'absolute', left: space.xl, right: space.xl, bottom: space.xl, gap: space.xs },
  draft: { position: 'absolute', top: space.lg, left: space.xl },
  go: { alignSelf: 'flex-start', marginTop: space.xs },
  done: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginTop: space.xs, minHeight: size.button.pill },
});
