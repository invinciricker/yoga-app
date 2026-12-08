/**
 * FormField: one field of the teacher's forms (Phase 12). Its label above the box, a hint under it
 * and, when the field needs a look, one calm sentence in ember instead of the hint.
 *
 *   kind  text    one line, sentences (a title)
 *         long    grows with the writing, like a box of the Journal (a lesson's text)
 *         number  the number pad (minutes)
 *         url     no capitals, no corrections (a YouTube link, a website)
 *         phone   the phone pad
 *         email   the email keyboard
 *         time    "18:30" or "3:45": the ordinary keyboard, whose numbers page has ":"
 *
 * The label is the box's name for screen readers; the hint and the problem follow it.
 */
import { Platform, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { font, radius, space, type } from '@/theme';
import { makeStyles, useTheme } from '@/theme/ThemeProvider';

import { size } from './sizes';
import { Text } from './Text';
import { WritingField } from './WritingField';

export type FormFieldKind = 'text' | 'long' | 'number' | 'url' | 'phone' | 'email' | 'time';

export type FormFieldProps = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  kind?: FormFieldKind;
  /** A short line under the box. */
  hint?: string;
  /** Why the field cannot be sent yet: shown instead of the hint. */
  problem?: string;
  /** The most characters it takes. */
  maxLength?: number;
  /** For "long": the rows it starts at (it grows from there). */
  lines?: number;
  placeholder?: string;
};

/** The phone's help for each kind of one-line field. */
const help: Record<Exclude<FormFieldKind, 'long'>, TextInputProps> = {
  text: { autoCapitalize: 'sentences', autoCorrect: true },
  number: { keyboardType: 'number-pad', inputMode: 'numeric', autoCorrect: false },
  url: { keyboardType: 'url', inputMode: 'url', autoCapitalize: 'none', autoCorrect: false, spellCheck: false },
  phone: { keyboardType: 'phone-pad', inputMode: 'tel', autoComplete: 'tel', autoCorrect: false },
  email: { keyboardType: 'email-address', inputMode: 'email', autoComplete: 'email', autoCapitalize: 'none', autoCorrect: false, spellCheck: false },
  time: { autoCapitalize: 'none', autoCorrect: false, spellCheck: false },
};

export function FormField({ label, value, onChangeText, kind = 'text', hint, problem, maxLength, lines = size.formLines.text, placeholder }: FormFieldProps) {
  const { color } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.field}>
      <Text variant="label" color="text.secondary">
        {label}
      </Text>
      {kind === 'long' ? (
        <WritingField value={value} onChangeText={onChangeText} label={label} lines={lines} maxLength={maxLength} placeholder={placeholder} />
      ) : (
        <TextInput
          value={value}
          onChangeText={onChangeText}
          accessibilityLabel={label}
          accessibilityHint={problem ?? hint}
          placeholder={placeholder}
          placeholderTextColor={color.text.muted}
          selectionColor={color.accent.gold}
          cursorColor={color.accent.gold}
          maxLength={maxLength}
          maxFontSizeMultiplier={size.fontScaleMax}
          style={styles.input}
          {...help[kind]}
        />
      )}
      {/* Read out when a problem appears. */}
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

const useStyles = makeStyles((color) =>
  StyleSheet.create({
    field: { gap: space.xs },
    // As the teacher's sign-in fields (TextField): the size of "title", in the regular weight.
    input: {
      ...type.title,
      fontFamily: font.body,
      color: color.text.primary,
      minHeight: size.field,
      paddingVertical: 0,
      paddingHorizontal: space.md,
      borderRadius: radius.md,
      borderWidth: size.stroke.hairline,
      borderColor: color.border.strong,
      backgroundColor: color.bg.raised,
      // The web draws its own outline around a focused field; the hairline is enough.
      ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
    },
  }),
);
