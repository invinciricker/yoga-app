/**
 * "Why this works" (/sit-why/timer, /sit-why/kindness; docs/phases/phase-8.md, section 3): one tap
 * away from the timer's page or a sitting's, never on its surface (docs/V2.md, limit 5). How strong
 * the evidence is, in plain words exactly as for a breathing exercise ("Promising evidence. Some
 * good studies. More are needed."), what the research found, and the sources. The timer's words are
 * the app's own (src/strings.ts); a sitting's come with it. No health promise.
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { SIT_TIMER } from '../../shared/content-schema';

import { levelWords } from '@/breathe/words';
import { slugsForStaticPages } from '@/content/load';
import { useContent } from '@/content/store';
import { routes, useBack } from '@/lib/nav';
import { choiceOf, titleOf, whyOf } from '@/meditate/words';
import { strings } from '@/strings';
import { space } from '@/theme';
import { Arrive, Card, IconButton, LoadingPage, NotHere, Overline, RichText, Screen, SectionHeader, Text } from '@/ui';

/** Web preview only: the pages to prepare when the website is built (the timer, and each sitting). */
export function generateStaticParams() {
  return [{ slug: SIT_TIMER }, ...slugsForStaticPages('meditations')];
}

export default function SitWhyScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const back = useBack(slug ? routes.sit(slug) : routes.meditate);
  const content = useContent((s) => s.content);
  const status = useContent((s) => s.status);
  const choice = choiceOf(slug, content.meditations ?? []);

  if (!choice) {
    if (status === 'loading') return <LoadingPage />;
    return <NotHere sentence={strings.meditate.gone} actionLabel={strings.meditate.toMeditate} onAction={() => router.replace(routes.meditate)} />;
  }

  const why = whyOf(choice);
  const level = levelWords(why.level);

  return (
    <Screen contentStyle={styles.sections}>
      <Arrive index={0} style={styles.header}>
        <IconButton icon={ChevronLeft} accessibilityLabel={strings.common.back} onPress={back} />
        <View style={styles.titles}>
          <Overline tone="area" area="sit">
            {titleOf(choice)}
          </Overline>
          <Text variant="h1" accessibilityRole="header">
            {strings.meditate.why}
          </Text>
        </View>
      </Arrive>

      {level ? (
        <Arrive index={1}>
          <Card padding="xl" style={styles.card}>
            <Text variant="h3">{level.title}</Text>
            <Text variant="body" color="text.secondary">
              {level.line}
            </Text>
          </Card>
        </Arrive>
      ) : null}

      <Arrive index={2}>
        <RichText blocks={why.text} />
      </Arrive>

      {why.sources.length > 0 ? (
        <Arrive index={3} style={styles.sources}>
          <SectionHeader title={strings.meditate.sources} />
          {why.sources.map((source) => (
            <Text key={source} variant="meta" color="text.secondary">
              {source}
            </Text>
          ))}
        </Arrive>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  sections: { gap: space.xl },
  header: { gap: space.xl },
  titles: { gap: space.xs },
  card: { gap: space.xs },
  sources: { gap: space.sm, marginTop: space.sm },
});
