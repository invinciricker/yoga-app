/**
 * The sitting's clock, its bells, its lines and its record (docs/phases/phase-8.md, "Watch out for"
 * 1, 2 and 4), with a fake clock: every time here is a number of milliseconds chosen by the test.
 * `simulate` runs the player's own loop (one timer for the next change, cues between two looks),
 * with timers that fire late and pauses at chosen moments, the way a phone would.
 */
import {
  clockMs,
  lightAt,
  cuesBetween,
  LINE_SHOWS_MS,
  minutesLeft,
  minutesSat,
  momentAt,
  nextChangeAt,
  pauseClock,
  planOf,
  resumeClock,
  SETTLE_MS,
  startClock,
  worthRecording,
  type Cue,
  type SitPlan,
} from './session';

/** The clock time of `ms` after the start bell. */
const sat = (ms: number) => SETTLE_MS + ms;
const S = 1000;
const MIN = 60 * S;

type Run = { heard: { cue: Cue; at: number }[]; endedAt: number; realMs: number; looks: number[] };

/**
 * The player's loop on a fake clock. Each timer fires `late` ms after it is due. A pause stops the
 * clock when it shows `at`, for `forMs` of real time; "Go on" then looks at once, as the player does.
 */
function simulate(plan: SitPlan, { late = 4, pauses = [] as { at: number; forMs: number }[] } = {}): Run {
  const start = 5_000_000; // a steady timer's own numbers: the start is wherever it is
  let real = start;
  let clock = startClock(real);
  let lastLook = 0;
  let wake = real;
  const queue = [...pauses].sort((a, b) => a.at - b.at);
  const heard: Run['heard'] = [];
  const looks: number[] = [];
  for (let guard = 0; guard < 10_000; guard++) {
    const pause = queue[0];
    if (pause && clockMs(clock, wake) > pause.at) {
      real += pause.at - clockMs(clock, real);
      clock = pauseClock(clock, real);
      real += pause.forMs;
      clock = resumeClock(clock, real);
      queue.shift();
      wake = real;
      continue;
    }
    real = wake;
    const ms = clockMs(clock, real);
    looks.push(ms);
    for (const cue of cuesBetween(plan, lastLook, ms)) heard.push({ cue, at: ms });
    lastLook = ms;
    if (momentAt(plan, ms).phase === 'end') return { heard, endedAt: ms, realMs: real - start, looks };
    wake = real + (nextChangeAt(plan, ms) - ms) + late;
  }
  throw new Error('The sitting never ended.');
}

const kinds = (run: Run) => run.heard.map(({ cue }) => (cue.kind === 'line' ? `line ${cue.index}` : cue.kind));

describe('the time of a sitting', () => {
  it('ends five minutes at exactly 300 seconds after the start bell; settling in is not counted', () => {
    const plan = planOf({ minutes: 5 });
    expect(plan.totalMs).toBe(SETTLE_MS + 300 * S);
    expect(momentAt(plan, sat(300 * S) - 1).phase).toBe('sit');
    expect(momentAt(plan, sat(300 * S)).phase).toBe('end');
    expect(momentAt(plan, SETTLE_MS - 1).phase).toBe('settle');
    expect(momentAt(plan, SETTLE_MS)).toMatchObject({ phase: 'sit', sitMs: 0, left: 1 });
    expect(nextChangeAt(plan, 0)).toBe(SETTLE_MS);
    const run = simulate(plan);
    expect(run.endedAt - plan.totalMs).toBeGreaterThanOrEqual(0);
    expect(run.endedAt - plan.totalMs).toBeLessThanOrEqual(4);
  });

  it('is not shortened by a pause of a minute', () => {
    const plan = planOf({ minutes: 5 });
    const run = simulate(plan, { pauses: [{ at: sat(2 * MIN), forMs: MIN }] });
    expect(run.endedAt - plan.totalMs).toBeLessThanOrEqual(4);
    // Five minutes of sitting, ten seconds of settling in, and the minute of the pause.
    expect(run.realMs - (plan.totalMs + MIN)).toBeLessThanOrEqual(4);
    expect(minutesSat(plan, run.endedAt)).toBe(5);
  });

  it('does not drift by even a second over twenty minutes, however late the timers fire', () => {
    const plan = planOf({ minutes: 20 });
    for (const late of [0, 4, 37, 250]) {
      const run = simulate(plan, { late, pauses: [{ at: sat(7 * MIN + 123), forMs: 45 * S }] });
      expect(run.endedAt - plan.totalMs).toBeGreaterThanOrEqual(0);
      expect(run.endedAt - plan.totalMs).toBeLessThanOrEqual(late);
    }
    expect(minutesSat(plan, plan.totalMs)).toBe(20);
  });

  it('wakes rarely: only for the bells, the lines and the end', () => {
    // The timer: settling in, the start bell, the end (and the first look).
    expect(simulate(planOf({ minutes: 20 })).looks).toHaveLength(3);
  });

  it('says the time left in whole minutes, rounded up', () => {
    const plan = planOf({ minutes: 5 });
    expect(minutesLeft(plan, 0)).toBe(5);
    expect(minutesLeft(plan, sat(30 * S))).toBe(5);
    expect(minutesLeft(plan, sat(60 * S + 1))).toBe(4);
    expect(minutesLeft(plan, sat(4 * MIN + 59 * S))).toBe(1);
    expect(minutesLeft(plan, plan.totalMs)).toBe(0);
  });
});

