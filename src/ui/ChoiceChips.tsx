/**
 * ChoiceChips: a labelled row of chips to choose from (Phase 12: a lesson's level and focus, the
 * day of a class, the picture of a reason). One choice, or several (`multiple`). Like FormField, a
 * hint under the chips, or one calm sentence in ember when the choice needs a look.
 */
import { StyleSheet, View } from 'react-native';

import { space } from '@/theme';

import { Chip } from './Chip';
import { Text } from './Text';

export type ChoiceChipsProps<T extends string> = {
  label: string;
  options: readonly T[];
  /** The words on each chip. */
  labelOf: (option: T) => string;
  selected: readonly T[];
  onToggle: (option: T) => void;
  multiple?: boolean;
  hint?: string;
  problem?: string;
};

export function ChoiceChips<T extends string>({ label, options, labelOf, selected, onToggle, multiple = false, hint, problem }: ChoiceChipsProps<T>) {
  return (
    <View style={styles.field}>
      <Text variant="label" color="text.secondary">
        {label}
      </Text>
      <View style={styles.chips} accessibilityRole={multiple ? undefined : 'radiogroup'} accessibilityLabel={label}>
        {options.map((option) => (
          <Chip key={option} label={labelOf(option)} selected={selected.includes(option)} onPress={() => onToggle(option)} />
        ))}
      </View>
      <View accessibilityLiveRegion="polite" aria-live="polite">
        {problem ? (
          <Text variant="meta" color="support.ember">
            {problem}
          </Text>
        ) : hint ? (
          <Text variant="meta" color="text.muted">
            {hint}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: space.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, paddingVertical: space.xxs },
});
