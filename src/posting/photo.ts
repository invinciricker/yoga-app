/**
 * A photo from the teacher's phone (Phase 12): chosen with Android's own photo picker (no
 * permission to read the phone's photos is asked or needed, and the camera is blocked in
 * app.config.ts), then shrunk ON THE PHONE before it is sent: 1600 pixels on its long side at
 * most, as a JPEG under 1 MB. Re-drawing the photo also leaves its hidden details behind (the GPS
 * position, the phone's model); the server function removes any that remain.
 *
 * expo-image-picker and expo-image-manipulator both work in the web preview too (a file chooser
 * and a canvas), so Maria can post from a browser as well.
 */
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { LIMITS } from '../../supabase/functions/teacher-post/lib/contract.ts';

/** The long side of a photo as it is sent: plenty for a cover on any phone, light to send. */
export const PHOTO_SIDE = 1600;

export type PickedPhoto = { uri: string; jpeg: string; width: number; height: number };

/** The size a photo is drawn at: never bigger than PHOTO_SIDE on its long side, never enlarged. */
export function shrunkSize(width: number, height: number, side = PHOTO_SIDE): { width: number; height: number } {
  const long = Math.max(width, height);
  if (long <= side || long === 0) return { width, height };
  const scale = side / long;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** The bytes a base64 text holds. */
export const bytesOf = (base64: string) => Math.floor((base64.replace(/=+$/, '').length * 3) / 4);

/** Opens the phone's photo picker. "cancelled" when nothing was chosen; "failed" when it could not be read. */
export async function pickPhoto(): Promise<PickedPhoto | 'cancelled' | 'failed'> {
  try {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', quality: 1, exif: false, allowsMultipleSelection: false });
    const asset = result.canceled ? undefined : result.assets?.[0];
    if (!asset) return 'cancelled';
    return await shrinkPhoto(asset.uri, asset.width, asset.height);
  } catch {
    return 'failed';
  }
}

/** Draws the photo again, smaller, as a JPEG under the server's limit (lower quality if needed). */
export async function shrinkPhoto(uri: string, width: number, height: number): Promise<PickedPhoto | 'failed'> {
  const context = ImageManipulator.manipulate(uri);
  if (width > 0 && height > 0) {
    const size = shrunkSize(width, height);
    if (size.width !== width) context.resize({ width: size.width, height: size.height });
  } else {
    context.resize({ width: PHOTO_SIDE }); // a size the picker did not give: assume a big photo
  }
  const image = await context.renderAsync();
  for (const compress of [0.8, 0.65, 0.5]) {
    const saved = await image.saveAsync({ base64: true, compress, format: SaveFormat.JPEG });
    if (!saved.base64) return 'failed';
    if (bytesOf(saved.base64) <= LIMITS.photoBytes && Math.max(saved.width, saved.height) <= LIMITS.photoSide) {
      return { uri: saved.uri, jpeg: saved.base64, width: saved.width, height: saved.height };
    }
  }
  return 'failed';
}
