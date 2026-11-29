import { testContent } from '@/content/testContent';
import { sitEntry, type DayEntry } from '@/day/record';

import { choiceOf, closingLine, howOf, refOf, satOn, settleLine, sitNow, sittingsByOrder, summaryOf, titleOf, whyOf } from './words';

const sittings = testContent.meditations ?? [];
const on = (hour: number, minute = 30) => new Date(2026, 10, 29, hour, minute);

describe('sitNow', () => {
  it('offers the sitting suggested for the part of the day', () => {
    expect(sitNow(sittings, on(7))).toMatchObject({ kind: 'sitting', sitting: { slug: 'arriving' } });
    expect(sitNow(sittings, on(14))).toMatchObject({ kind: 'sitting', sitting: { slug: 'kindness' } });
  });

  it('offers the quiet timer when no sitting is suggested for that part of the day', () => {
    // Before sleep has no "suggest": it is never offered at 17:00.
    expect(sitNow(sittings, on(21))).toEqual({ kind: 'timer' });
  });

  it('follows the greeting’s hours: 11:59 is morning, 12:00 afternoon, 17:00 evening', () => {
    expect(sitNow(sittings, on(11, 59))).toMatchObject({ sitting: { slug: 'arriving' } });
    expect(sitNow(sittings, on(12, 0))).toMatchObject({ sitting: { slug: 'kindness' } });
    expect(sitNow(sittings, on(17, 0))).toEqual({ kind: 'timer' });
  });

  it('takes the first by order when two are suggested for the same time', () => {
    const both = sittings.map((s) => (s.slug === 'before-sleep' ? { ...s, suggest: ['morning'], order: 0 } : s));
    expect(sitNow(both, on(9))).toMatchObject({ sitting: { slug: 'before-sleep' } });
  });

  it('offers the timer when there is no sitting at all: Meditate is never empty', () => {
    expect(sitNow([], on(9))).toEqual({ kind: 'timer' });
  });

  it('sorts by order, then by slug', () => {
    expect(sittingsByOrder(sittings).map((s) => s.slug)).toEqual(['arriving', 'kindness', 'before-sleep']);
  });
});

describe('satOn', () => {
  it('knows a day with a sitting, and only a sitting', () => {
    const entries: DayEntry[] = [
      sitEntry('timer', 5, new Date(2026, 10, 28, 9)),
      { day: '2026-11-29', kind: 'breathe', ref: 'box', minutes: 3, at: '2026-11-29T08:00:00.000Z' },
    ];
    expect(satOn(entries, '2026-11-28')).toBe(true);
    expect(satOn(entries, '2026-11-29')).toBe(false);
  });
});

describe('the words of a sitting', () => {
  const kindness = choiceOf('kindness', sittings)!;
  const sleep = choiceOf('before-sleep', sittings)!;
  const timer = choiceOf('timer', sittings)!;

  it('finds the timer by its name, a sitting by its slug, and nothing for a sitting gone', () => {
    expect(timer).toEqual({ kind: 'timer' });
    expect(refOf(timer)).toBe('timer');
    expect(refOf(kindness)).toBe('kindness');
    expect(choiceOf('gone', sittings)).toBeUndefined();
    expect(choiceOf(undefined, sittings)).toBeUndefined();
  });

  it('names and sums it up', () => {
    expect(titleOf(timer)).toBe('A quiet timer');
    expect(summaryOf(timer)).toBe('A bell to begin, a bell to end.');
    expect(titleOf(kindness)).toBe('Kindness');
    expect(summaryOf(kindness)).toBe('About kindness.');
  });

  it('says the first words by what it is: the timer, sitting, or lying down', () => {
    expect(settleLine(timer)).toBe('Let your eyes close, or rest them low.');
    expect(settleLine(kindness)).toBe('Let your eyes rest low, near the screen. The words come slowly.');
    expect(settleLine(sleep)).toBe('Lie down where you can see the screen. The words come slowly.');
  });

  it('closes with the minutes sat', () => {
    expect(closingLine(timer, 5)).toBe('5 minutes of sitting');
    expect(closingLine(kindness, 8)).toBe('8 minutes of Kindness');
    expect(closingLine(timer, 1)).toBe('1 minute of sitting');
  });

  it('gives the timer its own "How to sit" and "Why this works", at promising evidence, with three sources', () => {
    expect(howOf(timer)).toHaveLength(3);
    expect(whyOf(timer).level).toBe('promising');
    expect(whyOf(timer).text).toHaveLength(2);
    expect(whyOf(timer).sources).toHaveLength(3);
    expect(howOf(kindness)).toEqual([{ type: 'paragraph', spans: [{ text: 'Sit.' }] }]);
    expect(whyOf(kindness).level).toBe('early');
  });
});
