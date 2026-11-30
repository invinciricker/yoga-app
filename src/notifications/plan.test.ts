/**
 * The daily nudge's plan ("Watch out for" 2, docs/phases/phase-10.md): a candle lit before the time
 * cancels today's; a time already past today starts tomorrow; changing the time moves all seven; the
 * clocks changing in Paris keep it at the chosen hour; Nairobi has no change of clocks.
 *
 * Jest gives each test file its own copy of the environment, so a time zone set here would never
 * reach the clock. The cases that depend on the zone are run in a child process started with the
 * phone's time zone (TZ), through tsx, exactly as the phone would run them.
 */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

import { DEFAULT_TIME, nudgeId, nudgeWords, PLAN_DAYS, planNudges, timeText, validTime, type NudgeTime } from './plan';

const root = join(__dirname, '..', '..');
const tsx = join(root, 'node_modules', '.bin', 'tsx');
const HOUR = 60 * 60 * 1000;

/** One case: "now" as the phone's local date and time [year, month 1-12, day, hour, minute]. */
type Case = { now: [number, number, number, number, number]; time: NudgeTime; lit: boolean };
/** What came back for one nudge: its id, its local day and time ("2026-03-28 19:00"), and its moment. */
type Out = { id: string; local: string; ms: number };

/** Plans every case in a child process whose clock is in `zone`. */
function planIn(zone: string, cases: Case[]): Out[][] {
  const code = `
    import { planNudges } from './src/notifications/plan';
    const cases = ${JSON.stringify(cases)};
    const two = (n: number) => String(n).padStart(2, '0');
    const local = (d: Date) => d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()) + ' ' + two(d.getHours()) + ':' + two(d.getMinutes());
    const out = cases.map((c) => planNudges(new Date(c.now[0], c.now[1] - 1, c.now[2], c.now[3], c.now[4]), c.time, c.lit, 'Maria')
      .map((n) => ({ id: n.id, local: local(n.at), ms: n.at.getTime() })));
    process.stdout.write(JSON.stringify(out));`;
  const text = execFileSync(tsx, ['-e', code], { cwd: root, env: { ...process.env, TZ: zone }, encoding: 'utf8' });
  return JSON.parse(text) as Out[][];
}

const gaps = (plan: Out[]) => plan.slice(1).map((n, i) => (n.ms - plan[i].ms) / HOUR);
const at19 = DEFAULT_TIME;

describe('in Paris', () => {
  // Tuesday 1 December 09:30, 19:05, 19:00, 18:59; the weeks of both changes of clocks; an early time.
  let r: Out[][];
  beforeAll(() => {
    r = planIn('Europe/Paris', [
      { now: [2026, 12, 1, 9, 30], time: at19, lit: false },
      { now: [2026, 12, 1, 9, 30], time: at19, lit: true },
      { now: [2026, 12, 1, 19, 5], time: at19, lit: false },
      { now: [2026, 12, 1, 19, 0], time: at19, lit: false },
      { now: [2026, 12, 1, 18, 59], time: at19, lit: false },
      { now: [2026, 12, 1, 6, 0], time: at19, lit: false },
      { now: [2026, 12, 1, 6, 0], time: { hour: 7, minute: 15 }, lit: false },
      { now: [2026, 3, 26, 8, 0], time: at19, lit: false },
      { now: [2026, 10, 22, 8, 0], time: at19, lit: false },
      { now: [2026, 10, 24, 8, 0], time: { hour: 6, minute: 30 }, lit: false },
    ]);
  }, 30_000);

  it('plans seven, one per day, each at the chosen time; today first when its time is still to come', () => {
    expect(r[0]).toHaveLength(PLAN_DAYS);
    expect(r[0].map((n) => n.local)).toEqual([
      '2026-12-01 19:00',
      '2026-12-02 19:00',
      '2026-12-03 19:00',
      '2026-12-04 19:00',
      '2026-12-05 19:00',
      '2026-12-06 19:00',
      '2026-12-07 19:00',
    ]);
    expect(r[0].map((n) => n.id)).toEqual([
      'nudge-2026-12-01',
      'nudge-2026-12-02',
      'nudge-2026-12-03',
      'nudge-2026-12-04',
      'nudge-2026-12-05',
      'nudge-2026-12-06',
      'nudge-2026-12-07',
    ]);
  });

  it('a candle lit before the time leaves today out: the week starts tomorrow', () => {
    expect(r[1]).toHaveLength(PLAN_DAYS);
    expect(r[1][0].id).toBe('nudge-2026-12-02');
    expect(r[1].at(-1)?.id).toBe('nudge-2026-12-08');
  });

  it('a time already past today starts tomorrow (the chosen minute itself counts as past)', () => {
    expect(r[2][0].id).toBe('nudge-2026-12-02');
    expect(r[3][0].id).toBe('nudge-2026-12-02');
    expect(r[4][0].id).toBe('nudge-2026-12-01');
  });

  it('changing the time moves all seven, and keeps their ids (planning again replaces, never doubles)', () => {
    expect(r[6].map((n) => n.id)).toEqual(r[5].map((n) => n.id));
    expect(r[6].every((n) => n.local.endsWith(' 07:15'))).toBe(true);
    expect(r[5].every((n) => n.local.endsWith(' 19:00'))).toBe(true);
  });

  it('across the change of clocks in March (29 March 2026), every nudge stays at 19:00', () => {
    expect(r[7].map((n) => n.local)).toEqual([
      '2026-03-26 19:00',
      '2026-03-27 19:00',
      '2026-03-28 19:00',
      '2026-03-29 19:00',
      '2026-03-30 19:00',
      '2026-03-31 19:00',
      '2026-04-01 19:00',
    ]);
    // The night of the change is an hour shorter: 23 hours between Saturday's and Sunday's.
    expect(gaps(r[7])).toEqual([24, 24, 23, 24, 24, 24]);
  });

  it('across the change of clocks in October (25 October 2026), every nudge stays at 19:00', () => {
    expect(r[8].every((n) => n.local.endsWith(' 19:00'))).toBe(true);
    expect(gaps(r[8])).toEqual([24, 24, 25, 24, 24, 24]);
  });

  it('an early time on the night of the change still lands on its day', () => {
    expect(r[9].slice(0, 3).map((n) => n.local)).toEqual(['2026-10-25 06:30', '2026-10-26 06:30', '2026-10-27 06:30']);
  });
});

