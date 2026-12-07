/**
 * The breathing pacer's sounds: a long breath sound for every step in and out, as long as the step
 * (src/breathe/sounds.ts; the owner's ask of 7 Dec 2026, in place of Phase 7's two short tones), and
 * a bell at the start and the end (docs/phases/phase-7.md, section 7). Only the breath sounds the
 * exercise's round needs are prepared. How sounds play: src/lib/useSounds.ts.
 */
import { useState } from 'react';

import { usePlayerSounds, type PlayerSounds, type SoundName } from '@/lib/useSounds';

import { breathSoundsOf } from './sounds';
import type { Step } from './session';

export type BreathSounds = PlayerSounds;

/** `steps`: the round of the session, the same for its whole life (the plan's steps). */
export function useBreathSounds(steps: readonly Step[]): BreathSounds {
  // Worked out once: the players are made again whenever this list changes.
  const [names] = useState((): readonly SoundName[] => ['bell', ...breathSoundsOf(steps)]);
  return usePlayerSounds(names);
}
