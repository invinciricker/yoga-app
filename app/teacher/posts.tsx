/**
 * Your posts (Phase 12, docs/phases/phase-12.md): where Maria posts from her phone, live for
 * everyone a few minutes later, with no one to approve. Only for a phone or browser signed in as a
 * teacher; it follows the theme, and You has no area colour, so the overline and the one gold
 * button ("New lesson") are gold.
 *
 *   - "New lesson", "New tip or note", then "Your page" (her photo, her classes, how to reach her)
 *     and "How lessons felt".
 *   - What was sent and is on its way, until the downloaded content shows it (or for a while, for a
 *     change of words). While something is on its way, the page asks for the content every minute.
 *   - "Waiting for your yes": the breathing exercises and sittings written for her, still drafts
 *     (only the preview app downloads drafts). "Try it" opens it; "Publish" asks once, then sends.
 *   - Her lessons, then her tips and notes, newest first. A tap opens the form, filled. The
 *     examples written to fill the app are marked, so she knows what to make her own.
 *   - Pull down to ask for the content again.
 */
import { useRouter } from 'expo-router';
import { ChevronLeft, Plus } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useContent } from '@/content/store';
import { tick } from '@/lib/haptics';
import { routes, useBack } from '@/lib/nav';
import { failureLine, refreshPosts, send, TeacherOnly, usePosting, type Failure, type Pending, type PendingWhat } from '@/posting';
import { strings } from '@/strings';
import { space } from '@/theme';
import { Arrive, Button, Card, IconButton, ListCard, Overline, Screen, SectionHeader, SettingsRow, size, Text } from '@/ui';

/** While something is on its way, the content is asked for this often. */
const ASK_EVERY_MS = 60 * 1000;

const words = strings.posting;

export default function YourPostsScreen() {
  return (
    <TeacherOnly leaveOnSignOut>
      <YourPosts />
    </TeacherOnly>
  );
}

/** A draft written for her: a breathing exercise or a sitting. */
type Draft = { what: Extract<PendingWhat, 'breath' | 'meditation'>; slug: string; title: string };

