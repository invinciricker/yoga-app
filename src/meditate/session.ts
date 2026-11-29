/**
 * A sitting, as pure arithmetic (docs/phases/phase-8.md, section 4): the quiet timer and the guided
 * sittings share it. The player asks these functions what to show and what to sound; it never
 * counts time itself. Tested in session.test.ts with a fake clock ("Watch out for" 1, 2 and 4).
 *
 *   ONE CLOCK.    The player's clock (src/lib/clock.ts) runs ten seconds of "Settle in", then the
 *                 sitting, which lasts EXACTLY its minutes after the start bell: no rounds. A pause
 *                 stops the clock, so it never shortens the sitting, and nothing ever drifts.
 *   THE CUES.     The start bell, the halfway bell (the timer only, when chosen) and each line's
 *                 chime each have their moment on the clock. The player sounds the cues whose moment
 *                 lies between the last time it looked and now (`cuesBetween`), so each sounds once:
 *                 a pause and "Go on" never repeat one, and a timer that fires late never loses one.
 *   THE LINES.    A line shows from its moment until the next line, or for 30 seconds at most, so
 *                 long silences stay dark.
 *   THE RECORD.   A full minute of sitting (settling in not counted) is written; less is not.
 */
export { clockMs, frozenClock, pauseClock, resumeClock, startClock, type Clock } from '@/lib/clock';

/** "Settle in": this long before the start bell. */
export const SETTLE_MS = 10_000;
/** A line shows this long at most (until the next line, if it comes sooner). */
export const LINE_SHOWS_MS = 30_000;
/** At least this much sitting is written in the record of the day (and Stop leads to the closing screen). */
export const RECORD_FROM_MS = 60_000;
/** The timer's lengths, in minutes (docs/V2.md, "Decisions (29 Nov 2026)": the timer is not an exercise). */
export const TIMER_LENGTHS = [3, 5, 10, 15, 20] as const;
export type TimerLength = (typeof TIMER_LENGTHS)[number];
export const DEFAULT_TIMER_LENGTH: TimerLength = 5;
/** "Sit for five?" after a breath or a lesson, and Today's card: the timer for 5 minutes, whatever was chosen last. */
export const SIT_FOR_FIVE: TimerLength = 5;

// ---- How the player moves (section 4). Named here so that no screen carries a loose number.
/** The settle-in words fade out over this, once the bell has rung. */
export const SETTLE_FADE_MS = 2000;
/** Then the room dims: the aura falls to DIM_LIGHT of its light over DIM_MS. */
export const DIM_MS = 30_000;
export const DIM_LIGHT = 0.5;
/** A pause brings the light back over this. */
export const UNDIM_MS = 1000;
/** The aura drifts DRIFT_SCALE larger and back over DRIFT_MS (slower than any breath). */
export const DRIFT_MS = 20_000;
export const DRIFT_SCALE = 1.03;
/** A line fades in (and out) over this. */
export const LINE_FADE_MS = 1000;
/** At the end, the light comes back over END_LIGHT_MS, and the closing screen comes END_REST_MS after the bell. */
export const END_LIGHT_MS = 3000;
export const END_REST_MS = 5000;

/** A line as the player needs it: when, from the start bell, and its words. */
export type SitLine = { at: number; text: string };

export type SitPlan = {
  /** The sitting itself, after the start bell, in ms: exactly its minutes. */
  sittingMs: number;
  /** The whole session on the clock: settling in, then the sitting. */
  totalMs: number;
  /** When the halfway bell rings, on the clock; undefined without one. */
  halfwayMs: number | undefined;
  /** The lines, on the clock, in time order: only those inside the sitting. */
  lines: { atMs: number; text: string }[];
};

/**
 * The plan of a sitting of `minutes`: the timer (no lines; a halfway bell when chosen) or a guided
 * sitting (its lines, never a halfway bell).
 */
export function planOf({ minutes, lines = [], halfway = false }: { minutes: number; lines?: readonly SitLine[]; halfway?: boolean }): SitPlan {
  const sittingMs = minutes * 60_000;
  const totalMs = SETTLE_MS + sittingMs;
  return {
    sittingMs,
    totalMs,
    halfwayMs: halfway && lines.length === 0 ? SETTLE_MS + sittingMs / 2 : undefined,
    lines: [...lines]
      .filter((line) => line.at >= 0 && line.at * 1000 < sittingMs)
      .sort((a, b) => a.at - b.at)
      .map((line) => ({ atMs: SETTLE_MS + line.at * 1000, text: line.text })),
  };
}

