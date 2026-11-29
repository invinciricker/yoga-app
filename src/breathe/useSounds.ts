/**
 * The breathing pacer's three sounds (docs/phases/phase-7.md, section 7): a tone at every step in, a
 * lower one at every step out, a bell at the start and the end. How sounds play: src/lib/useSounds.ts.
 */
import { usePlayerSounds, type PlayerSounds, type SoundName } from '@/lib/useSounds';

const BREATH_SOUNDS: readonly SoundName[] = ['in', 'out', 'bell'];

export type BreathSounds = PlayerSounds;

export function useBreathSounds(): BreathSounds {
  return usePlayerSounds(BREATH_SOUNDS);
}
