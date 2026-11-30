/**
 * "Delete my data", online (docs/phases/phase-9.md, section 5). From Phase 10, delete_my_data also
 * deletes this identity's notification addresses; src/notifications/ then registers the address
 * again, under a new identity, if news is still switched on.
 *
 * The phone is cleared at once by the page itself, as before. Then, in the background, if this
 * install ever made a student session: rpc('delete_my_data') with it, then the student signs out
 * (the next answer, if any, makes a new anonymous identity). If that cannot be done now (offline,
 * a timeout, the database asleep), the deletion is OWED: the student session is kept, it is
 * remembered (ywm:backend:v1), nothing is sent meanwhile, and it is finished at the next launch or
 * return to the foreground with a connection (Life.tsx).
 *
 * No student session: nothing to do online. The teacher sign-in is not the person's practice: it
 * stays signed in.
 */
import { sendSettled } from './answers';
import { driver } from './driver';
import { sendsAnswers, useBackend } from './state';
import { registrationSettled } from './tokens';

/** After the phone was cleared: delete online what this install sent, now or later. */
export async function deleteOnline(): Promise<void> {
  if (!sendsAnswers()) return; // never sent anything from here (no backend, or the web preview)
  // Owed first, and saved: nothing more is sent from now on, and an app closed before the end
  // still finishes it at its next launch. With no student session it is let go at once.
  await useBackend.getState().setOwed(true);
  await finishOwedDeletion();
}

let finishing: Promise<void> | null = null;

/** Finishes a deletion owed, if any. Quietly stays owed when the database cannot be reached. */
export function finishOwedDeletion(): Promise<void> {
  if (!useBackend.getState().deletionOwed) return Promise.resolve();
  finishing ??= (async () => {
    useBackend.setState({ deleting: true });
    try {
      // A send already on its way (even the very first sign-in) lands before the deletion, and so
      // does a notification address on its way (Phase 10).
      await sendSettled();
      await registrationSettled();
      if (!(await driver().student.stored())) {
        // Never sent anything, or the server no longer knew this identity: nothing to reach.
        await useBackend.getState().setOwed(false);
        return;
      }
      const outcome = await driver().student.deleteMyData();
      if (outcome === 'offline') return; // stays owed
      // Done, or refused by the database (which no retry would change): either way, stop waiting,
      // so that the answers to come are never held back for ever.
      await driver().student.signOut();
      await useBackend.getState().setOwed(false);
    } catch {
      // Stays owed: tried again at the next return to the foreground.
    } finally {
      useBackend.setState({ deleting: false });
      finishing = null;
    }
  })();
  return finishing;
}
