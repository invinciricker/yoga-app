/**
 * A lesson, new or changed, from the teacher's phone (Phase 12, docs/phases/phase-12.md).
 * /teacher/lesson is a new lesson; /teacher/lesson?slug=<slug> opens that lesson, filled.
 *
 * From the top: the title and the sentence about it, the YouTube link (the video stays on YouTube:
 * she uploads it there first), the photo, the level, the minutes and the focus, the words before
 * starting, what people need, the flow, her note, and, for a new lesson, "Tell students". Fields
 * that need a look say so once she presses the gold button, which sends nothing until all are right.
 * Sent: back to Your posts, which says it is on its way.
 */
import { useLocalSearchParams } from 'expo-router';
import { ChevronLeft, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useContent } from '@/content/store';
import { tick } from '@/lib/haptics';
import { routes, useBack } from '@/lib/nav';
import {
  FOCUS,
  LEVELS,
  LIMITS,
  lessonFormFrom,
  lessonProblems,
  lessonRequest,
  newLessonForm,
  problemLine,
  SendBlock,
  TeacherOnly,
  usePhoto,
  useSend,
  youtubeId,
  type FlowRow,
  type LessonForm,
  type LessonItem,
} from '@/posting';
import { strings } from '@/strings';
import { space } from '@/theme';
import { Arrive, Button, Card, ChoiceChips, FormField, IconButton, ListCard, LoadingPage, NotHere, Overline, PhotoField, Screen, SettingsRow, size, Text } from '@/ui';

const words = strings.posting;

export default function LessonFormScreen() {
  return (
    <TeacherOnly>
      <WhichLesson />
    </TeacherOnly>
  );
}

/** The lesson to change, once the content is there; none for a new lesson. */
function WhichLesson() {
  const { slug } = useLocalSearchParams<{ slug?: string }>();
  const back = useBack(routes.teacherPosts);
  const status = useContent((s) => s.status);
  const lesson = useContent((s) => (slug ? s.content.lessons.find((l) => l.slug === slug) : undefined));
  if (!slug) return <LessonFormPage />;
  if (lesson) return <LessonFormPage key={lesson.slug} lesson={lesson} />;
  if (status === 'loading') return <LoadingPage />;
  return <NotHere sentence={words.failed.notFound} actionLabel={words.backToPosts} onAction={back} />;
}

