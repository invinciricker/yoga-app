/**
 * Meditate's three settings (docs/phases/phase-8.md, section 3): the timer's length last chosen
 * (5 minutes at first), the Halfway bell (off at first) and Vibration (on at first, for the timer
 * and the sittings alike). Kept on the phone under ywm:sit:v1, read before the splash goes like the
 * app's other settings, and kept by "Delete my data" ("Your settings stay").
 */
import { create } from 'zustand';

import { readJson, storageKeys, writeJson } from '@/lib/storage';

import { DEFAULT_TIMER_LENGTH, TIMER_LENGTHS, type TimerLength } from './session';

export type SitSettings = { minutes: TimerLength; halfway: boolean; vibration: boolean };

export const defaultSitSettings: SitSettings = { minutes: DEFAULT_TIMER_LENGTH, halfway: false, vibration: true };

/** Is this one of the timer's five lengths? */
export const isTimerLength = (n: unknown): n is TimerLength => (TIMER_LENGTHS as readonly unknown[]).includes(n);

/** The saved settings, read back: anything missing or broken takes its first value. Never throws. */
export function parseSitSettings(raw: unknown): SitSettings {
  if (typeof raw !== 'object' || raw === null) return defaultSitSettings;
  const r = raw as Record<string, unknown>;
  return {
    minutes: isTimerLength(r.minutes) ? r.minutes : defaultSitSettings.minutes,
    halfway: typeof r.halfway === 'boolean' ? r.halfway : defaultSitSettings.halfway,
    vibration: typeof r.vibration === 'boolean' ? r.vibration : defaultSitSettings.vibration,
  };
}

type SitState = SitSettings & {
  /** True once the saved settings have been read (the splash screen waits for this). */
  started: boolean;
  start: () => Promise<void>;
  set: (change: Partial<SitSettings>) => void;
};

export const useSit = create<SitState>((set, get) => ({
  ...defaultSitSettings,
  started: false,

  start: async () => {
    if (get().started) return;
    set({ ...parseSitSettings(await readJson(storageKeys.sit)), started: true });
  },

  set: (change) => {
    set(change);
    const { minutes, halfway, vibration } = get();
    void writeJson(storageKeys.sit, { minutes, halfway, vibration });
  },
}));
