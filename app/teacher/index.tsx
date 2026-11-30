/**
 * "How lessons felt" (Phase 9, docs/DESIGN.md "Maria's totals"): the totals of "How did that
 * feel?" for each lesson, never who answered. Only for a phone or browser signed in as a teacher;
 * it follows the theme, and You has no area colour, so the overline and the active chip are gold.
 *
 *   - Chips All (first), 30 days, 7 days. Each asks the database once when chosen, and again on
 *     pull to refresh. One card per lesson with answers, in the database's order (most first).
 *   - Answers for lessons the content no longer has are one quiet line at the end, never a slug.
 *   - Offline, or the database out of reach: the last totals seen for that chip, kept on the
 *     phone, with "Last updated …".
 *   - The database answers "teachers only" (the owner took this account off the list): this phone
 *     signs out and goes back to You. Opened without a teacher sign-in: the sign-in page.
 */
import { Redirect, useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { chosenFeelings, lastUpdated, rangeDays, ranges, refreshTotals, totalsView, useOnline, useTeacher, type Range } from '@/backend';
import { findLesson } from '@/content/selectors';
import { useContent } from '@/content/store';
import { tick } from '@/lib/haptics';
import { routes, useBack } from '@/lib/nav';
import { strings } from '@/strings';
import { space } from '@/theme';
import { Arrive, Chip, IconButton, Overline, Screen, Skeleton, Text, TotalsCard } from '@/ui';

const chipLabel = (range: Range) => (range === 'all' ? strings.teacher.rangeAll : strings.teacher.rangeDays(rangeDays[range]));

/** How the last request for a chip ended: fresh from the database, or not reached. */
type Reached = 'fresh' | 'stale';

export default function HowLessonsFeltScreen() {
  const router = useRouter();
  const back = useBack(routes.me);
  const content = useContent((s) => s.content);
  const { enabled } = useOnline();
  const signedIn = useTeacher((s) => s.signedIn);
  const seen = useTeacher((s) => s.seen);
  // Signed in when the page opened: a later sign-out ("teachers only") leads back to You.
  const [wasSignedIn] = useState(() => useTeacher.getState().signedIn);
  const [range, setRange] = useState<Range>('all');
  const [reached, setReached] = useState<Partial<Record<Range, Reached>>>({});
  const [refreshing, setRefreshing] = useState(false);

  // What a request came to: back to You when this account is no longer a teacher's.
  const heard = useCallback(
    (which: Range, result: Reached | 'signedOut') => {
      if (result === 'signedOut') router.replace(routes.me);
      else setReached((r) => ({ ...r, [which]: result }));
    },
    [router],
  );

  // Each chip asks the database when it is shown; pull to refresh asks again.
  useEffect(() => {
    if (enabled && signedIn) void refreshTotals(range).then((result) => heard(range, result));
  }, [enabled, signedIn, range, heard]);

  if (!enabled) return <Redirect href={routes.me} />;
  if (!signedIn) return <Redirect href={wasSignedIn ? routes.me : routes.teacherSignIn} />;

  const refresh = async () => {
    setRefreshing(true);
    heard(range, await refreshTotals(range));
    setRefreshing(false);
  };
  const choose = (next: Range) => {
    if (next === range) return;
    tick();
    setRange(next);
  };

  const shown = seen[range];
  const state = reached[range];
  const view = shown ? totalsView(shown.rows, (slug) => findLesson(content, slug)?.title) : undefined;
  const empty = view !== undefined && view.lessons.length === 0 && view.unknownAnswers === 0;

  return (
    <Screen refreshing={refreshing} onRefresh={() => void refresh()} contentStyle={styles.sections}>
      <Arrive index={0} style={styles.header}>
        <IconButton icon={ChevronLeft} accessibilityLabel={strings.common.back} onPress={back} />
        <View style={styles.titles}>
          <Overline>{strings.teacher.overline}</Overline>
          <Text variant="h1" accessibilityRole="header">
            {strings.teacher.title}
          </Text>
          <Text variant="meta" color="text.muted">
            {strings.teacher.totalsOnly}
          </Text>
        </View>
      </Arrive>

      <Arrive index={1}>
        <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={strings.teacher.title}>
          {ranges.map((r) => (
            <Chip key={r} label={chipLabel(r)} selected={range === r} onPress={() => choose(r)} />
          ))}
        </View>
      </Arrive>

      <Arrive index={2} style={styles.list}>
        {state === 'stale' && shown ? (
          <Text variant="meta" color="text.muted">
            {lastUpdated(new Date(shown.at), new Date())}
          </Text>
        ) : null}
        {view === undefined ? (
          // Nothing seen yet for this chip: waiting for the database, or out of reach.
          state === 'stale' ? (
            <Text variant="bodyLarge" color="text.secondary">
              {strings.teacher.offline}
            </Text>
          ) : (
            <Skeleton height={space.huge * 2} />
          )
        ) : empty ? (
          <Text variant="bodyLarge" color="text.secondary">
            {range === 'all' ? strings.teacher.empty : strings.teacher.emptyRange(rangeDays[range])}
          </Text>
        ) : (
          <>
            {view.lessons.map(({ title, totals }) => {
              const felt = chosenFeelings(totals).map((f) => strings.teacher.feeling(strings.done.feelings[f.feeling], f.count));
              return (
                <TotalsCard
                  key={totals.slug}
                  title={title}
                  gentle={totals.gentle}
                  right={totals.right}
                  much={totals.much}
                  feelings={felt.length > 0 ? strings.teacher.joined(felt) : undefined}
                />
              );
            })}
            {view.unknownAnswers > 0 ? (
              <Text variant="meta" color="text.muted" style={styles.unknown}>
                {strings.teacher.unknown(view.unknownAnswers)}
              </Text>
            ) : null}
          </>
        )}
      </Arrive>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sections: { gap: space.xl },
  header: { gap: space.xl },
  titles: { gap: space.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, paddingVertical: space.xxs },
  // 12 between cards (docs/DESIGN.md).
  list: { gap: space.sm },
  unknown: { marginTop: space.xs },
});
