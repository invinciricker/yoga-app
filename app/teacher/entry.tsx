/**
 * A tip or a note, new or changed, from the teacher's phone (Phase 12, docs/phases/phase-12.md).
 * /teacher/entry is a new tip (?kind=note starts a note); /teacher/entry?slug=<slug> opens one, filled.
 *
 * A tip is one small thing to try; a note is something she has learned, as long as it needs. Both
 * have a title, a sentence about them, the text, an optional photo and an optional sentence for
 * Home. A new note tells students by default; a new tip asks.
 */
import { useLocalSearchParams } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useContent } from '@/content/store';
import { tick } from '@/lib/haptics';
import { routes, useBack } from '@/lib/nav';
import {
  entryFormFrom,
  entryProblems,
  entryRequest,
  LIMITS,
  newEntryForm,
  problemLine,
  SendBlock,
  TeacherOnly,
  usePhoto,
  useSend,
  type EntryForm,
  type EntryItem,
} from '@/posting';
import { strings } from '@/strings';
import { space } from '@/theme';
import { Arrive, ChoiceChips, FormField, IconButton, ListCard, LoadingPage, NotHere, Overline, PhotoField, Screen, SettingsRow, size, Text } from '@/ui';

const words = strings.posting;
const KINDS = ['tip', 'note'] as const;

export default function EntryFormScreen() {
  return (
    <TeacherOnly>
      <WhichEntry />
    </TeacherOnly>
  );
}

/** The tip or note to change, once the content is there; none for a new one. */
function WhichEntry() {
  const { slug, kind } = useLocalSearchParams<{ slug?: string; kind?: string }>();
  const back = useBack(routes.teacherPosts);
  const status = useContent((s) => s.status);
  const entry = useContent((s) => (slug ? s.content.journal.find((e) => e.slug === slug) : undefined));
  if (!slug) return <EntryFormPage kind={kind === 'note' ? 'note' : 'tip'} />;
  if (entry) return <EntryFormPage key={entry.slug} entry={entry} kind={entry.kind} />;
  if (status === 'loading') return <LoadingPage />;
  return <NotHere sentence={words.failed.notFound} actionLabel={words.backToPosts} onAction={back} />;
}

function EntryFormPage({ entry, kind }: { entry?: EntryItem; kind: 'tip' | 'note' }) {
  const back = useBack(routes.teacherPosts);
  // Filled once, when the page opens: later downloads never overwrite what is being typed.
  const [form, setForm] = useState<EntryForm>(() => (entry ? entryFormFrom(entry) : newEntryForm(kind)));
  const [tried, setTried] = useState(false);
  const { busy, failure, run } = useSend(back);
  const photo = usePhoto(form.photo, (next) => setForm((f) => ({ ...f, photo: next(f.photo) })));

  const set =
    <K extends keyof EntryForm>(key: K) =>
    (value: EntryForm[K]) =>
      setForm((f) => ({ ...f, [key]: value }));

  const problems = entryProblems(form);
  const problem = (key: string) => problemLine(problems, key, tried);
  const isNew = form.slug === undefined;

  const sendIt = () => {
    tick();
    const request = entryRequest(form);
    setTried(true);
    if (!request) return;
    void run(request, { what: 'entry', how: isNew ? 'new' : 'change', title: form.title.trim() }, isNew ? 'new' : 'change');
  };
  const takeAway = () => {
    if (!form.slug) return;
    void run({ action: 'delete', what: 'entry', slug: form.slug }, { what: 'entry', how: 'delete', title: form.title.trim() }, 'delete');
  };

  return (
    <Screen keyboard contentStyle={styles.sections}>
      <Arrive index={0} style={styles.header}>
        <IconButton icon={ChevronLeft} accessibilityLabel={strings.common.back} onPress={back} />
        <View style={styles.titles}>
          <Overline>{words.overline}</Overline>
          <Text variant="h1" accessibilityRole="header">
            {isNew ? words.newEntryTitle : words.changeEntryTitle}
          </Text>
        </View>
      </Arrive>

      <Arrive index={1} style={styles.block}>
        <ChoiceChips
          label={words.kind}
          options={KINDS}
          labelOf={(k) => (k === 'tip' ? words.tip : words.noteKind)}
          selected={[form.kind]}
          hint={form.kind === 'tip' ? words.tipLine : words.noteLine}
          onToggle={(k) => {
            tick();
            // A new note tells students by default; a new tip does not.
            setForm((f) => ({ ...f, kind: k, notify: f.slug === undefined ? k === 'note' : f.notify }));
          }}
        />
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
          kind="long"
          lines={form.kind === 'tip' ? size.formLines.text : size.formLines.long}
          label={words.entryText}
          hint={words.entryTextHint}
          value={form.text}
          onChangeText={set('text')}
          maxLength={LIMITS.text}
          problem={problem('text')}
        />
      </Arrive>

      <Arrive index={2}>
        <PhotoField
          label={words.photo}
          photo={photo.shown}
          aura={entry?.aura ?? 'candle'}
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
        <FormField
          kind="long"
          lines={size.formLines.short}
          label={words.quote}
          hint={words.quoteHint}
          value={form.quote}
          onChangeText={set('quote')}
          maxLength={LIMITS.quote}
          problem={problem('quote')}
        />
        {isNew ? (
          <ListCard>
            <SettingsRow label={words.notify} line={words.notifyLine} value={form.notify} onValueChange={set('notify')} />
          </ListCard>
        ) : null}
        <SendBlock
          label={isNew ? words.publishEntry : words.save}
          onSend={sendIt}
          busy={busy}
          fixFirst={tried && Object.keys(problems).length > 0}
          failure={failure}
          takeAway={isNew ? undefined : { label: words.deleteEntry, onConfirm: takeAway }}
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
});
