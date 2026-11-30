/**
 * The fake phone: the same driver as device.ts, kept in memory. Used by the tests, the design
 * gallery, and by the web preview and the preview app when the address has ?notify=… (scene.ts).
 * Never in the public app. Nothing it holds leaves the phone or the browser.
 *
 * It behaves like Android where the app's rules depend on it: the system question is shown only while
 * it can still be asked; a channel deleted is gone; a token is the same until Firebase forgets it,
 * then a new one is made; no connection means no token.
 */
import type { PlannedNudge } from './plan';
import type { Arrival, ChannelId, Listeners, NotifyDriver, Permission } from './types';

export type FakeNotifyWorld = {
  permission: Permission;
  /** What the person answers when the system question shows. */
  answer: 'granted' | 'denied';
  /** Firebase is in this build. */
  firebase: boolean;
  online: boolean;
  channels: Map<ChannelId, string>;
  planned: Map<string, { nudge: PlannedNudge; channel: ChannelId }>;
  /** The token Firebase holds now (undefined: none made yet, or forgotten). */
  token?: string;
  /** How many tokens were ever made, so each new one differs. */
  tokensMade: number;
  /** How many times the system question was shown. */
  asked: number;
  /** Every call that matters, in order: "ask", "token", "forget"… */
  log: string[];
  listeners?: Listeners;
  launch?: Arrival;
  /** How many times the phone's settings were opened. */
  settingsOpened: number;
};

export const fakeNotify: FakeNotifyWorld = freshWorld();

function freshWorld(): FakeNotifyWorld {
  return {
    permission: { status: 'undetermined', canAskAgain: true },
    answer: 'granted',
    firebase: true,
    online: true,
    channels: new Map(),
    planned: new Map(),
    tokensMade: 0,
    asked: 0,
    log: [],
    settingsOpened: 0,
  };
}

/** Back to a phone that was never asked: online, Firebase in the build, nothing planned. */
export function resetFakeNotify(): void {
  Object.assign(fakeNotify, freshWorld());
  delete fakeNotify.token;
  delete fakeNotify.listeners;
  delete fakeNotify.launch;
}

/** An Expo push token, as Expo writes them. */
export function fakeToken(n: number): string {
  return `ExponentPushToken[fake-phone-${String(n).padStart(4, '0')}]`;
}

export const fakeDriver: NotifyDriver = {
  permission: async () => ({ ...fakeNotify.permission }),

  ask: async () => {
    if (fakeNotify.permission.status === 'undetermined' || (fakeNotify.permission.status === 'denied' && fakeNotify.permission.canAskAgain)) {
      fakeNotify.asked += 1;
      fakeNotify.log.push('ask');
      // Android asks twice at most: a second refusal is final.
      const second = fakeNotify.permission.status === 'denied';
      fakeNotify.permission =
        fakeNotify.answer === 'granted' ? { status: 'granted', canAskAgain: true } : { status: 'denied', canAskAgain: !second };
    }
    return { ...fakeNotify.permission };
  },

  setChannel: async (id, name) => {
    fakeNotify.channels.set(id, name);
  },

  deleteChannel: async (id) => {
    fakeNotify.channels.delete(id);
    fakeNotify.log.push(`delete channel ${id}`);
  },

  scheduled: async () => [...fakeNotify.planned.keys()],

  schedule: async (nudge, channel) => {
    fakeNotify.planned.set(nudge.id, { nudge, channel });
  },

  cancel: async (id) => {
    fakeNotify.planned.delete(id);
  },

  pushToken: async () => {
    fakeNotify.log.push('token');
    if (!fakeNotify.firebase) return { ok: false, why: 'noFirebase' };
    if (!fakeNotify.online) return { ok: false, why: 'offline' };
    if (!fakeNotify.token) {
      fakeNotify.tokensMade += 1;
      fakeNotify.token = fakeToken(fakeNotify.tokensMade);
    }
    return { ok: true, token: fakeNotify.token };
  },

  forget: async () => {
    fakeNotify.log.push('forget');
    if (!fakeNotify.firebase) return true;
    if (!fakeNotify.online) return false;
    delete fakeNotify.token;
    return true;
  },

  listen: (listeners) => {
    fakeNotify.listeners = listeners;
    return () => {
      if (fakeNotify.listeners === listeners) delete fakeNotify.listeners;
    };
  },

  launchTap: () => {
    const tap = fakeNotify.launch;
    delete fakeNotify.launch;
    return tap;
  },

  openSettings: async () => {
    fakeNotify.settingsOpened += 1;
  },
};
