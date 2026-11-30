/**
 * The words the phone's notifications speak, shared by the real driver (device.ts, the only file that
 * imports expo-notifications) and the fake one (fake.ts, for the tests and the pictures).
 *
 * Everything that decides WHAT to plan or register and WHEN (nudges.ts, news.ts, asking.ts) sits
 * above the driver and is the same for both, so the rules are tested on the fake.
 */
import type { PlannedNudge } from './plan';
import type { TapData } from './taps';

/** The two channels. `maria` exists only while news is switched on. */
export type ChannelId = 'nudge' | 'maria';

/**
 * The phone's answer about notifications for this app.
 *   granted       allowed (Android 12 and earlier: always, unless switched off in the settings)
 *   undetermined  not asked yet (Android 13 and later)
 *   denied        refused, or switched off in the phone's settings
 * `canAskAgain` false: the system will not show its question again; only the settings can change it.
 */
export type Permission = { status: 'granted' | 'undetermined' | 'denied'; canAskAgain: boolean };

/** The Expo push token, or why not: Firebase is not in this build, or no connection now. */
export type TokenResult = { ok: true; token: string } | { ok: false; why: 'noFirebase' | 'offline' };

/** A notification that arrived, or was tapped. */
export type Arrival = { id: string; data: TapData; remote: boolean };

export type Listeners = {
  /** A notification arrived while the app is open (it is not shown). */
  received: (arrival: Arrival) => void;
  /** A notification was tapped (the app opens, or comes to the front). */
  tapped: (arrival: Arrival) => void;
};

export type NotifyDriver = {
  permission: () => Promise<Permission>;
  /** Shows the system question (Android 13 and later); elsewhere answers at once. */
  ask: () => Promise<Permission>;
  /** Makes a channel, or renames it (its importance is the phone's default: a sound, no banner). */
  setChannel: (id: ChannelId, name: string) => Promise<void>;
  deleteChannel: (id: ChannelId) => Promise<void>;
  /** The ids of the notifications planned on the phone. */
  scheduled: () => Promise<string[]>;
  schedule: (nudge: PlannedNudge, channel: ChannelId) => Promise<void>;
  cancel: (id: string) => Promise<void>;
  /** Asks Firebase and Expo's push service for this phone's notification address. */
  pushToken: () => Promise<TokenResult>;
  /**
   * The phone stops being reachable by news: no more automatic token updates, and Firebase forgets
   * its token. False when that could not be done now (no connection): try again later.
   */
  forget: () => Promise<boolean>;
  /** Listens for arrivals and taps; answers how to stop. Arrivals in the open app are never shown. */
  listen: (listeners: Listeners) => () => void;
  /** The tap that launched the app, once (then forgotten). */
  launchTap: () => Arrival | undefined;
  /** Opens this app's page in the phone's settings. */
  openSettings: () => Promise<void>;
};
