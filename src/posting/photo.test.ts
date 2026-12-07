/**
 * The size a photo is sent at (Phase 12). The picker and the drawing are the phone's own (native):
 * they are replaced here, so only the arithmetic is tested.
 */
import { LIMITS } from '../../supabase/functions/teacher-post/lib/contract.ts';

import { bytesOf, PHOTO_SIDE, shrunkSize } from './photo';

// Jest lifts these above the imports.
jest.mock('expo-image-picker', () => ({}));
jest.mock('expo-image-manipulator', () => ({ SaveFormat: { JPEG: 'jpeg' } }));

describe('the size of a photo as it is sent', () => {
  it('a big photo comes down to 1600 on its long side, keeping its shape', () => {
    expect(shrunkSize(4000, 3000)).toEqual({ width: PHOTO_SIDE, height: 1200 });
    expect(shrunkSize(3024, 4032)).toEqual({ width: 1200, height: PHOTO_SIDE });
  });
  it('a small photo is never enlarged', () => {
    expect(shrunkSize(1200, 800)).toEqual({ width: 1200, height: 800 });
    expect(shrunkSize(0, 0)).toEqual({ width: 0, height: 0 });
  });
  it('stays inside what the server and the content check take', () => {
    expect(PHOTO_SIDE).toBeLessThanOrEqual(LIMITS.photoSide);
  });
  it('counts the bytes a base64 text holds', () => {
    expect(bytesOf('')).toBe(0);
    expect(bytesOf('AAAA')).toBe(3);
    expect(bytesOf('AAA=')).toBe(2);
    expect(bytesOf('AA==')).toBe(1);
  });
});
