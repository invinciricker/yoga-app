/**
 * The web twin of device.ts: the web preview has no notifications at all (Today and You show none of
 * this there, unless the fake is switched on with ?notify=… to look at the screens). Every call
 * answers "nothing here" and nothing is ever asked of the browser.
 */
import type { NotifyDriver } from './types';

export function isNoFirebase(): boolean {
  return false;
}

export const deviceDriver: NotifyDriver = {
  permission: async () => ({ status: 'denied', canAskAgain: false }),
  ask: async () => ({ status: 'denied', canAskAgain: false }),
  setChannel: async () => {},
  deleteChannel: async () => {},
  scheduled: async () => [],
  schedule: async () => {},
  cancel: async () => {},
  pushToken: async () => ({ ok: false, why: 'noFirebase' }),
  forget: async () => true,
  listen: () => () => {},
  launchTap: () => undefined,
  openSettings: async () => {},
};
