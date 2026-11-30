/**
 * The daily nudge, planned (Phase 10). Pure: no phone, no clock of its own, so it is tested with
 * any day and any time zone (plan.test.ts).
 *
 * One notification per day, each at the chosen time on its own date, for the next seven days. Never
 * one repeating notification: a person who does not open the app for a week stops being nudged, on
 * purpose. Today's is left out when its time has passed or today already has a candle; the week then
 * starts tomorrow. Each day's time is worked out on the phone's own calendar, so a change of clocks
 * (summer time) keeps it at the chosen hour.
 *
 * Android may bring it a few minutes late (no exact alarms, on purpose): the words say "around".
 */
import { dayOf } from '@/content/selectors';
import { strings } from '@/strings';

/** The time of the nudge, on the phone's own clock. */
export type NudgeTime = { hour: number; minute: number };

/** 19:00 until the person chooses (docs/phases/phase-10.md). */
export const DEFAULT_TIME: NudgeTime = { hour: 19, minute: 0 };

/** How many nudges are planned ahead, one per day. */
export const PLAN_DAYS = 7;

/** One planned nudge. Its id is made from its day, so planning again never doubles one. */
export type PlannedNudge = { id: string; at: Date; title: string; body: string };

/** Every planned nudge's id starts with this ("nudge-2026-12-01"). */
export const NUDGE_PREFIX = 'nudge-';

/** The id of the nudge of a day ("2026-12-01" → "nudge-2026-12-01"). */
export function nudgeId(day: string): string {
  return `${NUDGE_PREFIX}${day}`;
}

/** The words of a day's nudge, by weekday (0 is Sunday). */
export function nudgeWords(weekday: number, teacher: string): { title: string; body: string } {
  const all = strings.notify.nudges(teacher);
  return all[((weekday % 7) + 7) % 7];
}

/** A time that makes sense (whole hours 0 to 23, minutes 0 to 59), else undefined. */
export function validTime(value: unknown): NudgeTime | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const { hour, minute } = value as Record<string, unknown>;
  if (!Number.isInteger(hour) || !Number.isInteger(minute)) return undefined;
  if ((hour as number) < 0 || (hour as number) > 23 || (minute as number) < 0 || (minute as number) > 59) return undefined;
  return { hour: hour as number, minute: minute as number };
}

/**
 * The week of nudges, from `now`.
 * @param litToday today already has a candle (anything done, in any area)
 * @param teacher  the teacher's first name (Saturday's words name her)
 */
export function planNudges(now: Date, time: NudgeTime, litToday: boolean, teacher: string): PlannedNudge[] {
  const plan: PlannedNudge[] = [];
  for (let offset = 0; plan.length < PLAN_DAYS; offset += 1) {
    // The phone's own calendar: the date moves by whole days, the clock stays at the chosen time,
    // whatever summer time does in between.
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, time.hour, time.minute, 0, 0);
    if (offset === 0 && (litToday || at.getTime() <= now.getTime())) continue;
    plan.push({ id: nudgeId(dayOf(at)), at, ...nudgeWords(at.getDay(), teacher) });
  }
  return plan;
}

/** The time written as the phone's language and region write it ("19:00", or "7:00 PM"). */
export function timeText(time: NudgeTime, locale?: string): string {
  const at = new Date(2026, 0, 1, time.hour, time.minute);
  try {
    return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(at);
  } catch {
    const two = (n: number) => String(n).padStart(2, '0');
    return `${two(time.hour)}:${two(time.minute)}`;
  }
}
