/**
 * A sitting's two sounds (docs/phases/phase-8.md, sections 4 and 7): the bell (Phase 7's) at the
 * start, halfway (the timer, when chosen) and at the end, and the chime of each line of a guided
 * sitting. They always sound, at the media volume, mixed with the person's own audio: a sitting's
 * bells are its point, so there is no Sound switch. How sounds play: src/lib/useSounds.ts.
 */
import { usePlayerSounds, type PlayerSounds, type SoundName } from '@/lib/useSounds';

const SIT_SOUNDS: readonly SoundName[] = ['bell', 'chime'];

export function useSitSounds(): PlayerSounds {
  return usePlayerSounds(SIT_SOUNDS);
}
