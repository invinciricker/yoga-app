/**
 * Design gallery: every part of src/ui on one page, to check the look.
 * Reached from You in the preview app only. The control at the top draws the whole page in the
 * app's theme (System) or forces Light or Dark, without changing the app's setting.
 * "Show sample progress" fills the person's candles, a series, a saved lesson and an answer in
 * memory only (src/practice/demo.ts), to look at Today, Practice and You with progress in them.
 * Phase 7: Breathe's card on Today (not done and done), its shelf row, and the breathing player at
 * five moments, drawn still: the top of a breath in, a hold, the bottom of a breath out, paused, and
 * with reduce motion.
 * Phase 8: Meditate's card on Today (not done and done), its shelf rows, and the sitting player at
 * five moments, drawn still: settling in, the timer with the room dimmed, a line of a sitting,
 * paused with the time left, and with reduce motion.
 * Phase 10: "Nudge me in a minute" (one nudge, today's words, 60 seconds ahead, whatever the
 * candles, so the owner can test it on the phone), and Today's card and You's Notifications in
 * their states, drawn from props.
 * Phase 11: the store app has no gallery. Its address still exists there (a link from outside could
 * name it), so the page itself sends anyone in the store app to Home (src/lib/PreviewOnly.tsx).
 */
import { useRouter } from 'expo-router';
import { ArrowRight, Bookmark, ChevronDown, ChevronLeft, Feather, House, MapPin, Moon, PenLine, Play, Wind } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';

import type { GuidedJournal, GuidedPrompt } from '../shared/content-schema';

