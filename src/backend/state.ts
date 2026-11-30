/**
 * What the backend remembers on this phone (ywm:backend:v1), and whether it is switched on.
 *
 *   answersSince   the moment this code first ran here with answers going online. Answers given
 *                  before it were given under the words "Your answer stays on your phone", so they
 *                  are never sent, unless the person answers that lesson again.
 *   deletionOwed   "Delete my data" cleared the phone but could not reach the database yet: it is
 *                  finished at the next launch or return with a connection, and nothing is sent
 *                  meanwhile (deletion.ts).
 *
 * The fake backend (fake.ts) is switched on by ?backend=fake in the preview app and the web preview,
 * never in the public app. While it is on, nothing here is saved: it lives in memory only.
 */
import { Platform } from 'react-native';
import { create } from 'zustand';

import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '@/config';
import { readJson, storageKeys, writeJson } from '@/lib/storage';
import { isPreview } from '@/lib/variant';

/** The public app never uses the fake. */
export const canUseFake = isPreview || Platform.OS === 'web';

/** Both public values are set in src/config.ts. */
export const configured = SUPABASE_URL !== '' && SUPABASE_PUBLISHABLE_KEY !== '';

export type BackendMemory = { answersSince?: string; deletionOwed: boolean };

/** What was saved, read back. Anything broken is left out, never a crash. */
export function parseBackend(raw: unknown): BackendMemory {
  if (typeof raw !== 'object' || raw === null) return { deletionOwed: false };
  const r = raw as Record<string, unknown>;
  const since = typeof r.answersSince === 'string' && !Number.isNaN(Date.parse(r.answersSince)) ? r.answersSince : undefined;
  return { ...(since ? { answersSince: since } : null), deletionOwed: r.deletionOwed === true };
}

type BackendState = BackendMemory & {
  /** True once ywm:backend:v1 has been read (the splash screen waits for this). */
  started: boolean;
  /** The fake backend is on (preview app and web only). */
  fake: boolean;
  /** A deletion is being tried right now (You waits before saying it is owed). Never saved. */
  deleting: boolean;
  start: () => Promise<void>;
  setOwed: (owed: boolean) => Promise<void>;
};

export const useBackend = create<BackendState>((set, get) => {
  const save = async () => {
    if (get().fake) return;
    const { answersSince, deletionOwed } = get();
    await writeJson(storageKeys.backend, { answersSince, deletionOwed });
  };
  return {
    deletionOwed: false,
    started: false,
    fake: false,
    deleting: false,

    start: async () => {
      if (get().started) return;
      const saved = parseBackend(await readJson(storageKeys.backend));
      set({ ...saved, started: true });
      // The first launch with answers going online: from now on, answers are sent.
      if (!get().answersSince && sendsAnswers()) {
        set({ answersSince: new Date().toISOString() });
        await save();
      }
    },

    setOwed: async (owed) => {
      set({ deletionOwed: owed });
      await save();
    },
  };
});

/** Online features exist: the two values are set (or the fake is on). Otherwise the app is as in Phase 8. */
export function enabled(fake = useBackend.getState().fake): boolean {
  return fake || configured;
}

/**
 * This install sends its answers: online, and not the web preview (a mirror for looking at
 * screens). With the fake on, the web preview behaves like a phone, so its screens can be
 * checked: the fake keeps everything in memory, nothing leaves the browser.
 */
export function sendsAnswers(fake = useBackend.getState().fake): boolean {
  return enabled(fake) && (Platform.OS !== 'web' || fake);
}

/** For screens: the same two answers, drawn again when the fake is switched on. */
export function useOnline(): { enabled: boolean; sendsAnswers: boolean } {
  const fake = useBackend((s) => s.fake);
  return { enabled: enabled(fake), sendsAnswers: sendsAnswers(fake) };
}
