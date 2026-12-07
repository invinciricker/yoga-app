/**
 * The photo of a form (Phase 12): choosing one from the phone (then shrinking it, which takes a
 * moment), taking it away, and what PhotoField shows.
 */
import { useState } from 'react';

import type { FormPhoto } from './forms';
import { pickPhoto } from './photo';

export function usePhoto(photo: FormPhoto, change: (next: (before: FormPhoto) => FormPhoto) => void) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const choose = async () => {
    setBusy(true);
    setFailed(false);
    const picked = await pickPhoto();
    setBusy(false);
    if (picked === 'cancelled') return;
    if (picked === 'failed') {
      setFailed(true);
      return;
    }
    // The description written for the photo before stays: it is often still right.
    change((before) => ({ state: 'picked', ...picked, alt: before.state === 'none' ? '' : before.alt }));
  };

  const remove = () => {
    setFailed(false);
    change(() => ({ state: 'none' }));
  };

  const shown = photo.state === 'picked' ? { uri: photo.uri } : photo.state === 'kept' ? { image: photo.image } : undefined;
  return { busy, failed, choose, remove, shown };
}
