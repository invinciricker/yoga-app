/**
 * The practice store, with the phone's storage replaced by a fake that can refuse to save.
 */
import { readJson, removeKey, writeJson } from '@/lib/storage';

import { usePractice } from './store';

jest.mock('@/lib/storage', () => ({
  storageKeys: { practice: 'ywm:practice:v1' },
  readJson: jest.fn(),
  writeJson: jest.fn(),
  removeKey: jest.fn(),
}));

const read = readJson as jest.MockedFunction<typeof readJson>;
const write = writeJson as jest.MockedFunction<typeof writeJson>;
const remove = removeKey as jest.MockedFunction<typeof removeKey>;

beforeEach(() => {
  jest.clearAllMocks();
  write.mockResolvedValue(true);
  remove.mockResolvedValue(true);
  usePractice.getState().showSample(undefined);
  usePractice.setState({ started: false, saved: [], reactions: {}, sample: false });
});

it('reads what was saved when the app opens', async () => {
  read.mockResolvedValue({ saved: ['wind-down'], reactions: {} });
  await usePractice.getState().start();
  expect(usePractice.getState()).toMatchObject({ started: true, saved: ['wind-down'] });
});

it('saves and unsaves, the newest first, and stores it at once', () => {
  expect(usePractice.getState().toggleSave('a')).toBe(true);
  expect(usePractice.getState().toggleSave('b')).toBe(true);
  expect(usePractice.getState().saved).toEqual(['b', 'a']);
  expect(usePractice.getState().toggleSave('a')).toBe(false);
  expect(write).toHaveBeenLastCalledWith('ywm:practice:v1', { saved: ['b'], reactions: {} });
});

it('replaces an answer with a new one, feeling included', () => {
  usePractice.getState().answer('wind-down', 'right', 'calmer');
  usePractice.getState().answer('wind-down', 'much', undefined);
  const reaction = usePractice.getState().reactions['wind-down'];
  expect(reaction).toMatchObject({ difficulty: 'much', sent: false });
  expect(reaction.feeling).toBeUndefined();
});

it('carries on when the phone refuses to save', () => {
  write.mockResolvedValue(false);
  usePractice.getState().toggleSave('wind-down');
  usePractice.getState().answer('wind-down', 'right', undefined);
  expect(usePractice.getState().saved).toEqual(['wind-down']);
  expect(usePractice.getState().reactions['wind-down'].difficulty).toBe('right');
});

it('forgets everything on Delete my data', async () => {
  usePractice.getState().toggleSave('wind-down');
  usePractice.getState().answer('wind-down', 'right', undefined);
  await usePractice.getState().clear();
  expect(usePractice.getState()).toMatchObject({ saved: [], reactions: {} });
  expect(remove).toHaveBeenCalledWith('ywm:practice:v1');
});

it('shows sample progress in memory only, and gives the person’s own back', () => {
  usePractice.getState().toggleSave('own');
  write.mockClear();
  usePractice.getState().showSample({ saved: ['sample'], reactions: {} });
  usePractice.getState().toggleSave('during-sample');
  expect(write).not.toHaveBeenCalled();
  expect(usePractice.getState().saved).toEqual(['during-sample', 'sample']);
  usePractice.getState().showSample(undefined);
  expect(usePractice.getState()).toMatchObject({ sample: false, saved: ['own'] });
});

describe('markSent (Phase 9)', () => {
  it('marks the answer that was sent, and saves it', () => {
    usePractice.getState().answer('a', 'right', 'calmer');
    usePractice.getState().markSent('a', usePractice.getState().reactions.a);
    expect(usePractice.getState().reactions.a).toMatchObject({ sent: true, feeling: 'calmer' });
    expect(write).toHaveBeenLastCalledWith('ywm:practice:v1', { saved: [], reactions: { a: expect.objectContaining({ sent: true }) } });
  });

  it('leaves an answer that changed meanwhile unsent', () => {
    usePractice.setState({ reactions: { a: { difficulty: 'right', at: '2026-11-30T10:00:00.000Z', sent: false } } });
    usePractice.getState().markSent('a', { difficulty: 'right', at: '2026-11-30T09:00:00.000Z', sent: false });
    expect(usePractice.getState().reactions.a.sent).toBe(false);
    // Changed within the same millisecond: the words differ, so it is not the answer that was sent.
    usePractice.getState().markSent('a', { difficulty: 'right', feeling: 'tired', at: '2026-11-30T10:00:00.000Z', sent: false });
    expect(usePractice.getState().reactions.a.sent).toBe(false);
    usePractice.getState().markSent('gone', { difficulty: 'right', at: '2026-11-30T09:00:00.000Z', sent: false }); // no such answer
    expect(Object.keys(usePractice.getState().reactions)).toEqual(['a']);
  });

  it('marks the person’s own copy while sample progress shows, never the sample', () => {
    usePractice.setState({ reactions: { a: { difficulty: 'right', at: '2026-11-30T10:00:00.000Z', sent: false } } });
    usePractice.getState().showSample({ saved: [], reactions: { a: { difficulty: 'much', at: '2026-11-30T10:00:00.000Z', sent: false } } });
    usePractice.getState().markSent('a', { difficulty: 'right', at: '2026-11-30T10:00:00.000Z', sent: false });
    expect(usePractice.getState().reactions.a).toMatchObject({ difficulty: 'much', sent: false });
    expect(write).toHaveBeenLastCalledWith('ywm:practice:v1', { saved: [], reactions: { a: expect.objectContaining({ difficulty: 'right', sent: true }) } });
    usePractice.getState().showSample(undefined);
    expect(usePractice.getState().reactions.a).toMatchObject({ difficulty: 'right', sent: true });
  });
});