import { ScrollView, StyleSheet, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';

import { chosenFeelings, inventedTotals, totalsView } from '@/backend';
import { DISC_MIN } from '@/breathe/session';
import { findLesson } from '@/content/selectors';
import { useContent } from '@/content/store';
import { useWeek } from '@/day/hooks';
import { addDays, week } from '@/day/record';
import { useDays } from '@/day/store';
import type { DotQuestion, DotsRow } from '@/journal/dots';
import type { Answer } from '@/journal/types';
import { longDate } from '@/lib/billboard';
import { PreviewOnly } from '@/lib/PreviewOnly';
import { DIM_LIGHT } from '@/meditate/session';
import { DEFAULT_TIME, notificationsAvailable, timeText, tryNudge } from '@/notifications';
import { setSampleProgress } from '@/practice/demo';
import { strings } from '@/strings';
import { areas, auraNames, layout, radius, space, type, type Area, type Palette, type Scheme } from '@/theme';
import { makeStyles, ThemeScope, useTheme } from '@/theme/ThemeProvider';
import {
  AnswerChoice,
  AreaCard,
  Arrive,
  BreathStage,
  SitStage,
  Button,
  Card,
  Chip,
  Cover,
  DoneTick,
  DraftChip,
  EmptyState,
  IconButton,
  LessonCard,
  LessonRow,
  ListCard,
  NoteCard,
  NotifySettings,
  NudgeCard,
  OfflineNote,
  Overline,
  PlayButton,
  Prompt,
  RichText,
  Screen,
  SearchField,
  SectionHeader,
  SeriesCard,
  SettingsRow,
  ShelfRow,
  size,
  Skeleton,
  TabBar,
  Text,
  TextField,
  TotalsCard,
  WeekCard,
  type SitStageState,
  type StageState,
  type TabItem,
} from '@/ui';

const g = strings.gallery;

type Variant = keyof typeof type;
const variants = Object.keys(type) as Variant[];

/** Every colour of a palette (and the cover colours), flattened to "group.name" → value. */
function swatchesOf(color: Palette, onCover: Record<string, string>): { name: string; value: string }[] {
  const groups = ['bg', 'border', 'text', 'accent', 'support', 'area', 'areaSoft'] as const;
  return [
    ...groups.flatMap((group) => Object.entries(color[group]).map(([k, v]) => ({ name: `${group}.${k}`, value: v }))),
    ...Object.entries(onCover).map(([k, v]) => ({ name: `onCover.${k}`, value: v })),
    { name: 'scrim', value: color.scrim },
    { name: 'glass', value: color.glass },
    { name: 'glassBorder', value: color.glassBorder },
  ];
}

const tabItems: TabItem[] = [
  { key: 'home', label: strings.tabs.home, icon: House, area: 'home' },
  { key: 'practice', label: strings.tabs.practice, icon: Play, area: 'move' },
  { key: 'breathe', label: strings.tabs.breathe, icon: Wind, area: 'breathe' },
  { key: 'meditate', label: strings.tabs.meditate, icon: Moon, area: 'sit' },
  { key: 'journal', label: strings.tabs.journal, icon: Feather, area: 'write' },
];

const areaCards: { area: Exclude<Area, 'home'>; icon: typeof Play }[] = [
  { area: 'move', icon: Play },
  { area: 'breathe', icon: Wind },
  { area: 'sit', icon: Moon },
  { area: 'write', icon: Feather },
];

type Choice = 'system' | Scheme;
const choices: { key: Choice; label: string }[] = [
  { key: 'system', label: strings.me.system },
  { key: 'light', label: strings.me.light },
  { key: 'dark', label: strings.me.dark },
];

/**
 * One prompt of each kind, taken from a journal of the content (a text with its share button when
 * there is one), and a fill and a recall of the gallery's own when the journal has none.
 */
function samplePrompts(journal: GuidedJournal | undefined): GuidedPrompt[] {
  const all = journal?.sections.flatMap((s) => s.pages.flatMap((p) => p.prompts)) ?? [];
  const kinds = ['note', 'scale', 'choice', 'list', 'text', 'yesno', 'fill', 'recall'] as const;
  return kinds.map((kind): GuidedPrompt => {
    const found = kind === 'text' ? (all.find((p) => p.kind === 'text' && p.share) ?? all.find((p) => p.kind === 'text')) : all.find((p) => p.kind === kind);
    if (found && !found.showIf) return found;
    if (kind === 'fill') return { kind: 'fill', id: 'gallery-fill', sentence: g.fillSample };
    if (kind === 'recall') return { kind: 'recall', of: 'gallery', which: 'first', label: g.recallLabel };
    return found ? { ...found, showIf: undefined } : { kind: 'yesno', id: `gallery-${kind}`, ask: g.journalParts };
  });
}

/**
 * Phase 6: the week as dots, with a yes or no row, a scale row and a choice row (the last cell is
 * the page on screen), and a choice filled in from today's practice.
 */
const p6 = strings.gallery.phase6;
const dotsPrompt: GuidedPrompt = { kind: 'dots', ask: p6.dotsAsk, hint: p6.dotsHint, rows: [] };
const dotQuestions: DotQuestion[] = [
  { kind: 'yesno', id: 'gallery-did', ask: p6.dotsAsk },
  { kind: 'scale', id: 'gallery-energy', ask: p6.dotsAsk, from: 1, to: 5, low: '1', high: '5' },
  { kind: 'choice', id: 'gallery-slept', ask: p6.dotsAsk, options: [...p6.sleepOptions], many: false },
];
const dotRows: DotsRow[] = [
  { label: p6.dotLabels[0], question: dotQuestions[0], values: [true, true, false, true, undefined, true, true], here: 6 },
  { label: p6.dotLabels[1], question: dotQuestions[1], values: [3, 4, undefined, 2, 5, 4, 4], here: 6 },
  { label: p6.dotLabels[2], question: dotQuestions[2], values: ['6 to 7', '5 to 6', '7 to 8', 'Under 5 hours', undefined, '8 to 9', '9 or more'], here: 6 },
];
const prefillPrompt: GuidedPrompt = {
  kind: 'choice',
  id: 'gallery-moved',
  ask: p6.movedAsk,
  hint: p6.movedHint,
  options: [...p6.movedOptions],
  many: false,
  prefill: { from: 'lessons-today', pick: [{ atLeast: 20, option: p6.movedOptions[2] }] },
};

/**
 * The breathing player at one moment, drawn still in a frame of the page: the disc at `scale` (a
 * part of its largest size), the thin line at `left`.
 */
function PacerFrame({ label, scale: at, left: rest, state }: { label: string; scale: number; left: number; state: StageState }) {
  const scale = useSharedValue(at);
  const left = useSharedValue(rest);
  return (
    <View style={styles.block}>
      <Text variant="meta" color="text.secondary">
        {label}
      </Text>
      <ThemeScope scheme="dark">
        <View style={styles.pacerFrame}>
          <BreathStage
            scale={scale}
            left={left}
            leftLabel={strings.common.timeLeft(2)}
            state={state}
            sound={false}
            onToggleSound={() => {}}
            onPause={() => {}}
            onGoOn={() => {}}
            onStop={() => {}}
          />
        </View>
      </ThemeScope>
    </View>
  );
}

/**
 * The sitting player at one moment, drawn still in a frame of the page: the room at `light` (1 full,
 * 0.5 dimmed), the thin line at `left`.
 */
function SitFrame({ label, light: at, left: rest, state }: { label: string; light: number; left: number; state: SitStageState }) {
  const light = useSharedValue(at);
  const drift = useSharedValue(1);
  const left = useSharedValue(rest);
  return (
    <View style={styles.block}>
      <Text variant="meta" color="text.secondary">
        {label}
      </Text>
      <ThemeScope scheme="dark">
        <View style={styles.pacerFrame}>
          <SitStage
            light={light}
            drift={drift}
            left={left}
            leftLabel={strings.common.timeLeft(4)}
            settle={{ title: strings.meditate.timer.title, line: strings.meditate.settleLine.timer }}
            state={state}
            onPause={() => {}}
            onGoOn={() => {}}
            onStop={() => {}}
          />
        </View>
      </ThemeScope>
    </View>
  );
}

/** One labelled block of the gallery. */
function Block({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.block}>
      <Overline tone="muted">{label}</Overline>
      {children}
    </View>
  );
}

