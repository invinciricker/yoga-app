/**
 * A lesson's closing screen: "Well done." and "How did that feel?" (the "After practice" mockup).
 * It covers the lesson, opened by "Mark as done" or by the video reaching its end, and is always
 * dark ("the room dims", docs/V2.md), with its overline and small icons in the Move colour.
 *
 *   - The lesson is written in the record of the day when this screen OPENS, once per opening,
 *     so leaving it in any way (Done, back, closing the app) still counts. A success vibration.
 *   - One tap on an answer is a complete answer: stored at once, on the phone. Then the optional
 *     feeling chips appear (one at most; a second tap clears it). Leaving without an answer is fine.
 *   - From Phase 9 the answer also goes to the database, without a name (src/backend/answers.ts):
 *     3 seconds after a choice (a feeling chosen meanwhile travels with it), or when this screen
 *     closes. Never waited for. The quiet line under the answers then says that {teacher} sees
 *     the totals; on the web preview, or without a backend, it still says the answer stays here.
 *   - At most one hand-off to another area (nextStep), once those areas are built. From Phase 5:
 *     "Write a line about it?" opens a new free page with the "After practice" line chosen, in
 *     place of this screen (back then leads to the lesson). From Phase 7: "Three minutes of
 *     breath?" opens the player of the breath of the time of day (breatheNow) for 3 minutes, in
 *     place of this screen. From Phase 8: "Sit for five?" opens the quiet timer's player for 5
 *     minutes, in place of this screen.
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Flame } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SIT_TIMER } from '../../shared/content-schema';

import { sendNow, sendSoon, useOnline } from '@/backend';
import { DEFAULT_LENGTH } from '@/breathe/session';
import { breatheNow } from '@/breathe/words';
import { slugsForStaticPages } from '@/content/load';
import { dayOf, findLesson } from '@/content/selectors';
import { useContent } from '@/content/store';
import { lessonEntry, nextStep, streak } from '@/day/record';
import { useDays } from '@/day/store';
import { useAreas } from '@/lib/areas';
import { success, tick } from '@/lib/haptics';
import { routes, useBack } from '@/lib/nav';
import { SIT_FOR_FIVE } from '@/meditate/session';
import { usePractice } from '@/practice/store';
import { difficulties, feelings, type Difficulty, type Feeling } from '@/practice/types';
import { strings } from '@/strings';
import { space } from '@/theme';
import { useDarkTop } from '@/theme/statusBar';
import { ThemeScope, useTheme } from '@/theme/ThemeProvider';
import { AnswerChoice, Arrive, Button, Candlelight, Chip, LoadingPage, NotHere, Overline, Screen, size, Text } from '@/ui';

/** Web preview only: the closing screens to prepare when the website is built. */
export function generateStaticParams() {
  return slugsForStaticPages('lessons');
}

/** Where the hand-offs lead, in place of this screen (Breathe opens its player of the moment: see `handOff`). */
const nextRoute = { sit: routes.sitPlay(SIT_TIMER, SIT_FOR_FIVE), write: routes.freePage({ prompt: 'after-practice' }) };

export default function LessonDoneScreen() {
  return (
    <ThemeScope scheme="dark">
      <LessonDone />
    </ThemeScope>
  );
}

