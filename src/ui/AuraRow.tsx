/**
 * AuraRow: a breathing exercise (Phase 7) or a sitting (Phase 8) as one line of a list, beside
 * lessons (History): a small round aura (`tide` for Breathe, `iris` for Meditate), centred where a
 * lesson's thumbnail sits so the titles line up, the title, and one line ("3 min · Breathe"). The
 * draft chip on a draft. Called BreathRow until Phase 8.
 */
import { StyleSheet, View } from 'react-native';

import { space, type AuraName } from '@/theme';

import { Cover } from './Cover';
import { DraftChip } from './DraftChip';
import { PressableScale } from './PressableScale';
import { size } from './sizes';
import { Text } from './Text';

export type AuraRowProps = {
  aura: AuraName;
  title: string;
  /** "3 min · Breathe", "10 min · Meditate". */
  line: string;
  /** What the row shows, when it may be a draft: the draft chip appears under the line (preview app only). */
  item?: { draft?: boolean };
  onPress: () => void;
};

export function AuraRow({ aura, title, line, item, onPress }: AuraRowProps) {
  return (
    <PressableScale onPress={onPress} accessibilityLabel={`${title}, ${line}`} style={styles.row}>
      <View style={styles.discBox}>
        <Cover aura={aura} width={size.shelfDisc} height={size.shelfDisc} radius="pill" />
      </View>
      <View style={styles.words}>
        <Text variant="title" numberOfLines={2}>
          {title}
        </Text>
        <Text variant="meta" color="text.muted" tabular numberOfLines={1}>
          {line}
        </Text>
        {item ? <DraftChip item={item} style={styles.draft} /> : null}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: size.rowPad },
  discBox: { width: size.thumb, height: size.thumb, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, gap: space.xxs },
  draft: { marginTop: space.xxs },
});
