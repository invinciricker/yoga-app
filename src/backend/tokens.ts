/**
 * This phone's notification address in the database (Phase 10, docs/phases/phase-10.md, "News from
 * Maria"). Called by src/notifications/news.ts, which decides WHEN; this file only sends.
 *
 *   on   ensureStudent() (Phase 9's anonymous identity, made now if there is none), then
 *        rpc('register_push_token', { p_token, p_platform, p_enabled: true })
 *   off  the same call with p_enabled: false. With no identity on this phone there is nothing online
 *        to switch off, so no identity is ever made just to say "off".
 *
 * Outcomes as for the answers: "offline" (no answer, the database asleep) → the caller keeps it
 * owed and tries again quietly; "refused" → let go. Nothing is sent while a deletion is owed, and a
 * deletion waits for an address on its way (registrationSettled), so the two never cross.
 * The web preview never sends one (the fake aside): "ok", nothing to do.
 */
import { Platform } from 'react-native';

import { driver } from './driver';
import { ensureStudent } from './identity';
import { sendsAnswers, useBackend } from './state';
import type { Outcome } from './types';

let running: Promise<Outcome> | null = null;

/** Registers (or switches off) this phone's address. One at a time: a second call waits for the first. */
export async function registerPushToken(token: string, enabled: boolean): Promise<Outcome> {
  while (running) await running.catch(() => undefined);
  running = (async (): Promise<Outcome> => {
    if (!sendsAnswers()) return 'ok'; // no backend, or the web preview: nothing is ever sent from here
    if (useBackend.getState().deletionOwed) return 'offline'; // after the deletion, never before
    if (enabled) {
      const identity = await ensureStudent();
      if (identity !== 'ok') return identity;
    } else if (!(await driver().student.stored())) {
      return 'ok'; // no identity here: the database holds nothing of this phone to switch off
    }
    return driver().student.registerPushToken({
      p_token: token,
      p_platform: Platform.OS === 'ios' ? 'ios' : 'android',
      p_enabled: enabled,
    });
  })();
  try {
    return await running;
  } catch {
    return 'offline';
  } finally {
    running = null;
  }
}

/** Waits for an address on its way, if any (deletion.ts). */
export async function registrationSettled(): Promise<void> {
  while (running) await running.catch(() => undefined);
}