function LessonFormPage({ lesson }: { lesson?: LessonItem }) {
  const back = useBack(routes.teacherPosts);
  // Filled once, when the page opens: later downloads never overwrite what is being typed.
  const [form, setForm] = useState<LessonForm>(() => (lesson ? lessonFormFrom(lesson) : newLessonForm()));
  const [tried, setTried] = useState(false);
  const { busy, failure, run } = useSend(back);
  const photo = usePhoto(form.photo, (next) => setForm((f) => ({ ...f, photo: next(f.photo) })));

  const set =
    <K extends keyof LessonForm>(key: K) =>
    (value: LessonForm[K]) =>
      setForm((f) => ({ ...f, [key]: value }));
  const setRow = (i: number, change: Partial<FlowRow>) =>
    setForm((f) => ({ ...f, flow: f.flow.map((row, j) => (j === i ? { ...row, ...change } : row)) }));

  const problems = lessonProblems(form);
  const problem = (key: string) => problemLine(problems, key, tried);
  const isNew = form.slug === undefined;
  const found = form.link.trim() !== '' && youtubeId(form.link) !== undefined;

  const sendIt = () => {
    tick();
    const request = lessonRequest(form);
    setTried(true);
    if (!request) return;
    void run(request, { what: 'lesson', how: isNew ? 'new' : 'change', title: form.title.trim() }, isNew ? 'new' : 'change');
  };
  const takeAway = () => {
    if (!form.slug) return;
    void run({ action: 'delete', what: 'lesson', slug: form.slug }, { what: 'lesson', how: 'delete', title: form.title.trim() }, 'delete');
  };

  return (
    <Screen keyboard contentStyle={styles.sections}>
      <Arrive index={0} style={styles.header}>
        <IconButton icon={ChevronLeft} accessibilityLabel={strings.common.back} onPress={back} />
        <View style={styles.titles}>
          <Overline>{words.overline}</Overline>
          <Text variant="h1" accessibilityRole="header">
            {isNew ? words.newLessonTitle : words.changeLessonTitle}
          </Text>
        </View>
      </Arrive>

      <Arrive index={1} style={styles.block}>
        <FormField label={words.titleField} value={form.title} onChangeText={set('title')} maxLength={LIMITS.title} problem={problem('title')} />
        <FormField
          label={words.summary}
          hint={words.summaryHint}
          value={form.summary}
          onChangeText={set('summary')}
          maxLength={LIMITS.summary}
          problem={problem('summary')}
        />
        <FormField
          kind="url"
          label={words.video}
          hint={found ? words.videoFound : words.videoHint}
          value={form.link}
          onChangeText={set('link')}
          problem={problem('link')}
        />
      </Arrive>

      <Arrive index={2}>
        <PhotoField
          label={words.photo}
          photo={photo.shown}
          aura={lesson?.aura ?? 'dusk'}
          chooseLabel={words.choosePhoto}
          changeLabel={words.changePhoto}
          removeLabel={words.removePhoto}
          onChoose={() => void photo.choose()}
          onRemove={photo.remove}
          busy={photo.busy}
          busyLine={words.photoBusy}
          line={photo.failed ? words.photoFailed : photo.shown ? undefined : words.photoHint}
          alt={{
            label: words.photoAlt,
            hint: words.photoAltHint,
            value: form.photo.state === 'none' ? '' : form.photo.alt,
            onChangeText: (alt) => setForm((f) => (f.photo.state === 'none' ? f : { ...f, photo: { ...f.photo, alt } })),
            problem: problem('photoAlt'),
            maxLength: LIMITS.alt,
          }}
        />
      </Arrive>

      <Arrive index={3} style={styles.block}>
        <ChoiceChips
          label={words.level}
          options={LEVELS}
          labelOf={(l) => strings.levels[l]}
          selected={form.level ? [form.level] : []}
          onToggle={(l) => {
            tick();
            set('level')(l);
          }}
          problem={problem('level')}
        />
        <FormField
          kind="number"
          label={words.minutes}
          value={form.minutes}
          onChangeText={set('minutes')}
          maxLength={String(LIMITS.minutes).length}
          problem={problem('minutes')}
        />
        <ChoiceChips
          multiple
          label={words.focus}
          hint={words.focusHint}
          options={FOCUS}
          labelOf={(f) => strings.focus[f]}
          selected={form.focus}
          onToggle={(f) => {
            tick();
            setForm((before) => {
              const has = before.focus.includes(f);
              if (!has && before.focus.length >= LIMITS.focus) return before;
              return { ...before, focus: has ? before.focus.filter((x) => x !== f) : [...before.focus, f] };
            });
          }}
          problem={problem('focus')}
        />
        <FormField
          kind="long"
          label={words.lessonText}
          hint={words.lessonTextHint}
          value={form.text}
          onChangeText={set('text')}
          maxLength={LIMITS.text}
          problem={problem('text')}
        />
        <FormField label={words.props} hint={words.propsHint} value={form.props} onChangeText={set('props')} problem={problem('props')} />
      </Arrive>

      <Arrive index={4} style={styles.block}>
        <View style={styles.titles}>
          <Text variant="h3" accessibilityRole="header">
            {words.flow}
          </Text>
          <Text variant="meta" color="text.muted">
            {words.flowHint}
          </Text>
        </View>
        {form.flow.map((row, i) => (
          <Card key={i} style={styles.row}>
            <Text variant="overline" color="text.muted">
              {words.poseRow(i + 1)}
            </Text>
            {/* The time beside its pose; with large text, one under the other. */}
            <View style={styles.pair}>
              <View style={styles.at}>
                <FormField kind="time" label={words.poseAt} value={row.at} onChangeText={(at) => setRow(i, { at })} problem={problem(`flow.${i}.at`)} />
              </View>
              <View style={styles.name}>
                <FormField
                  label={words.poseName}
                  value={row.name}
                  onChangeText={(name) => setRow(i, { name })}
                  maxLength={LIMITS.flowName}
                  problem={problem(`flow.${i}.name`)}
                />
              </View>
            </View>
            <FormField label={words.poseNote} value={row.note} onChangeText={(note) => setRow(i, { note })} maxLength={LIMITS.flowNote} problem={problem(`flow.${i}.note`)} />
            <Button
              kind="quiet"
              small
              label={words.removePose(i + 1)}
              onPress={() => setForm((f) => ({ ...f, flow: f.flow.filter((_, j) => j !== i) }))}
              style={styles.remove}
            />
          </Card>
        ))}
        {form.flow.length < LIMITS.flow ? (
          <Button
            kind="ghost"
            small
            icon={Plus}
            label={words.addPose}
            onPress={() => setForm((f) => ({ ...f, flow: [...f.flow, { at: '', name: '', note: '' }] }))}
            style={styles.add}
          />
        ) : null}
        <FormField
          kind="long"
          lines={size.formLines.short}
          label={words.note}
          hint={words.noteHint}
          value={form.note}
          onChangeText={set('note')}
          maxLength={LIMITS.note}
          problem={problem('note')}
        />
      </Arrive>

      <Arrive index={5} style={styles.block}>
        {isNew ? (
          <ListCard>
            <SettingsRow label={words.notify} line={words.notifyLine} value={form.notify} onValueChange={set('notify')} />
          </ListCard>
        ) : null}
        <SendBlock
          label={isNew ? words.publishLesson : words.save}
          onSend={sendIt}
          busy={busy}
          fixFirst={tried && Object.keys(problems).length > 0}
          failure={failure}
          takeAway={isNew ? undefined : { label: words.deleteLesson, onConfirm: takeAway }}
        />
      </Arrive>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sections: { gap: space.xxl },
  header: { gap: space.xl },
  titles: { gap: space.xs },
  block: { gap: space.xl },
  row: { gap: space.md },
  pair: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  at: { flexBasis: size.formAt, flexGrow: 0 },
  name: { flexBasis: size.formTime, flexGrow: 1 },
  remove: { alignSelf: 'flex-start' },
  add: { alignSelf: 'flex-start' },
});
