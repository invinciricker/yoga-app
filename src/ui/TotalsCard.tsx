/**
 * TotalsCard: one lesson in "How lessons felt" (Phase 9, docs/DESIGN.md "Maria's totals").
 *
 *   Evening wind-down                                     (title)
 *   8 answers                                             (meta, muted)
 *   [==sage==|=========gold=========|=ember=]             (the bar in three; a part with 0 is not drawn)
 *   2 too gentle · 5 just right · 1 too much              (meta: the bar is never the only way to read it)
 *   Calmer 3 · Tired 1                                    (meta, only when a feeling was chosen)
 *
 * The bar is a picture of the line under it, so screen readers skip it and read the line.
 */
import { StyleSheet, View } from 'react-native';

import { strings } from '@/strings';
import { radius, space } from '@/theme';
import { makeStyles } from '@/theme/ThemeProvider';

import { Card } from './Card';
import { size } from './sizes';
import { Text } from './Text';

export type TotalsCardProps = {
  title: string;
  gentle: number;
  right: number;
  much: number;
  /** The feelings chosen, on one line ("Calmer 3 · Tired 1"); none when no feeling was chosen. */
  feelings?: string;
};

export function TotalsCard({ title, gentle, right, much, feelings }: TotalsCardProps) {
  const styles = useStyles();
  const total = gentle + right + much;
  const parts = [
    { key: 'gentle', count: gentle, style: styles.gentle },
    { key: 'right', count: right, style: styles.right },
    { key: 'much', count: much, style: styles.much },
  ].filter((p) => p.count > 0);
  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <Text variant="title">{title}</Text>
        <Text variant="meta" color="text.muted" tabular>
          {strings.teacher.answers(total)}
        </Text>
      </View>
      <View style={styles.bar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {parts.map((p) => (
          <View key={p.key} style={[styles.part, p.style, { flexGrow: p.count }]} />
        ))}
      </View>
      <View style={styles.lines}>
        <Text variant="meta" color="text.secondary" tabular>
          {strings.teacher.counts(gentle, right, much)}
        </Text>
        {feelings ? (
          <Text variant="meta" color="text.muted" tabular>
            {feelings}
          </Text>
        ) : null}
      </View>
    </Card>
  );
}

const useStyles = makeStyles((color) =>
  StyleSheet.create({
    card: { gap: space.sm },
    head: { gap: space.xxs },
    bar: { flexDirection: 'row', height: size.totalsBar, gap: size.totalsGap, borderRadius: radius.pill, overflow: 'hidden' },
    part: { flexBasis: 0, height: '100%' },
    gentle: { backgroundColor: color.support.sage },
    right: { backgroundColor: color.accent.gold },
    much: { backgroundColor: color.support.ember },
    lines: { gap: space.xxs },
  }),
);