/** Where a sitting is at one moment of its clock. */
export type SitMoment =
  | { phase: 'settle'; leftMs: number }
  | {
      phase: 'sit';
      /** The time sat since the start bell. */
      sitMs: number;
      /** How much of the sitting is left: 1 at the start bell, 0 at the end. */
      left: number;
      /** The line on screen, if any: its place in the plan, and its words. */
      line: { index: number; text: string } | undefined;
      /** The latest line whose moment has come, even once it has gone (so the stage can fade it out). */
      last: { index: number; text: string } | undefined;
    }
  | { phase: 'end' };

/** The last line whose moment has come, by its place in the plan; -1 before the first. */
function lastLineAt(plan: SitPlan, ms: number): number {
  let index = -1;
  for (let i = 0; i < plan.lines.length && plan.lines[i].atMs <= ms; i++) index = i;
  return index;
}

/** Where the sitting is when its clock shows `ms`. */
export function momentAt(plan: SitPlan, ms: number): SitMoment {
  if (ms < SETTLE_MS) return { phase: 'settle', leftMs: SETTLE_MS - ms };
  if (ms >= plan.totalMs) return { phase: 'end' };
  const sitMs = ms - SETTLE_MS;
  const index = lastLineAt(plan, ms);
  const showing = index >= 0 && ms < plan.lines[index].atMs + LINE_SHOWS_MS;
  const last = index >= 0 ? { index, text: plan.lines[index].text } : undefined;
  return { phase: 'sit', sitMs, left: 1 - sitMs / plan.sittingMs, line: showing ? last : undefined, last };
}

/**
 * The next moment of the clock at which something changes: the start bell, the halfway bell, a
 * line coming or going, or the end. Infinity once ended. The player sets one timer for it.
 */
export function nextChangeAt(plan: SitPlan, ms: number): number {
  if (ms < SETTLE_MS) return SETTLE_MS;
  if (ms >= plan.totalMs) return Infinity;
  const candidates = [plan.totalMs];
  if (plan.halfwayMs !== undefined && plan.halfwayMs > ms) candidates.push(plan.halfwayMs);
  const index = lastLineAt(plan, ms);
  const next = plan.lines[index + 1];
  if (next) candidates.push(next.atMs);
  if (index >= 0 && plan.lines[index].atMs + LINE_SHOWS_MS > ms) candidates.push(plan.lines[index].atMs + LINE_SHOWS_MS);
  return Math.min(...candidates);
}

/** Something to sound (and feel in the hand): a bell, or a line's chime. The end has its own moment. */
export type Cue = { kind: 'start' } | { kind: 'halfway' } | { kind: 'line'; index: number };

/** Every cue of a sitting, with its moment on the clock, in time order. */
export function cuesOf(plan: SitPlan): { atMs: number; cue: Cue }[] {
  const all: { atMs: number; cue: Cue }[] = [{ atMs: SETTLE_MS, cue: { kind: 'start' } }];
  if (plan.halfwayMs !== undefined) all.push({ atMs: plan.halfwayMs, cue: { kind: 'halfway' } });
  plan.lines.forEach((line, index) => all.push({ atMs: line.atMs, cue: { kind: 'line', index } }));
  return all.sort((a, b) => a.atMs - b.atMs);
}

/**
 * The cues whose moment lies after `fromMs` and up to `toMs` (both on the clock): what to sound now,
 * when the player last looked at `fromMs`. Each moment belongs to exactly one such span, so a cue
 * sounds once, however the clock is paused and resumed.
 */
export function cuesBetween(plan: SitPlan, fromMs: number, toMs: number): Cue[] {
  return cuesOf(plan)
    .filter(({ atMs }) => atMs > fromMs && atMs <= toMs)
    .map(({ cue }) => cue);
}

/** The whole minutes sat when the clock shows `ms` (settling in left out). The end counts all of them. */
export function minutesSat(plan: SitPlan, ms: number): number {
  const sat = Math.min(plan.sittingMs, Math.max(0, ms - SETTLE_MS));
  return Math.floor(sat / 60_000);
}

/** Is there enough to write in the record of the day: a full minute of sitting? */
export function worthRecording(ms: number): boolean {
  return ms - SETTLE_MS >= RECORD_FROM_MS;
}

/** The minutes left, rounded up, for "About 4 minutes left". */
export function minutesLeft(plan: SitPlan, ms: number): number {
  const left = plan.totalMs - Math.max(SETTLE_MS, Math.min(plan.totalMs, ms));
  return Math.ceil(left / 60_000);
}

/**
 * How bright the room is after `sitMs` of an unbroken sitting: full while the settle-in words fade,
 * then falling evenly to DIM_LIGHT over DIM_MS. For a still picture (&show= and the gallery); the
 * player itself animates it.
 */
export function lightAt(sitMs: number): number {
  const into = Math.min(1, Math.max(0, (sitMs - SETTLE_FADE_MS) / DIM_MS));
  return 1 - (1 - DIM_LIGHT) * into;
}
