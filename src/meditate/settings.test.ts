import { readJson, writeJson } from '@/lib/storage';

import { defaultSitSettings, isTimerLength, parseSitSettings, useSit } from './settings';

// The phone's storage, replaced by a fake.
jest.mock('@/lib/storage', () => ({
  storageKeys: { sit: 'ywm:sit:v1' },
  readJson: jest.fn(),
  writeJson: jest.fn(() => Promise.resolve(true)),
}));

describe('parseSitSettings', () => {
  it('starts at 5 minutes, the Halfway bell off, Vibration on', () => {
    expect(parseSitSettings(undefined)).toEqual({ minutes: 5, halfway: false, vibration: true });
    expect(defaultSitSettings).toEqual({ minutes: 5, halfway: false, vibration: true });
  });

  it('reads back what was saved', () => {
    expect(parseSitSettings({ minutes: 20, halfway: true, vibration: false })).toEqual({ minutes: 20, halfway: true, vibration: false });
  });

  it('keeps the first value of anything broken, one setting at a time', () => {
    expect(parseSitSettings({ minutes: 7, halfway: 'yes', vibration: false })).toEqual({ minutes: 5, halfway: false, vibration: false });
    expect(parseSitSettings('broken')).toEqual(defaultSitSettings);
  });

  it('knows the five lengths', () => {
    expect([3, 5, 10, 15, 20].every(isTimerLength)).toBe(true);
    expect([1, 4, 30, '5'].some(isTimerLength)).toBe(false);
  });
});

describe('the settings store', () => {
  it('reads the saved settings once, and saves all three at every change', async () => {
    (readJson as jest.Mock).mockResolvedValueOnce({ minutes: 10, halfway: true });
    await useSit.getState().start();
    expect(useSit.getState()).toMatchObject({ started: true, minutes: 10, halfway: true, vibration: true });
    useSit.getState().set({ minutes: 3 });
    expect(writeJson).toHaveBeenLastCalledWith('ywm:sit:v1', { minutes: 3, halfway: true, vibration: true });
  });
});
