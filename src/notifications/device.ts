/**
 * The real driver: the ONLY file of the app that imports expo-notifications
 * (src/notifications/imports.test.ts fails if another file does). Its twin device.web.ts is used by
 * the web preview, where none of this exists.
 *
 * Things worth knowing (docs/TECH.md, Phase 10):
 *   - A remote notification whose channel was deleted is NOT silenced on Android: Firebase, and
 *     expo-notifications, fall back to a "Miscellaneous" channel of their own. So switching news off
 *     also makes Firebase forget this phone (forget()): nothing more from the teacher can arrive.
 *   - getExpoPushTokenAsync() switches on the library's "automatic registration", which asks
 *     Firebase for the token again at every launch. forget() switches it off first, or the next
 *     launch would make a new token behind the person's back.
 *   - A build without google-services.json answers getDevicePushTokenAsync() with "Unable to get
 *     Firebase Messaging instance… googleServicesFile": that is "noFirebase", never "offline".
 */
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
// Imported by name: the lint's import checker cannot follow this enum through the namespace.
import { AndroidImportance } from 'expo-notifications';
import { Linking } from 'react-native';

import type { Arrival, NotifyDriver, Permission, TokenResult } from './types';

/** Not shown while the app is open: the person is already here (docs/phases/phase-10.md). */
const QUIET: Notifications.NotificationBehavior = {
  shouldShowBanner: false,
  shouldShowList: false,
  shouldPlaySound: false,
  shouldSetBadge: false,
};

function permissionOf(answer: Notifications.NotificationPermissionsStatus): Permission {
  const status = answer.status === 'granted' ? 'granted' : answer.status === 'denied' ? 'denied' : 'undetermined';
  return { status, canAskAgain: answer.canAskAgain };
}

/** True when an error says that Firebase is not part of this build (no google-services.json). */
export function isNoFirebase(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /googleServicesFile|FirebaseApp is not initialized|Firebase Messaging instance/i.test(message);
}

function arrivalOf(notification: Notifications.Notification): Arrival {
  const { identifier, content, trigger } = notification.request;
  const data = (content.data ?? {}) as Arrival['data'];
  const remote = typeof trigger === 'object' && trigger !== null && (trigger as { type?: unknown }).type === 'push';
  return { id: identifier, data, remote };
}

export const deviceDriver: NotifyDriver = {
  permission: async () => permissionOf(await Notifications.getPermissionsAsync()),

  ask: async () => permissionOf(await Notifications.requestPermissionsAsync()),

  setChannel: async (id, name) => {
    await Notifications.setNotificationChannelAsync(id, {
      name,
      // A sound and an icon in the status bar, never a banner over the screen; no dot on the icon.
      importance: AndroidImportance.DEFAULT,
      showBadge: false,
    });
  },

  deleteChannel: async (id) => {
    await Notifications.deleteNotificationChannelAsync(id);
  },

  scheduled: async () => (await Notifications.getAllScheduledNotificationsAsync()).map((n) => n.identifier),

  schedule: async (nudge, channel) => {
    await Notifications.scheduleNotificationAsync({
      identifier: nudge.id,
      content: { title: nudge.title, body: nudge.body, data: { kind: 'nudge' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: nudge.at, channelId: channel },
    });
  },

  cancel: async (id) => {
    await Notifications.cancelScheduledNotificationAsync(id);
  },

  pushToken: async (): Promise<TokenResult> => {
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
    try {
      const token = await Notifications.getExpoPushTokenAsync({ projectId });
      return { ok: true, token: token.data };
    } catch (error) {
      return { ok: false, why: isNoFirebase(error) ? 'noFirebase' : 'offline' };
    }
  },

  forget: async () => {
    try {
      // First: no more automatic token updates at launch (they would make a new token).
      await Notifications.setAutoServerRegistrationEnabledAsync(false);
    } catch {
      // Not available here: nothing was registered automatically either.
    }
    try {
      await Notifications.unregisterForNotificationsAsync();
      return true;
    } catch (error) {
      // No Firebase in this build: there is nothing to forget.
      return isNoFirebase(error);
    }
  },

  listen: ({ received, tapped }) => {
    Notifications.setNotificationHandler({
      handleNotification: async (notification) => {
        received(arrivalOf(notification));
        return QUIET;
      },
    });
    const taps = Notifications.addNotificationResponseReceivedListener((response) => tapped(arrivalOf(response.notification)));
    return () => {
      taps.remove();
      Notifications.setNotificationHandler(null);
    };
  },

  launchTap: () => {
    const response = Notifications.getLastNotificationResponse();
    if (!response) return undefined;
    Notifications.clearLastNotificationResponse();
    return arrivalOf(response.notification);
  },

  openSettings: async () => {
    await Linking.openSettings();
  },
};
