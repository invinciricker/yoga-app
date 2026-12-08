import { MAX_STEP_SECONDS } from '../../shared/content-schema';

import { testContent } from '@/content/testContent';

import { BREATH_SECONDS, breathSoundNames, breathSoundOf, breathSoundsOf, soundStartAt, START_SLACK_MS } from './sounds';

const exercises = testContent.breath ?? [];
const find = (slug: string) => exercises.find((e) => e.slug === slug)!;

describe('the breath sound of a step', () => {
  it('is the step’s way and its seconds; a hold has none', () => {
    expect(breathSoundOf({ do: 'in', seconds: 4 })).toBe('in-4');
    expect(breathSoundOf({ do: 'out', seconds: 6 })).toBe('out-6');
    expect(breathSoundOf({ do: 'in', seconds: 1 })).toBe('in-1');
    expect(breathSoundOf({ do: 'out', seconds: 12 })).toBe('out-12');
    expect(breathSoundOf({ do: 'hold', seconds: 4 })).toBeUndefined();
  });

  it('exists for every length the content check lets through, and only those', () => {
    expect(BREATH_SECONDS).toHaveLength(MAX_STEP_SECONDS);
    for (let seconds = 1; seconds <= MAX_STEP_SECONDS; seconds++) {
      expect(breathSoundNames).toContain(breathSoundOf({ do: 'in', seconds }));
      expect(breathSoundNames).toContain(breathSoundOf({ do: 'out', seconds }));
    }
    expect(breathSoundNames).toHaveLength(2 * MAX_STEP_SECONDS);
  });

  it('takes the nearest file for a length the check would refuse, and none for no length at all', () => {
    expect(breathSoundOf({ do: 'in', seconds: 0.4 })).toBe('in-1');
    expect(breathSoundOf({ do: 'out', seconds: 4.4 })).toBe('out-4');
    expect(breathSoundOf({ do: 'out', seconds: 20 })).toBe('out-12');
    expect(breathSoundOf({ do: 'in', seconds: Number.NaN })).toBeUndefined();
  });
});

describe('the breath sounds of a round', () => {
  it('lists each sound the round needs once, in order, and nothing for its holds', () => {
    expect(breathSoundsOf(find('long-exhale').steps)).toEqual(['in-4', 'out-6']);
    expect(breathSoundsOf(find('the-sigh').steps)).toEqual(['in-2', 'in-1', 'out-6']);
    expect(breathSoundsOf(find('box').steps)).toEqual(['in-4', 'out-4']);
  });

  it('covers every step in or out of every exercise', () => {
    expect(exercises.length).toBeGreaterThan(0);
    for (const exercise of exercises) {
      const names = breathSoundsOf(exercise.steps);
      for (const step of exercise.steps) {
        if (step.do !== 'hold') expect(names).toContain(`${step.do}-${step.seconds}`);
      }
    }
  });
});

describe('where a step’s sound starts', () => {
  it('from the top when the step is only just beginning, even with a timer a little late', () => {
    expect(soundStartAt(0)).toBe(0);
    expect(soundStartAt(4)).toBe(0);
    expect(soundStartAt(START_SLACK_MS - 1)).toBe(0);
  });

  it('from where the step is after a pause, or when Sound comes on mid-breath', () => {
    expect(soundStartAt(START_SLACK_MS)).toBe(START_SLACK_MS / 1000);
    expect(soundStartAt(2300)).toBe(2.3);
  });
});
