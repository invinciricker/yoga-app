/**
 * What the notifications remember on this phone (ywm:notify:v1), and what they know for this session.
 *
 *   answered   the person answered Today's card ("Yes, please" or "Not now"): it never shows again
 *   nudge      the daily nudge is on
 *   time       its time, on the phone's clock (19:00 at first)
 *   news       news from the teacher is on
 *   token      the Expo push token last obtained (the phone's notification address)
 *   owed       the database must still hear { token, news } (offline, or after Delete my data)
 *   forget     news was switched off and Firebase must still forget this phone (offline then)
 *
 * Kept by "Delete my data": the settings stay (docs/phases/phase-10.md). With the fake on
 * (?notify=…, the tests, the gallery), nothing is saved: it lives in memory only.
 */
import { Platform } from 'react-native';
import { create } from 'zustand';

import { enabled as backendEnabled } from '@/backend/state';
import { readJson, storageKeys, writeJson } from '@/lib/storage';
import { isPreview } from '@/lib/variant';

import { DEFAULT_TIME, validTime, type NudgeTime } from './plan';
import type { Permission } from './types';

/** The public app never uses the fake. */
export const canUseFake = isPreview || Platform.OS === 'web';

export type NotifyMemory = {
  answered: boolean;
  nudge: boolean;
  time: NudgeTime;
  news: boolean;
  token?: string;
  owed: boolean;
  forget: boolean;
};

const EMPTY: NotifyMemory = { answered: false, nudge: false, time: DEFAULT_TIME, news: false, owed: false, forget: false };

/** What was saved, read back. Anything broken is left out, never a crash. */
export function parseNotify(raw: unknown): NotifyMemory {
  if (typeof raw !== 'object' || raw === null) return { ...EMPTY };
  const r = raw as Record<string, unknown>;
  const token = typeof r.token === 'string' && r.token.length >= 20 && r.token.length <= 200 ? r.token : undefined;
  return {
    answered: r.answered === true,
    nudge: r.nudge === true,
    time: validTime(r.time) ?? DEFAULT_TIME,
    news: r.news === true,
    ...(token ? { token } : null),
    owed: r.owed === true,
    forget: r.forget === true,
  };
}

type NotifyState = NotifyMemory & {
  /** True once ywm:notify:v1 has been read (the splash screen waits for this). */
  started: boolean;
  /** The fake phone is on (preview app and web only). */
  fake: boolean;
  /** The phone's answer, last read (at launch, at every return, after asking). Never saved. */
  permission?: Permission;
  /** This build has no Firebase: learnt when news was switched on. Never saved (a new build may have it). */
  noFirebase: boolean;
  /** Each tap on a nudge adds one: Home scrolls to Today when it changes. Never saved. */
  toToday: number;
  /** Each time a registration becomes owed, this grows (news.ts lets go of "owed" only if it did not). */
  owedCount: number;
  start: () => Promise<void>;
  /** Changes what is remembered, and saves it. */
  change: (partial: Partial<NotifyMemory>) => void;
};

export const useNotify = create<NotifyState>((set, get) => ({
  ...EMPTY,
  started: false,
  fake: false,
  noFirebase: false,
  toToday: 0,
  owedCount: 0,

  start: async () => {
    if (get().started) return;
    const saved = parseNotify(await readJson(storageKeys.notify));
    set({ ...saved, started: true });
  },

  change: (partial) => {
    set(partial.owed ? { ...partial, owedCount: get().owedCount + 1 } : partial);
    if (get().fake) return;
    const { answered, nudge, time, news, token, owed, forget } = get();
    void writeJson(storageKeys.notify, { answered, nudge, time, news, token, owed, forget });
  },
}));

/** Notifications exist here: on a phone, or with the fake (the web preview never has them). */
export function available(fake = useNotify.getState().fake): boolean {
  return Platform.OS !== 'web' || fake;
}

/** News from the teacher can be offered: notifications exist and the backend is set up. */
export function newsOffered(fake = useNotify.getState().fake): boolean {
  return available(fake) && backendEnabled();
}

/** For screens: the same two answers, drawn again when the fake is switched on. */
export function useNotifyOffered(): { available: boolean; news: boolean } {
  const fake = useNotify((s) => s.fake);
  return { available: available(fake), news: newsOffered(fake) };
}

/** The phone blocks this app's notifications (refused, or switched off in its settings). */
export function blocked(permission: Permission | undefined): boolean {
  return permission?.status === 'denied';
}