export default function GalleryScreen() {
  // Never in the store app, whatever the address (previewTools.test.ts checks this).
  return (
    <PreviewOnly>
      <Gallery />
    </PreviewOnly>
  );
}

function Gallery() {
  const [choice, setChoice] = useState<Choice>('system');
  const page = <GalleryPage choice={choice} onChoose={setChoice} />;
  return choice === 'system' ? page : <ThemeScope scheme={choice}>{page}</ThemeScope>;
}

function GalleryPage({ choice, onChoose }: { choice: Choice; onChoose: (c: Choice) => void }) {
  const router = useRouter();
  const { color, onCover, scheme } = useTheme();
  const local = useStyles();
  const [chipOn, setChipOn] = useState(true);
  const [switchOn, setSwitchOn] = useState(true);
  const [query, setQuery] = useState('');
  const [galleryAnswers, setGalleryAnswers] = useState<Record<string, Answer>>({});
  const content = useContent((state) => state.content);
  const lesson = content.lessons[0];
  const series = content.series[0];
  const tip = content.journal.find((entry) => entry.kind === 'tip');
  const note = content.journal.find((entry) => entry.kind === 'note');
  const [tab, setTab] = useState('home');
  const noop = () => {};
  const sample = useDays((s) => s.sample);
  const [email, setEmail] = useState('');
  // Phase 10: what "Nudge me in a minute" answered.
  const [tried, setTried] = useState<string | undefined>();
  const tryIt = () => {
    if (!notificationsAvailable()) {
      setTried(g.notify.tryWeb);
      return;
    }
    void tryNudge().then((at) => setTried(at === 'blocked' ? g.notify.tryFailed : g.notify.tried(timeText({ hour: at.getHours(), minute: at.getMinutes() }))));
  };
  const teacherName = content.site.teacherFirstName;
  const nineteen = timeText(DEFAULT_TIME);
  const cardSentence = `${strings.notify.cardText(nineteen)} ${strings.notify.cardNews(teacherName)}`;
  const teacherView = totalsView(
    inventedTotals(
      content.lessons.map((l) => l.slug),
      new Date(),
    ),
    (slug) => findLesson(content, slug)?.title,
  );
  const weekCard = useWeek();
  const [answer, setAnswer] = useState<'gentle' | 'right' | 'much'>('right');
  const [feeling, setFeeling] = useState<string | undefined>('calmer');
  // A week with nothing done yet, for the card's other states (today is Wednesday 18 Nov 2026).
  const emptyWeek = week([], '2026-11-18');
  const goneOut = week([{ day: addDays('2026-11-18', -3), kind: 'move', ref: 'x', minutes: 1, at: '' }], '2026-11-18');

  return (
    <Screen contentStyle={styles.sections}>
      <Arrive style={styles.header}>
        <IconButton icon={ChevronLeft} accessibilityLabel={strings.common.back} onPress={() => router.back()} />
        <Text variant="h1" accessibilityRole="header">
          {g.title}
        </Text>
      </Arrive>

      <Block label={`${g.theme} · ${scheme}`}>
        <View style={styles.row}>
          {choices.map((c) => (
            <Chip key={c.key} label={c.label} selected={choice === c.key} onPress={() => onChoose(c.key)} />
          ))}
        </View>
      </Block>

      <Block label={g.sample}>
        <ListCard>
          <SettingsRow label={g.sampleSwitch} line={g.sampleLine} value={sample} onValueChange={setSampleProgress} />
        </ListCard>
      </Block>

      <Block label={g.type}>
        {variants.map((v) => (
          <View key={v} style={styles.typeRow}>
            <Text variant="meta" color="text.muted">
              {v}
            </Text>
            <Text variant={v}>{g.typeSample}</Text>
          </View>
        ))}
        <View style={styles.typeRow}>
          <Text variant="meta" color="text.muted">
            display, italic
          </Text>
          <Text variant="display" italic color="text.secondary">
            {g.italicSample}
          </Text>
        </View>
      </Block>

      <Block label={g.colours}>
        <View style={styles.swatches}>
          {swatchesOf(color, onCover).map((s) => (
            <View key={s.name} style={styles.swatchRow}>
              <View style={[local.swatch, { backgroundColor: s.value }]} />
              <View style={styles.swatchWords}>
                <Text variant="meta">{s.name}</Text>
                <Text variant="meta" color="text.muted">
                  {s.value}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </Block>

      <Block label={g.areaColours}>
        <View style={styles.row}>
          {areas.map((area) => (
            <Overline key={area} tone="area" area={area}>
              {area}
            </Overline>
          ))}
        </View>
      </Block>

      <Block label={g.buttons}>
        <Button label={g.primary} icon={Play} onPress={noop} />
        <Button label={g.disabled} disabled onPress={noop} />
        <Button kind="ghost" label={g.ghost} icon={MapPin} onPress={noop} />
        <Button kind="ghost" label={g.disabled} disabled onPress={noop} />
        <Button kind="quiet" label={g.quiet} onPress={noop} />
        <Button kind="quiet" label={g.disabled} disabled onPress={noop} />
        <View style={styles.row}>
          <Button label={strings.today.begin} icon={Play} iconFilled shape="pill" onPress={noop} />
          <PlayButton accessibilityLabel={strings.lesson.play} onPress={noop} />
          <Button kind="link" label={strings.today.readNote} icon={ArrowRight} onPress={noop} />
        </View>
        <Cover aura="saffron" height={size.hero.width / 2} radius="lg" style={styles.glassDemo}>
          <View style={styles.row}>
            <Button kind="glass" label={strings.home.meet(content.site.teacherFirstName)} icon={ArrowRight} onPress={noop} />
            <Button kind="glass" small label={strings.home.today} icon={ChevronDown} onPress={noop} />
          </View>
        </Cover>
      </Block>

      <Block label={g.iconButtons}>
        <View style={styles.row}>
          <IconButton icon={ChevronLeft} accessibilityLabel={strings.common.back} onPress={noop} />
          <IconButton icon={Bookmark} accessibilityLabel={g.save} disabled onPress={noop} />
          <Cover aura="dusk" width={size.thumb * 2} height={size.thumb} radius="md" style={styles.glassDemo}>
            <IconButton kind="glass" icon={Bookmark} accessibilityLabel={g.save} onPress={noop} />
          </Cover>
        </View>
      </Block>

      <Block label={g.chips}>
        <View style={styles.row}>
          <Chip label={g.chipSelected} selected={chipOn} onPress={() => setChipOn(!chipOn)} />
          <Chip label={g.chipUnselected} selected={!chipOn} onPress={() => setChipOn(!chipOn)} />
          <Chip label={g.chipDisabled} disabled onPress={noop} />
          <Chip label={g.chipStatic} />
        </View>
      </Block>

      <Block label={g.card}>
        <Card style={styles.cardGap}>
          <Text variant="h3">{g.cardTitle}</Text>
          <Text variant="body" color="text.secondary">
            {g.cardBody}
          </Text>
        </Card>
        <Card padding="xl">
          <Text variant="quote">{g.italicSample}</Text>
        </Card>
      </Block>

      <Block label={g.settingsRows}>
        <ListCard>
          <SettingsRow label={g.switchRow} line={g.switchLine} value={switchOn} onValueChange={setSwitchOn} />
          <SettingsRow label={g.linkRow} onPress={noop} />
        </ListCard>
      </Block>

      <Block label={g.areaCards}>
        {areaCards.map(({ area, icon }) => (
          <AreaCard key={area} area={area} icon={icon} {...g.areaSamples[area]} onPress={noop} />
        ))}
      </Block>

      <Block label={g.breathe.cards}>
        <AreaCard area="breathe" icon={Wind} {...g.areaSamples.breathe} onPress={noop} />
        <AreaCard area="breathe" icon={Wind} {...g.areaSamples.breathe} line={strings.breathe.doneToday} done onPress={noop} />
        <ListCard>
          <ShelfRow aura="tide" title={g.areaSamples.breathe.title} line={g.breathe.round} onPress={noop} />
          <ShelfRow aura="tide" title={g.breathe.draftTitle} line={g.breathe.draftRound} item={{ draft: true }} onPress={noop} />
        </ListCard>
      </Block>

      <Block label={g.breathe.pacer}>
        <PacerFrame label={g.breathe.frames.in} scale={1} left={0.8} state={{ kind: 'step', word: strings.breathe.word.in, way: strings.breathe.via.nose, count: 4, stepKey: 'in' }} />
        <PacerFrame label={g.breathe.frames.hold} scale={1} left={0.75} state={{ kind: 'step', word: strings.breathe.word.hold, count: 2, stepKey: 'hold' }} />
        <PacerFrame
          label={g.breathe.frames.out}
          scale={DISC_MIN}
          left={0.7}
          state={{ kind: 'step', word: strings.breathe.word.out, way: strings.breathe.via.mouth, count: 6, stepKey: 'out' }}
        />
        <PacerFrame label={g.breathe.frames.paused} scale={0.7} left={0.5} state={{ kind: 'paused' }} />
        <PacerFrame
          label={g.breathe.frames.reduced}
          scale={size.pacer.reduced}
          left={0.4}
          state={{ kind: 'step', word: strings.breathe.word.in, way: strings.breathe.via.nose, count: 2, stepKey: 'reduced' }}
        />
      </Block>

      <Block label={g.meditate.cards}>
        <AreaCard
          area="sit"
          icon={Moon}
          overline={strings.meditate.cardOverline(5)}
          title={strings.meditate.timer.title}
          line={strings.meditate.timer.summary}
          onPress={noop}
        />
        <AreaCard
          area="sit"
          icon={Moon}
          overline={strings.meditate.cardOverline(5)}
          title={strings.meditate.timer.title}
          line={strings.meditate.doneToday}
          done
          onPress={noop}
        />
        <ListCard>
          <ShelfRow aura="iris" title={strings.meditate.timer.title} line={strings.meditate.timer.shelfLine} onPress={noop} />
          <ShelfRow aura="iris" title={g.meditate.sittingTitle} line={strings.meditate.facts(8, 'sit')} item={{ draft: true }} onPress={noop} />
        </ListCard>
      </Block>

      <Block label={g.meditate.player}>
        <SitFrame label={g.meditate.frames.settle} light={1} left={1} state={{ kind: 'settle' }} />
        <SitFrame label={g.meditate.frames.dimmed} light={DIM_LIGHT} left={0.6} state={{ kind: 'sit' }} />
        <SitFrame
          label={g.meditate.frames.line}
          light={DIM_LIGHT}
          left={0.8}
          state={{ kind: 'sit', line: { key: 'line', text: g.meditate.sittingLine }, showing: true }}
        />
        <SitFrame label={g.meditate.frames.paused} light={1} left={0.8} state={{ kind: 'paused', timeLeft: strings.common.timeLeft(4) }} />
        <SitFrame
          label={g.meditate.frames.reduced}
          light={DIM_LIGHT}
          left={0.5}
          state={{ kind: 'sit', line: { key: 'reduced', text: g.meditate.sittingLine }, showing: true }}
        />
      </Block>

      <Block label={g.journalParts}>
        <AreaCard area="write" icon={Feather} {...g.areaSamples.write} line={strings.journal.writtenToday} done onPress={noop} />
        <ListCard>
          <ShelfRow aura="rose" title={g.areaSamples.write.title} line={strings.journal.pageOf(6, 28)} onPress={noop} />
          <ShelfRow
            icon={PenLine}
            title={strings.journal.freePages}
            line={strings.journal.freeEmpty}
            onPress={noop}
            action={{ label: strings.journal.newPage, onPress: noop }}
          />
        </ListCard>
        {samplePrompts(content.guidedJournals?.[0]).map((prompt, i) => (
          <Prompt
            key={i}
            prompt={prompt}
            answer={'id' in prompt ? galleryAnswers[prompt.id] : undefined}
            onAnswer={(a) => {
              if ('id' in prompt) setGalleryAnswers((all) => ({ ...all, [prompt.id]: a }));
            }}
            recalled={prompt.kind === 'recall' ? { lines: [...g.recallSample], day: longDate(new Date()) } : undefined}
          />
        ))}
      </Block>

      <Block label={p6.label}>
        <Prompt prompt={dotsPrompt} onAnswer={noop} dots={dotRows} />
        <Prompt
          prompt={prefillPrompt}
          answer={galleryAnswers['gallery-moved'] ?? { ask: p6.movedAsk, value: p6.movedOptions[2] }}
          onAnswer={(a) => setGalleryAnswers((all) => ({ ...all, 'gallery-moved': a }))}
          prefillLine={
            (galleryAnswers['gallery-moved']?.value ?? p6.movedOptions[2]) === p6.movedOptions[2] ? strings.journal.fromPractice(25) : undefined
          }
        />
      </Block>

      <Block label={g.weekCard}>
        <WeekCard days={weekCard.days} streak={weekCard.streak} ever={weekCard.ever} />
        <WeekCard days={goneOut} streak={0} ever />
        <WeekCard days={emptyWeek} streak={0} ever={false} />
      </Block>

      <Block label={g.choices}>
        {(['gentle', 'right', 'much'] as const).map((d) => (
          <AnswerChoice
            key={d}
            title={strings.done.difficulty[d].title}
            line={strings.done.difficulty[d].line}
            selected={answer === d}
            onPress={() => setAnswer(d)}
          />
        ))}
        <View style={styles.row}>
          {(['calmer', 'energised', 'stronger', 'tired'] as const).map((f) => (
            <Chip
              key={f}
              look="soft"
              label={strings.done.feelings[f]}
              selected={feeling === f}
              onPress={() => setFeeling(feeling === f ? undefined : f)}
            />
          ))}
        </View>
        <Button kind="danger" label={strings.deleteData.delete} onPress={noop} />
      </Block>

      <Block label={g.marks}>
        <View style={styles.row}>
          <DoneTick />
          <IconButton icon={Bookmark} accessibilityLabel={strings.lesson.unsave} active onPress={noop} />
          <Cover aura="dusk" width={size.thumb * 2} height={size.thumb} radius="md" style={styles.glassDemo}>
            <IconButton kind="glass" icon={Bookmark} accessibilityLabel={strings.lesson.unsave} active onPress={noop} />
          </Cover>
        </View>
      </Block>

      <Block label={g.sectionHeader}>
        <SectionHeader title={g.sectionTitle} actionLabel={strings.common.seeAll} onAction={noop} />
      </Block>

      <Block label={g.aurasHero}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.bleedContent}>
          {auraNames.map((name) => (
            <View key={name} style={styles.auraItem}>
              <Cover aura={name} width={size.hero.width} height={size.hero.height} radius="xl" />
              <Text variant="meta" color="text.muted">
                {name}
              </Text>
            </View>
          ))}
        </ScrollView>
      </Block>

      <Block label={g.aurasThumb}>
        <View style={styles.thumbs}>
          {auraNames.map((name) => (
            <View key={name} style={styles.auraItem}>
              <Cover aura={name} width={size.thumb} height={size.thumb} radius="md" />
              <Text variant="meta" color="text.muted">
                {name}
              </Text>
            </View>
          ))}
        </View>
      </Block>

      <Block label={g.cover}>
        <Cover aura="forest" height={size.hero.height} radius="xl" scrim>
          <View style={styles.coverText}>
            <Overline tone="cover">{g.coverOverline}</Overline>
            <Text variant="h1" color="onCover.primary">
              {g.coverTitle}
            </Text>
            <Text variant="body" color="onCover.secondary">
              {g.coverBody}
            </Text>
          </View>
        </Cover>
      </Block>

      {/* The parts that show content, drawn with the first items of the real content. */}
      {lesson ? (
        <Block label={g.lessonParts}>
          <LessonCard lesson={lesson} onPress={noop} />
          <LessonRow lesson={lesson} onPress={noop} />
          <LessonRow lesson={lesson} number={1} onPress={noop} />
        </Block>
      ) : null}
      {series ? (
        <Block label={g.seriesParts}>
          <SeriesCard series={series} large onPress={noop} />
          <SeriesCard series={series} onPress={noop} />
        </Block>
      ) : null}
      {series ? (
        <Block label={g.progress}>
          <SeriesCard series={series} large progress={{ done: 2, total: 7 }} onPress={noop} />
          <SeriesCard series={series} progress={{ done: 7, total: 7 }} onPress={noop} />
        </Block>
      ) : null}
      {tip || note ? (
        <Block label={g.notesParts}>
          {note ? <NoteCard entry={note} onPress={noop} /> : null}
          {tip ? <NoteCard entry={tip} onPress={noop} /> : null}
        </Block>
      ) : null}
      {note ? (
        <Block label={g.richText}>
          <RichText blocks={note.body} />
        </Block>
      ) : null}

      <Block label={g.search}>
        <SearchField value={query} onChangeText={setQuery} placeholder={strings.practice.search} clearLabel={strings.practice.clearSearch} />
      </Block>

      {/* Phase 10: notifications. */}
      <Block label={g.notify.label}>
        <Button kind="ghost" label={g.notify.tryNudge} onPress={tryIt} />
        <Text variant="meta" color="text.secondary" accessibilityLiveRegion="polite">
          {tried ?? g.notify.tryLine}
        </Text>
        <Text variant="meta" color="text.secondary">
          {g.notify.cardAsk}
        </Text>
        <NudgeCard state="ask" sentence={cardSentence} onYes={noop} onNotNow={noop} onOpenSettings={noop} />
        <Text variant="meta" color="text.secondary">
          {g.notify.cardDone}
        </Text>
        <NudgeCard state="done" sentence={cardSentence} onYes={noop} onNotNow={noop} onOpenSettings={noop} />
        <Text variant="meta" color="text.secondary">
          {g.notify.cardBlocked}
        </Text>
        <NudgeCard state="blocked" sentence={cardSentence} onYes={noop} onNotNow={noop} onOpenSettings={noop} />
        <Text variant="meta" color="text.secondary">
          {g.notify.sectionOff}
        </Text>
        <NotifySettings
          nudge={false}
          time={nineteen}
          onNudge={noop}
          onTime={noop}
          news={{ on: false, teacher: teacherName, notInBuild: false, onChange: noop }}
          blocked={false}
          onOpenSettings={noop}
        />
        <Text variant="meta" color="text.secondary">
          {g.notify.sectionOn}
        </Text>
        <NotifySettings
          nudge
          time={nineteen}
          onNudge={noop}
          onTime={noop}
          news={{ on: true, teacher: teacherName, notInBuild: false, onChange: noop }}
          blocked={false}
          onOpenSettings={noop}
        />
        <Text variant="meta" color="text.secondary">
          {g.notify.sectionBlocked}
        </Text>
        <NotifySettings
          nudge={false}
          time={nineteen}
          onNudge={noop}
          onTime={noop}
          news={{ on: false, teacher: teacherName, notInBuild: false, onChange: noop }}
          blocked
          onOpenSettings={noop}
        />
        <Text variant="meta" color="text.secondary">
          {g.notify.sectionNoFirebase}
        </Text>
        <NotifySettings
          nudge
          time={nineteen}
          onNudge={noop}
          onTime={noop}
          news={{ on: false, teacher: teacherName, notInBuild: true, onChange: noop }}
          blocked={false}
          onOpenSettings={noop}
        />
      </Block>

      {/* Phase 9: "How lessons felt", drawn from the fake backend's invented answers. */}
      <Block label={g.teacher}>
        {teacherView.lessons.map(({ title, totals }) => {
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
        {teacherView.unknownAnswers > 0 ? (
          <Text variant="meta" color="text.muted">
            {strings.teacher.unknown(teacherView.unknownAnswers)}
          </Text>
        ) : null}
        <TextField kind="email" label={strings.teacher.email} value={email} onChangeText={setEmail} />
      </Block>

      <Block label={g.states}>
        <OfflineNote />
        <DraftChip item={{ draft: true }} />
        <Skeleton height={size.thumb} radius="md" />
        <EmptyState sentence={strings.practice.noMatch} actionLabel={strings.common.clear} onAction={noop} />
      </Block>

      <Block label={g.tabBar}>
        <TabBar items={tabItems} activeKey={tab} onSelect={setTab} floating={false} />
      </Block>
    </Screen>
  );
}

const useStyles = makeStyles((color) =>
  StyleSheet.create({
    swatch: {
      width: size.swatch,
      height: size.swatch,
      borderRadius: radius.sm,
      borderWidth: size.stroke.hairline,
      borderColor: color.border.strong,
    },
  }),
);

const styles = StyleSheet.create({
  sections: { gap: layout.sectionGap },
  header: { gap: space.lg },
  block: { gap: space.md },
  // A frame of the breathing player, drawn still (Phase 7).
  pacerFrame: { height: size.pacerFrame, borderRadius: radius.xl, overflow: 'hidden' },
  typeRow: { gap: space.xxs },
  cardGap: { gap: space.xs },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.sm },
  swatchRow: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: space.sm },
  swatchWords: { flexShrink: 1 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  glassDemo: { alignItems: 'center', justifyContent: 'center' },
  // The row of big auras runs to the screen edges, past the gutter.
  bleed: { marginHorizontal: -layout.gutter },
  bleedContent: { paddingHorizontal: layout.gutter, gap: layout.cardGap },
  auraItem: { gap: space.xs },
  thumbs: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  coverText: { position: 'absolute', left: space.xl, right: space.xl, bottom: space.xl, gap: space.xs },
});
