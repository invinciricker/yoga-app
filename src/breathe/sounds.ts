/**
 * Which breath sound goes with a step (the owner, 7 Dec 2026). A step in or out has a long breath
 * sound that lasts the whole step and grows softer as it goes: "SSSssshhhiiii" in,
 * "SSSSssshhuuuuhhhh" out. One file for each whole second a step may last, so the sound always
 * ends with the step: assets/sounds/in-1.wav to in-12.wav and out-1.wav to out-12.wav, made by
 * `npm run sounds` (tools/sounds/). A hold has no sound. Pure, tested in sounds.test.ts.
 */
import type { BreathStep } from '../../shared/content-schema';

/** The lengths a step in or out may have, in seconds (the content check: whole numbers, 1 to 12). */
export const BREATH_SECONDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;
export type BreathSeconds = (typeof BREATH_SECONDS)[number];
export type BreathWay = 'in' | 'out';
export type BreathSoundName = `${BreathWay}-${BreathSeconds}`;

/** Every breath sound: in-1 to in-12, then out-1 to out-12. */
export const breathSoundNames: readonly BreathSoundName[] = (['in', 'out'] as const).flatMap((way) =>
  BREATH_SECONDS.map((seconds): BreathSoundName => `${way}-${seconds}`),
);

type SoundStep = Pick<BreathStep, 'do' | 'seconds'>;

/**
 * The sound of a step: its way and its length in whole seconds, or nothing for a hold. A length
 * the content check would refuse never reaches the pacer; if one did, it takes the nearest file.
 */
export function breathSoundOf(step: SoundStep): BreathSoundName | undefined {
  if (step.do === 'hold' || !Number.isFinite(step.seconds)) return undefined;
  const seconds = Math.min(12, Math.max(1, Math.round(step.seconds))) as BreathSeconds;
  return `${step.do}-${seconds}`;
}

/** The breath sounds a round needs, each once, in the order they first come. */
export function breathSoundsOf(steps: readonly SoundStep[]): BreathSoundName[] {
  const names: BreathSoundName[] = [];
  for (const step of steps) {
    const name = breathSoundOf(step);
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}

/**
 * Where to start a step's sound, in seconds, when the player reaches the step `intoMs` after it
 * began: from the start when it is only just beginning (a timer a little late must not cut the
 * hiss that opens the breath), else from where the step is (after a pause, or when Sound is
 * switched on in the middle of a breath).
 */
export function soundStartAt(intoMs: number): number {
  return intoMs < START_SLACK_MS ? 0 : intoMs / 1000;
}

/** A step reached this soon after it began plays its sound from the start. */
export const START_SLACK_MS = 250;