describe('in Nairobi (no change of clocks)', () => {
  let r: Out[][];
  beforeAll(() => {
    r = planIn('Africa/Nairobi', [
      { now: [2026, 3, 26, 8, 0], time: at19, lit: false },
      { now: [2026, 10, 22, 8, 0], time: at19, lit: false },
      { now: [2026, 12, 29, 20, 0], time: { hour: 8, minute: 0 }, lit: false },
    ]);
  }, 30_000);

  it('every gap is 24 hours, all year, each at 19:00', () => {
    for (const plan of [r[0], r[1]]) {
      expect(plan.every((n) => n.local.endsWith(' 19:00'))).toBe(true);
      expect(gaps(plan)).toEqual([24, 24, 24, 24, 24, 24]);
    }
  });

  it('across the end of a month and of the year', () => {
    expect(r[2].map((n) => n.id)).toEqual([
      'nudge-2026-12-30',
      'nudge-2026-12-31',
      'nudge-2027-01-01',
      'nudge-2027-01-02',
      'nudge-2027-01-03',
      'nudge-2027-01-04',
      'nudge-2027-01-05',
    ]);
  });
});

describe('the words', () => {
  it('one pair a weekday, Sunday first; Saturday names the teacher', () => {
    expect(nudgeWords(1, 'Maria')).toEqual({
      title: 'A small practice?',
      body: 'A lesson, a breath, a few quiet minutes. Whatever fits today.',
    });
    expect(nudgeWords(0, 'Maria').title).toBe('A quiet minute');
    expect(nudgeWords(6, 'Ana').body).toBe('A short lesson from Ana is waiting.');
    expect(new Set([0, 1, 2, 3, 4, 5, 6].map((d) => nudgeWords(d, 'Maria').title)).size).toBe(7);
  });

  it('each planned nudge carries its own weekday’s words, with no exclamation mark and no streak', () => {
    const plan = planNudges(new Date(2026, 11, 1, 9, 30), DEFAULT_TIME, false, 'Maria');
    expect(plan[0].title).toBe('Three minutes is enough'); // a Tuesday
    for (const n of plan) {
      expect(`${n.title} ${n.body}`).not.toMatch(/!|streak|in a row|missed/i);
    }
  });

  it('nudgeId, validTime and timeText', () => {
    expect(nudgeId('2026-12-01')).toBe('nudge-2026-12-01');
    expect(validTime({ hour: 7, minute: 5 })).toEqual({ hour: 7, minute: 5 });
    expect(validTime({ hour: 24, minute: 0 })).toBeUndefined();
    expect(validTime({ hour: 7.5, minute: 0 })).toBeUndefined();
    expect(validTime('19:00')).toBeUndefined();
    expect(timeText({ hour: 19, minute: 0 }, 'en-GB')).toBe('19:00');
    expect(timeText({ hour: 19, minute: 0 }, 'en-US')).toMatch(/^7:00\sPM$/);
  });
});