describe('the bells', () => {
  it('rings the start bell once, after the settling in', () => {
    expect(kinds(simulate(planOf({ minutes: 3 })))).toEqual(['start']);
  });

  it('rings the halfway bell once, at exactly 150 seconds of five minutes', () => {
    const plan = planOf({ minutes: 5, halfway: true });
    expect(plan.halfwayMs).toBe(sat(150 * S));
    const run = simulate(plan);
    expect(kinds(run)).toEqual(['start', 'halfway']);
    const halfway = run.heard[1].at;
    expect(halfway - sat(150 * S)).toBeGreaterThanOrEqual(0);
    expect(halfway - sat(150 * S)).toBeLessThanOrEqual(4);
    // Three minutes: at 90 seconds.
    expect(planOf({ minutes: 3, halfway: true }).halfwayMs).toBe(sat(90 * S));
  });

  it('rings the halfway bell once, even with a pause just before or just after it', () => {
    const plan = planOf({ minutes: 5, halfway: true });
    for (const at of [sat(150 * S) - 1, sat(150 * S), sat(150 * S) + 1, sat(150 * S) + 3]) {
      const run = simulate(plan, { pauses: [{ at, forMs: 20 * S }] });
      expect(kinds(run)).toEqual(['start', 'halfway']);
      // Never before its moment of the clock.
      expect(run.heard[1].at).toBeGreaterThanOrEqual(sat(150 * S));
    }
  });

  it('never rings a halfway bell for a guided sitting', () => {
    const plan = planOf({ minutes: 5, halfway: true, lines: [{ at: 5, text: 'Sit.' }] });
    expect(plan.halfwayMs).toBeUndefined();
    expect(kinds(simulate(plan))).toEqual(['start', 'line 0']);
  });
});

describe('the lines of a sitting', () => {
  const lines = [
    { at: 5, text: 'One.' },
    { at: 25, text: 'Two.' },
    { at: 90, text: 'Three.' },
  ];
  const plan = planOf({ minutes: 3, lines });

  it('shows each at its time, with one chime, once', () => {
    const run = simulate(plan);
    expect(kinds(run)).toEqual(['start', 'line 0', 'line 1', 'line 2']);
    const at = (i: number) => run.heard.find(({ cue }) => cue.kind === 'line' && cue.index === i)!.at;
    expect(at(0) - sat(5 * S)).toBeLessThanOrEqual(4);
    expect(at(2) - sat(90 * S)).toBeLessThanOrEqual(4);
    expect(momentAt(plan, sat(5 * S) - 1)).toMatchObject({ phase: 'sit', line: undefined });
    expect(momentAt(plan, sat(5 * S))).toMatchObject({ line: { index: 0, text: 'One.' } });
  });

  it('shows a line again after a pause in its middle, without a second chime', () => {
    const run = simulate(plan, { pauses: [{ at: sat(40 * S), forMs: 2 * MIN }] });
    expect(kinds(run)).toEqual(['start', 'line 0', 'line 1', 'line 2']);
    // Going on at 40 s: line 2 ("Two.", shown from 25 s) is on screen again.
    expect(momentAt(plan, sat(40 * S))).toMatchObject({ line: { index: 1, text: 'Two.' } });
  });

  it('takes a line away after 30 seconds, or when the next one comes', () => {
    // "One." (5 s) gives way to "Two." (25 s) before its 30 seconds are up.
    expect(momentAt(plan, sat(25 * S))).toMatchObject({ line: { index: 1 } });
    // "Two." goes at 55 s: a long silence stays dark until "Three." at 90 s.
    expect(momentAt(plan, sat(25 * S) + LINE_SHOWS_MS - 1)).toMatchObject({ line: { index: 1 } });
    expect(momentAt(plan, sat(25 * S) + LINE_SHOWS_MS)).toMatchObject({ line: undefined, last: { index: 1, text: 'Two.' } });
    expect(nextChangeAt(plan, sat(26 * S))).toBe(sat(55 * S));
    expect(nextChangeAt(plan, sat(55 * S))).toBe(sat(90 * S));
  });

  it('runs a sitting with no line the app can read, with its bells', () => {
    const empty = planOf({ minutes: 3, lines: [] });
    const run = simulate(empty);
    expect(kinds(run)).toEqual(['start']);
    expect(run.endedAt - empty.totalMs).toBeLessThanOrEqual(4);
  });

  it('leaves out a line outside the sitting', () => {
    const outside = planOf({ minutes: 3, lines: [{ at: 180, text: 'At the bell.' }, { at: -5, text: 'Before.' }, { at: 60, text: 'In.' }] });
    expect(outside.lines.map((l) => l.text)).toEqual(['In.']);
  });
});

describe('the record of a sitting', () => {
  const plan = planOf({ minutes: 10 });

  it('writes nothing for 59 seconds of sitting, one minute for 61', () => {
    expect(worthRecording(sat(59 * S))).toBe(false);
    expect(worthRecording(sat(61 * S))).toBe(true);
    expect(minutesSat(plan, sat(61 * S))).toBe(1);
    // Settling in never counts: a stop at 50 s of clock is nothing.
    expect(worthRecording(50 * S)).toBe(false);
  });

  it('counts a finished ten-minute timer as 10', () => {
    expect(worthRecording(plan.totalMs)).toBe(true);
    expect(minutesSat(plan, plan.totalMs)).toBe(10);
    expect(minutesSat(plan, plan.totalMs + 9 * S)).toBe(10);
  });
});

describe('the room dimming, for a still picture', () => {
  it('stays bright while the words fade, then falls evenly to half its light over 30 seconds', () => {
    expect(lightAt(0)).toBe(1);
    expect(lightAt(2 * S)).toBe(1);
    expect(lightAt(17 * S)).toBeCloseTo(0.75, 5);
    expect(lightAt(32 * S)).toBe(0.5);
    expect(lightAt(10 * MIN)).toBe(0.5);
  });
});
