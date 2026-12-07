/**
 * PhotoField: the photo of a teacher's post (Phase 12). It shows the photo as it will be sent (or
 * the soft light of the aura when there is none), a button to choose one from the phone, one to
 * remove it, and, once there is a photo, the one line that describes it to people who cannot see it.
 *
 * It only draws: choosing and shrinking the photo is the screen's job (src/posting/photo.ts).
 */
import { Image } from 'expo-image';
import { ImagePlus } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import type { Image as ContentImage } from '../../shared/content-schema';

import { radius, space, type AuraName } from '@/theme';
import { makeStyles } from '@/theme/ThemeProvider';

import { Button } from './Button';
import { Cover } from './Cover';
import { FormField } from './FormField';
import { size } from './sizes';
import { Text } from './Text';

export type PhotoFieldProps = {
  label: string;
  /** What is shown: a photo the post already has, one just chosen (its address on the phone), or none. */
  photo: { image: ContentImage } | { uri: string } | undefined;
  aura: AuraName;
  /** Which part stays in view when the photo is cropped: the top for a portrait. */
  imagePosition?: 'center' | 'top';
  chooseLabel: string;
  changeLabel: string;
  removeLabel: string;
  onChoose: () => void;
  onRemove: () => void;
  /** While a chosen photo is being prepared. */
  busy?: boolean;
  busyLine?: string;
  /** Under the buttons when there is no photo, or why the last one failed. */
  line?: string;
  alt: { label: string; hint: string; value: string; onChangeText: (text: string) => void; problem?: string; maxLength: number };
};

export function PhotoField({
  label,
  photo,
  aura,
  imagePosition = 'center',
  chooseLabel,
  changeLabel,
  removeLabel,
  onChoose,
  onRemove,
  busy = false,
  busyLine,
  line,
  alt,
}: PhotoFieldProps) {
  const styles = useStyles();
  return (
    <View style={styles.block}>
      <Text variant="label" color="text.secondary">
        {label}
      </Text>
      {photo && 'uri' in photo ? (
        <View style={styles.picked}>
          <Image
            source={{ uri: photo.uri }}
            contentFit="cover"
            contentPosition={imagePosition}
            style={StyleSheet.absoluteFill}
            accessible={alt.value.trim() !== ''}
            accessibilityLabel={alt.value}
            alt={alt.value}
          />
        </View>
      ) : (
        <Cover aura={aura} image={photo?.image} height={size.formPhoto} imagePosition={imagePosition} />
      )}
      <View style={styles.buttons}>
        <Button kind="ghost" small icon={ImagePlus} label={photo ? changeLabel : chooseLabel} onPress={onChoose} disabled={busy} />
        {photo && !busy ? <Button kind="quiet" small label={removeLabel} onPress={onRemove} /> : null}
      </View>
      <View accessibilityLiveRegion="polite" aria-live="polite">
        {busy && busyLine ? (
          <Text variant="meta" color="text.muted">
            {busyLine}
          </Text>
        ) : line ? (
          <Text variant="meta" color="text.muted">
            {line}
          </Text>
        ) : null}
      </View>
      {photo ? (
        <FormField
          label={alt.label}
          hint={alt.hint}
          value={alt.value}
          onChangeText={alt.onChangeText}
          problem={alt.problem}
          maxLength={alt.maxLength}
        />
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((color) =>
  StyleSheet.create({
    block: { gap: space.sm },
    // A chosen photo, as tall as the cover beside it would be, with a cover's corners.
    picked: { height: size.formPhoto, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: color.bg.raised },
    buttons: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  }),
);
