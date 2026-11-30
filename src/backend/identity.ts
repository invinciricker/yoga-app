/**
 * The anonymous identity of this install (the "student" session).
 *
 * Made only when there is a first answer to send, never at launch: someone who only reads never
 * becomes a row in the database. Never a second anonymous sign-in while a session exists, even one
 * that cannot be refreshed right now (no network): that would leave the first identity's answers
 * where "Delete my data" can no longer reach them.
 */
import { driver } from './driver';
import type { Outcome } from './types';

let making: Promise<Outcome> | null = null;

/** The student session, or a new anonymous one. "offline": not now, try again later. */
export function ensureStudent(): Promise<Outcome> {
  // Two calls at the same moment share one sign-in.
  making ??= (async () => {
    try {
      const now = await driver().student.session();
      if (now === 'yes') return 'ok';
      if (now === 'offline') return 'offline';
      return await driver().student.signInAnonymously();
    } finally {
      making = null;
    }
  })();
  return making;
}
