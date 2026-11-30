/**
 * The daily nudge on the phone (Phase 10). Nothing about it leaves the phone.
 *
 * replanNudges() makes the week again (plan.ts): at launch, at every return to the foreground, when
 * the switch or the time changes, when a candle is lit (today's is cancelled) and after Delete my
 * data (the candles are gone). Switched off: every planned nudge is cancelled. One round at a time;
 * a call during a round asks for one more round after it.
 *
 * Planned nudges are recognised by their id ("nudge-2026-12-01"): the gallery's "Nudge me in a
 * minute" ("try-nudge") is never cancelled by a new plan.
 */
import { dayOf } from '@/content/selectors';
import { useContent } from '@/content/store';
import { useDays } from '@/day/store';
import { strings } from '@/strings';

import { askPermission, setUpChannels } from './permission';
import { driver } from './driver';
import { NUDGE_PREFIX, nudgeWords, planNudges } from './plan';
import { available, useNotify } from './store';

/** The gallery's test nudge (preview app only). */
export const TRY_NUDGE_ID = 'try-nudge';
/** It comes this long after the button is pressed. */
export const TRY_AFTER_MS = 60_000;

function teacher(): string {
  return useContent.getState().content.site.teacherFirstName || strings.app.teacher;
}

/** Today has a candle: anything done today, in any area. */
export function litOn(entries: readonly { day: string }[], now: Date): boolean {
  const today = dayOf(now);
  return entries.some((e) => e.day === today);
}

async function planOnce(): Promise<void> {
  if (!available() || !useNotify.getState().started) return;
  const days = useDays.getState();
  // The person's own candles are needed: not before they are read, nor while sample progress shows.
  if (!days.started || days.sample) return;
  const { nudge, time } = useNotify.getState();
  const now = new Date();
  const want = nudge ? planNudges(now, time, litOn(days.entries, now), teacher()) : [];
  const keep = new Set(want.map((n) => n.id));
  const d = driver();
  for (const id of await d.scheduled()) {
    if (id.startsWith(NUDGE_PREFIX) && !keep.has(id)) await d.cancel(id);
  }
  // Planning a nudge again under its id replaces it (a new time, new words).
  for (const n of want) await d.schedule(n, 'nudge');
}

let running: Promise<void> | null = null;
let again = false;

/** Plans the week of nudges again (or cancels them all when the nudge is off). Never throws. */
export function replanNudges(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        await planOnce();
      } while (again);
    } catch {
      // Never an error on screen: the next launch or return plans again.
    } finally {
      running = null;
      again = false;
    }
  })();
  return running;
}

/**
 * The gallery's "Nudge me in a minute" (preview app only): one nudge with today's words, 60 seconds
 * from now, whatever the candles. Asks for the permission first if it can. Answers when it comes,
 * or "blocked" when the phone does not allow notifications.
 */
export async function tryNudge(now = new Date()): Promise<Date | 'blocked'> {
  await setUpChannels();
  if ((await askPermission()) !== 'granted') return 'blocked';
  const at = new Date(now.getTime() + TRY_AFTER_MS);
  await driver().schedule({ id: TRY_NUDGE_ID, at, ...nudgeWords(now.getDay(), teacher()) }, 'nudge');
  return at;
}
