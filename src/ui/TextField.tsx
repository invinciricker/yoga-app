/**
 * TextField: a labelled box to type one line in (Phase 9: the teacher's email and password).
 * The label sits above the box and is its accessible name; the box looks like the search field.
 * `kind` sets the keyboard and the phone's help: "email" (email keyboard, no autocorrect, no
 * capitals) or "password" (hidden).
 */
import type { ComponentRef, Ref } from 'react';
import { Platform, StyleSheet, TextInput, View, type ReturnKeyTypeOptions } from 'react-native';

import { font, radius, space, type } from '@/theme';
import { makeStyles, useTheme } from '@/theme/ThemeProvider';

import { size } from './sizes';
import { Text } from './Text';

export type TextFieldProps = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  kind: 'email' | 'password';
  returnKeyType?: ReturnKeyTypeOptions;
  onSubmitEditing?: () => void;
  editable?: boolean;
  /** To move to this field from the one before ("Next" on the keyboard). */
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

export function TextField({ label, value, onChangeText, kind, returnKeyType, onSubmitEditing, editable = true, ref }: TextFieldProps) {
  const { color } = useTheme();
  const styles = useStyles();
  const help =
    kind === 'email'
      ? ({ keyboardType: 'email-address', autoComplete: 'email', textContentType: 'emailAddress', inputMode: 'email' } as const)
      : ({ secureTextEntry: true, autoComplete: 'current-password', textContentType: 'password' } as const);
  return (
    <View style={styles.field}>
      <Text variant="label" color="text.secondary">
        {label}
      </Text>
      <TextInput
        ref={ref}
        value={value}
        onChangeText={onChangeText}
        accessibilityLabel={label}
        selectionColor={color.accent.gold}
        cursorColor={color.accent.gold}
        autoCorrect={false}
        autoCapitalize="none"
        spellCheck={false}
        returnKeyType={returnKeyType}
        onSubmitEditing={onSubmitEditing}
        submitBehavior={returnKeyType === 'next' ? 'submit' : 'blurAndSubmit'}
        editable={editable}
        maxFontSizeMultiplier={size.fontScaleMax}
        style={styles.input}
        {...help}
      />
    </View>
  );
}

const useStyles = makeStyles((color) =>
  StyleSheet.create({
    field: { gap: space.xs },
    // The size of "title", in the regular weight: what is typed is not a heading.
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
