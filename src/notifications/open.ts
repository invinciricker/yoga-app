/**
 * What a tapped notification does (Phase 10), apart from moving between screens (Life.tsx does that
 * with the router). A tap that launched the app arrives here too, once the app is ready.
 */
import { dayOf } from '@/content/selectors';
import { useContent } from '@/content/store';
import { usePrefs } from '@/lib/prefs';

import { useNotify } from './store';
import { tapTarget, type TapData, type TapTarget } from './taps';

/** Waits for the content download on its way, or starts one, and waits for it. */
async function freshContent(): Promise<void> {
  const content = useContent.getState();
  if (!content.refreshing) {
    await content.refresh();
    return;
  }
  await new Promise<void>((resolve) => {
    const stop = useContent.subscribe((s) => {
      if (s.refreshing) return;
      stop();
      resolve();
    });
  });
}

/**
 * Where the tap leads. An item announced by news may be newer than the content saved on the phone
 * (the tap launched the app before the download): the content is fetched once, then asked again.
 * Still unknown: Home.
 */
export async function targetOf(data: TapData | undefined): Promise<Exclude<TapTarget, { to: 'unknown' }>> {
  const first = tapTarget(data, useContent.getState().content);
  if (first.to !== 'unknown') return first;
  try {
    await freshContent();
  } catch {
    // No connection: the content stays as it was.
  }
  const second = tapTarget(data, useContent.getState().content);
  return second.to === 'unknown' ? { to: 'home' } : second;
}

/** A nudge was tapped: Home opens at Today, without the billboard first (Home listens to toToday). */
export function openAtToday(now = new Date()): void {
  usePrefs.getState().setBillboardDay(dayOf(now));
  useNotify.setState((s) => ({ toToday: s.toToday + 1 }));
}
