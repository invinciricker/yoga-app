/**
 * The scene of the fake phone, from ?notify=… in the address (Life.tsx), in the preview app and the
 * web preview only. Words separated by commas:
 *   granted     not asked yet; the person will say yes (the default)
 *   refused     not asked yet; the person will say no
 *   blocked     already refused for good: the system will not ask again
 *   nofirebase  a build without Firebase ("Not in this build yet.")
 *   offline     no connection (no token can be had)
 *   on          already answered: the nudge and news on, allowed
 * For example /me?notify=on or /?notify=refused. Kept apart from Life.tsx so the tests can use it.
 */
import { fakeNotify, resetFakeNotify } from './fake';
import { DEFAULT_TIME } from './plan';
import { canUseFake, useNotify } from './store';

export type NotifyScene = { answer: 'granted' | 'denied'; blocked: boolean; firebase: boolean; online: boolean; on: boolean };

/** Reads ?notify=… : undefined unless it holds at least one known word. Pure. */
export function notifyScene(value: string | undefined): NotifyScene | undefined {
  const words = (value ?? '').split(',').map((w) => w.trim().toLowerCase()).filter(Boolean);
  const known = ['granted', 'refused', 'blocked', 'nofirebase', 'offline', 'on', 'fake'];
  if (words.length === 0 || !words.some((w) => known.includes(w))) return undefined;
  return {
    answer: words.includes('refused') ? 'denied' : 'granted',
    blocked: words.includes('blocked'),
    firebase: !words.includes('nofirebase'),
    online: !words.includes('offline'),
    on: words.includes('on'),
  };
}

/** Switches to the fake phone, in memory, with the scene asked for. Never in the public app. */
export function turnOnFakeNotify(scene: NotifyScene): void {
  if (!canUseFake) return;
  resetFakeNotify();
  fakeNotify.answer = scene.answer;
  fakeNotify.firebase = scene.firebase;
  fakeNotify.online = scene.online;
  if (scene.blocked) fakeNotify.permission = { status: 'denied', canAskAgain: false };
  if (scene.on && !scene.blocked) fakeNotify.permission = { status: 'granted', canAskAgain: true };
  useNotify.setState({
    fake: true,
    started: true,
    answered: scene.on,
    nudge: scene.on,
    time: DEFAULT_TIME,
    news: scene.on && scene.firebase,
    token: undefined,
    owed: false,
    forget: false,
    noFirebase: false,
    permission: { ...fakeNotify.permission },
  });
}
