/**
 * The sound files the players can play, bundled inside the app (assets/sounds/, made by
 * `npm run sounds`; how they play: useSounds.ts). Kept apart from the players so that a test can
 * check, without any audio, that every name has its file (soundFiles.test.ts).
 */
import type { BreathSoundName } from '@/breathe/sounds';

export type SoundName = 'bell' | 'chime' | BreathSoundName;

/** The files, bundled inside the app. */
// require(): Metro bundles the file and gives a number that stands for it. Each name needs its own
// written-out require, so the breath sounds are listed one by one (a test checks the list is whole).
export const soundFiles: Record<SoundName, number> = {
  bell: require('../../assets/sounds/bell.wav'),
  chime: require('../../assets/sounds/chime.wav'),
  'in-1': require('../../assets/sounds/in-1.wav'),
  'in-2': require('../../assets/sounds/in-2.wav'),
  'in-3': require('../../assets/sounds/in-3.wav'),
  'in-4': require('../../assets/sounds/in-4.wav'),
  'in-5': require('../../assets/sounds/in-5.wav'),
  'in-6': require('../../assets/sounds/in-6.wav'),
  'in-7': require('../../assets/sounds/in-7.wav'),
  'in-8': require('../../assets/sounds/in-8.wav'),
  'in-9': require('../../assets/sounds/in-9.wav'),
  'in-10': require('../../assets/sounds/in-10.wav'),
  'in-11': require('../../assets/sounds/in-11.wav'),
  'in-12': require('../../assets/sounds/in-12.wav'),
  'out-1': require('../../assets/sounds/out-1.wav'),
  'out-2': require('../../assets/sounds/out-2.wav'),
  'out-3': require('../../assets/sounds/out-3.wav'),
  'out-4': require('../../assets/sounds/out-4.wav'),
  'out-5': require('../../assets/sounds/out-5.wav'),
  'out-6': require('../../assets/sounds/out-6.wav'),
  'out-7': require('../../assets/sounds/out-7.wav'),
  'out-8': require('../../assets/sounds/out-8.wav'),
  'out-9': require('../../assets/sounds/out-9.wav'),
  'out-10': require('../../assets/sounds/out-10.wav'),
  'out-11': require('../../assets/sounds/out-11.wav'),
  'out-12': require('../../assets/sounds/out-12.wav'),
};
