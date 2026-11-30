/**
 * The channels and the phone's permission (Phase 10). Nothing is ever asked at launch: only when the
 * person says yes, on Today's card or with a switch in You (switches.ts).
 *
 * Channels first, then the system question (Android 13 and later; Android 12 and earlier have no
 * question and simply allow). When the system will no longer ask, nothing is shown: You shows its
 * line about the phone's settings and "Open settings" instead.
 */
import { useContent } from '@/content/store';
import { strings } from '@/strings';

import { driver } from './driver';
import { useNotify } from './store';
import type { Permission } from './types';

function teacher(): string {
  return useContent.getState().content.site.teacherFirstName || strings.app.teacher;
}

/**
 * The channels: `nudge` always (made at every launch, before anything else), `maria` only while
 * news is on. Making one that exists only renames it (the teacher's name may change).
 */
export async function setUpChannels(): Promise<void> {
  const d = driver();
  await d.setChannel('nudge', strings.notify.nudgeChannel);
  if (useNotify.getState().news) await d.setChannel('maria', strings.notify.newsChannel(teacher()));
}

/** Reads the phone's answer again (launch, every return: the person may have changed the settings). */
export async function refreshPermission(): Promise<Permission> {
  const permission = await driver().permission();
  useNotify.setState({ permission });
  return permission;
}

/** Asks, if it can still be asked. "refused" also when the system will no longer ask. */
export async function askPermission(): Promise<'granted' | 'refused'> {
  await setUpChannels();
  const d = driver();
  const now = await d.permission();
  const answer = now.status === 'granted' || !now.canAskAgain ? now : await d.ask();
  useNotify.setState({ permission: answer });
  return answer.status === 'granted' ? 'granted' : 'refused';
}

/** "Open settings": this app's page in the phone's settings. */
export async function openPhoneSettings(): Promise<void> {
  try {
    await driver().openSettings();
  } catch {
    // Nothing more to do here: the line already says where the setting is.
  }
}