function YourPosts() {
  const router = useRouter();
  const back = useBack(routes.me);
  const content = useContent((s) => s.content);
  const pending = usePosting((s) => s.pending);
  const done = usePosting((s) => s.done);
  const [refreshing, setRefreshing] = useState(false);
  // The draft whose "Publish" was tapped, waiting for the yes; then the one being sent.
  const [asking, setAsking] = useState<string>();
  const [sending, setSending] = useState<string>();
  const [failure, setFailure] = useState<Failure>();

  // Once: what was on its way, then the newest content (which may show it has arrived).
  useEffect(() => {
    void usePosting.getState().start().then(refreshPosts);
    // "Posted." is said once: leaving the page forgets it.
    return () => usePosting.getState().say(undefined);
  }, []);

  // While something is on its way, ask again every minute, for as long as the page is open.
  const waiting = pending.length > 0;
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => void refreshPosts(), ASK_EVERY_MS);
    return () => clearInterval(timer);
  }, [waiting]);

  const refresh = async () => {
    setRefreshing(true);
    await refreshPosts();
    setRefreshing(false);
  };

  const onItsWay = (what: PendingWhat, slug: string) => pending.some((p) => p.what === what && p.slug === slug);
  const label = (what: PendingWhat, item: { slug: string; draft?: boolean; sample?: boolean }) =>
    onItsWay(what, item.slug) ? words.onItsWay : item.draft ? words.draft : item.sample ? words.sample : undefined;

  const drafts: Draft[] = [
    ...(content.breath ?? []).filter((b) => b.draft).map((b) => ({ what: 'breath' as const, slug: b.slug, title: b.title })),
    ...(content.meditations ?? []).filter((m) => m.draft).map((m) => ({ what: 'meditation' as const, slug: m.slug, title: m.title })),
  ].filter((d) => !onItsWay(d.what, d.slug));
  const samples =
    content.studio.sample === true || content.lessons.some((l) => l.sample === true) || content.journal.some((e) => e.sample === true);

  const publish = async (draft: Draft) => {
    tick();
    setAsking(undefined);
    setSending(`${draft.what}:${draft.slug}`);
    setFailure(undefined);
    const outcome = await send({ action: 'approve', what: draft.what, slug: draft.slug }, { what: draft.what, how: 'approve', title: draft.title });
    setSending(undefined);
    if (outcome !== 'offline' && outcome.ok) usePosting.getState().say('approve');
    else setFailure(outcome === 'offline' ? 'offline' : outcome.problem);
  };

  // The one line at the top: what the last send did, or why a "Publish" did not go.
  const notice = failure ? failureLine(failure) : done ? (done === 'page' ? words.done.page : words.done[done]) : undefined;

  return (
    <Screen refreshing={refreshing} onRefresh={() => void refresh()} contentStyle={styles.sections}>
      <Arrive index={0} style={styles.header}>
        <IconButton icon={ChevronLeft} accessibilityLabel={strings.common.back} onPress={back} />
        <View style={styles.titles}>
          <Overline>{words.overline}</Overline>
          <Text variant="h1" accessibilityRole="header">
            {words.title}
          </Text>
          <Text variant="body" color="text.secondary">
            {words.intro}
          </Text>
        </View>
        {/* Read out when it appears. */}
        <View accessibilityLiveRegion="polite" aria-live="polite">
          {notice ? (
            <Card>
              <Text variant="body" color={failure ? 'support.ember' : 'text.primary'}>
                {notice}
              </Text>
            </Card>
          ) : null}
        </View>
      </Arrive>

      <Arrive index={1} style={styles.block}>
        <Button label={words.newLesson} icon={Plus} onPress={() => router.push(routes.teacherLesson())} />
        <Button kind="ghost" label={words.newEntry} icon={Plus} onPress={() => router.push(routes.teacherEntry())} />
        <ListCard>
          <SettingsRow
            label={words.yourPage}
            line={words.yourPageLine}
            detail={onItsWayPage(pending) ? words.onItsWay : content.studio.sample ? words.sample : undefined}
            onPress={() => router.push(routes.teacherPage)}
          />
          <SettingsRow label={strings.me.howLessonsFelt} onPress={() => router.push(routes.teacher)} />
        </ListCard>
      </Arrive>

      {pending.length > 0 ? (
        <Arrive index={2} style={styles.block}>
          <SectionHeader title={words.onItsWay} />
          <ListCard>
            {pending.map((p) => (
              <PendingRow key={`${p.what}:${p.slug ?? ''}:${p.at}`} pending={p} />
            ))}
          </ListCard>
          <Text variant="meta" color="text.muted">
            {words.onItsWayHint}
          </Text>
        </Arrive>
      ) : null}

      {drafts.length > 0 ? (
        <Arrive index={3} style={styles.block}>
          <SectionHeader title={words.drafts} />
          <Text variant="body" color="text.secondary">
            {words.draftsLine}
          </Text>
          {drafts.map((draft) => {
            const key = `${draft.what}:${draft.slug}`;
            return (
              <Card key={key} style={styles.draft}>
                <View style={styles.titles}>
                  <Text variant="title">{draft.title}</Text>
                  <Text variant="meta" color="text.muted">
                    {draft.what === 'breath' ? words.breathKind : words.sitKind}
                  </Text>
                </View>
                {asking === key ? (
                  <View style={styles.ask} accessibilityLiveRegion="polite" aria-live="polite">
                    <Text variant="body">{words.publishAsk(draft.title)}</Text>
                    <View style={styles.buttons}>
                      <Button kind="ghost" small label={words.publishYes} onPress={() => void publish(draft)} />
                      <Button kind="quiet" small label={words.notNow} onPress={() => setAsking(undefined)} />
                    </View>
                  </View>
                ) : (
                  <View style={styles.buttons}>
                    <Button
                      kind="ghost"
                      small
                      label={words.tryIt}
                      onPress={() => router.push(draft.what === 'breath' ? routes.breath(draft.slug) : routes.sit(draft.slug))}
                    />
                    <Button
                      kind="ghost"
                      small
                      label={sending === key ? words.sending : words.publish}
                      disabled={sending !== undefined}
                      onPress={() => {
                        tick();
                        setAsking(key);
                      }}
                    />
                  </View>
                )}
              </Card>
            );
          })}
        </Arrive>
      ) : null}

      <Arrive index={4} style={styles.block}>
        <SectionHeader title={words.lessons} note={content.lessons.length > 0 ? String(content.lessons.length) : undefined} />
        {samples ? (
          <Text variant="meta" color="text.muted">
            {words.samplesLine}
          </Text>
        ) : null}
        {content.lessons.length === 0 ? (
          <Text variant="body" color="text.secondary">
            {words.noLessons}
          </Text>
        ) : (
          <ListCard>
            {content.lessons.map((lesson) => (
              <SettingsRow
                key={lesson.slug}
                label={lesson.title}
                line={words.lessonLine(strings.levels[lesson.level], strings.common.minutes(lesson.minutes))}
                detail={label('lesson', lesson)}
                onPress={() => router.push(routes.teacherLesson(lesson.slug))}
              />
            ))}
          </ListCard>
        )}
      </Arrive>

      <Arrive index={5} style={styles.block}>
        <SectionHeader title={words.entries} note={content.journal.length > 0 ? String(content.journal.length) : undefined} />
        {content.journal.length === 0 ? (
          <Text variant="body" color="text.secondary">
            {words.noEntries}
          </Text>
        ) : (
          <ListCard>
            {content.journal.map((entry) => (
              <SettingsRow
                key={entry.slug}
                label={entry.title}
                line={entry.kind === 'tip' ? words.tip : words.noteKind}
                detail={label('entry', entry)}
                onPress={() => router.push(routes.teacherEntry({ slug: entry.slug }))}
              />
            ))}
          </ListCard>
        )}
      </Arrive>
    </Screen>
  );
}

const onItsWayPage = (pending: readonly Pending[]) => pending.some((p) => p.what === 'page');

/** One change on its way: its title, and what it is. */
function PendingRow({ pending }: { pending: Pending }) {
  const what = pending.what === 'page' ? words.yourPage : pending.title;
  return (
    <View style={styles.pending} accessible accessibilityLabel={`${what}. ${words.pendingHow[pending.how]}`}>
      <Text variant="title" style={styles.pendingTitle} numberOfLines={2}>
        {what}
      </Text>
      <Text variant="meta" color="text.muted">
        {words.pendingHow[pending.how]}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  sections: { gap: space.xxl },
  header: { gap: space.xl },
  titles: { gap: space.xs },
  block: { gap: space.md },
  draft: { gap: space.md },
  ask: { gap: space.sm },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  // As a row of You (SettingsRow): as high, the same padding.
  pending: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    minHeight: size.settingsRow,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  pendingTitle: { flexShrink: 1 },
});
