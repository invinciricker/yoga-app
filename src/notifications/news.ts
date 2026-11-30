/**
 * News from the teacher (Phase 10): this phone's notification address, and what the database knows
 * of it. Only offered when the backend is set up, never on the web.
 *
 *   on       the `maria` channel, then the Expo push token (Firebase, then Expo's push service), then
 *            registerPushToken(token, true) in src/backend/ (Phase 9's anonymous identity, made now
 *            if there is none)
 *   off      the `maria` channel deleted; registerPushToken(token, false); then Firebase forgets this
 *            phone (device.ts says why deleting the channel alone does not silence it). The notify
 *            Action deletes switched-off addresses within a day.
 *   wake     at launch and every return, with news on: the token again, registered if it changed or
 *            a registration is owed. With news off: what is still owed of switching off.
 *
 * Outcomes as for Phase 9's answers: no connection, the database asleep, or a deletion owed → owed,
 * tried again quietly at the next launch or return; refused → let go. A token that cannot be had for
 * want of a connection is owed too, never "not in this build". A build without Firebase: the switch
 * goes back off, and You says "Not in this build yet." (noFirebase, this session only).
 */
import { registerPushToken } from '@/backend/tokens';
import { useContent } from '@/content/store';
import { strings } from '@/strings';

import { driver } from './driver';
import { newsOffered, useNotify } from './store';

function teacher(): string {
  return useContent.getState().content.site.teacherFirstName || strings.app.teacher;
}

/** Lets go of "owed" only if nothing new became owed while the request was on its way. */
function settle(owedCount: number): void {
  if (useNotify.getState().owedCount === owedCount) useNotify.getState().change({ owed: false });
}

async function syncOnce(): Promise<void> {
  if (!newsOffered()) return;
  const state = useNotify.getState();
  if (!state.started) return;
  const d = driver();

  if (!state.news) {
    // What is still owed of switching off: tell the database, then let Firebase forget this phone.
    if (state.owed) {
      const count = state.owedCount;
      const outcome = state.token ? await registerPushToken(state.token, false) : 'ok';
      if (outcome !== 'offline' && !useNotify.getState().news) settle(count);
    }
    if (useNotify.getState().forget && !useNotify.getState().news) {
      if (await d.forget()) useNotify.getState().change({ forget: false });
    }
    return;
  }

  // News on: the token again (Firebase may have made a new one).
  const result = await d.pushToken();
  if (!useNotify.getState().news) return; // switched off meanwhile: the next round does that
  if (!result.ok) {
    if (result.why === 'noFirebase') {
      // This build cannot receive news: the switch goes back off, with its line in You.
      await d.deleteChannel('maria');
      useNotify.setState({ noFirebase: true });
      useNotify.getState().change({ news: false, owed: useNotify.getState().token !== undefined });
    }
    return; // no connection: owed as it was, tried again at the next return
  }
  if (result.token !== useNotify.getState().token) useNotify.getState().change({ token: result.token, owed: true });
  const now = useNotify.getState();
  if (!now.owed || !now.token) return;
  const count = now.owedCount;
  const outcome = await registerPushToken(now.token, true);
  if (outcome !== 'offline' && useNotify.getState().news) settle(count);
}

let running: Promise<void> | null = null;
let again = false;

/** Brings the database up to date with this phone's address. Safe to call at any time; never throws. */
export function syncNews(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        await syncOnce();
      } while (again);
    } catch {
      // Never an error on screen: what is owed stays owed.
    } finally {
      running = null;
      again = false;
    }
  })();
  return running;
}

/** Switches news on (the permission is already granted). "noFirebase": this build cannot. */
export async function newsOn(): Promise<'on' | 'noFirebase'> {
  await driver().setChannel('maria', strings.notify.newsChannel(teacher()));
  useNotify.setState({ noFirebase: false });
  // Owed from now on: even an address the database already holds must hear "on" again.
  useNotify.getState().change({ news: true, forget: false, owed: true });
  await syncNews();
  return useNotify.getState().noFirebase ? 'noFirebase' : 'on';
}

/** Switches news off: nothing more from the teacher shows on this phone, even before the database knows. */
export async function newsOff(): Promise<void> {
  await driver().deleteChannel('maria');
  const { token } = useNotify.getState();
  useNotify.getState().change({ news: false, owed: token !== undefined, forget: true });
  await syncNews();
}

/**
 * After Delete my data (the page calls it at once): the database is about to lose this phone's
 * address with the answers, so a registration is owed when news is on. It is sent once the deletion
 * is done (Life.tsx listens), under a new random identity.
 */
export function owedAfterDeletion(): void {
  if (useNotify.getState().news) useNotify.getState().change({ owed: true });
}