function LessonDone() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const { color } = useTheme();
  const back = useBack(slug ? routes.lesson(slug) : routes.practice);
  const content = useContent((s) => s.content);
  const status = useContent((s) => s.status);
  const entries = useDays((s) => s.entries);
  const available = useAreas();
  const { sendsAnswers } = useOnline();
  useDarkTop(true);

  // When this screen closes (Done, a hand-off, back), what was waiting for the 3 seconds goes now.
  useEffect(() => () => sendNow(), []);

  // One name per opening of this screen: the record ignores a second write under the same name.
  const [opening] = useState(() => `${Date.now()}-${Math.random()}`);
  const [difficulty, setDifficulty] = useState<Difficulty>();
  const [feeling, setFeeling] = useState<Feeling>();

  const lesson = findLesson(content, slug);

  // Written as soon as the screen opens (or as soon as the lesson is known, on a first launch).
  // Nothing is written for a lesson that does not exist.
  useEffect(() => {
    if (!lesson) return;
    if (useDays.getState().add(lessonEntry(lesson, new Date()), opening)) success();
  }, [lesson, opening]);

  if (!lesson) {
    if (status === 'loading') return <LoadingPage />;
    return (
      <NotHere
        sentence={strings.lesson.gone}
        actionLabel={strings.lesson.toPractice}
        onAction={() => router.replace(routes.practice)}
      />
    );
  }

  const today = dayOf(new Date());
  // Counting today: this lesson lights today's candle, even before the record has drawn again.
  const days = streak([...entries, lessonEntry(lesson, new Date())], today);
  const next = nextStep('move', entries, today, available);
  // The one hand-off: a breath, a sitting or a line in the journal takes this screen's place.
  const handOff = () => {
    if (next === 'breathe') {
      const breath = breatheNow(content.breath ?? [], new Date());
      router.replace(breath ? routes.breathPlay(breath.slug, DEFAULT_LENGTH) : routes.breathe);
    } else if (next === 'write') router.replace(nextRoute.write);
    else if (next === 'sit') router.replace(nextRoute.sit);
  };
  const minutes = lesson.minutes;

  const choose = (d: Difficulty) => {
    tick(); // a light tick in the hand
    setDifficulty(d);
    usePractice.getState().answer(lesson.slug, d, feeling);
    sendSoon();
  };
  const feel = (f: Feeling) => {
    if (!difficulty) return;
    tick();
    const chosen = feeling === f ? undefined : f; // a second tap clears it
    setFeeling(chosen);
    usePractice.getState().answer(lesson.slug, difficulty, chosen);
    sendSoon(); // the 3 seconds start again: the feeling travels with the answer
  };

  return (
    <Screen
      backdrop={<Candlelight place="top" />}
      contentStyle={styles.page}
      footer={
        <>
          <Text variant="meta" color="text.muted" center style={styles.privacy}>
            {sendsAnswers ? strings.done.privacyOnline(content.site.teacherFirstName) : strings.done.privacy}
          </Text>
          {next ? (
            <Button kind="quiet" label={strings.done.next[next]} onPress={handOff} />
          ) : null}
          <Button label={strings.done.close} onPress={back} />
        </>
      }
    >
      <Arrive index={0} style={styles.header}>
        <View style={styles.streak}>
          <Flame size={size.icon.sm} strokeWidth={size.stroke.regular} color={color.area.move} />
          <Overline tone="area" area="move">
            {strings.week.streak(days)}
          </Overline>
        </View>
        <Text variant="display" center accessibilityRole="header">
          {strings.done.wellDone}
        </Text>
        <Text variant="quote" color="text.secondary" center>
          {strings.done.minutes(minutes, strings.done.words[minutes - 1])}
        </Text>
      </Arrive>

      <Arrive index={1} style={styles.answers}>
        <Text variant="title" accessibilityRole="header" style={styles.question}>
          {strings.done.howFelt}
        </Text>
        <View style={styles.choices} accessibilityRole="radiogroup" accessibilityLabel={strings.done.howFelt}>
          {difficulties.map((d) => (
            <AnswerChoice
              key={d}
              title={strings.done.difficulty[d].title}
              line={strings.done.difficulty[d].line}
              selected={difficulty === d}
              onPress={() => choose(d)}
            />
          ))}
        </View>
      </Arrive>

      {difficulty ? (
        <Arrive index={0} style={styles.feelings}>
          <Text variant="meta" color="text.muted">
            {strings.done.feelingTitle}
          </Text>
          <View style={styles.chips}>
            {feelings.map((f) => (
              <Chip key={f} look="soft" label={strings.done.feelings[f]} selected={feeling === f} onPress={() => feel(f)} />
            ))}
          </View>
        </Arrive>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  // The words start a little lower than on other pages, under the light (the mockup).
  page: { paddingTop: space.xxxl },
  header: { alignItems: 'center', gap: space.sm },
  streak: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  answers: { marginTop: space.xxxl, gap: space.sm },
  question: { marginBottom: space.xxs },
  choices: { gap: space.sm },
  feelings: { marginTop: space.xl, gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, paddingVertical: space.xxs },
  privacy: { marginBottom: space.xs },
});
