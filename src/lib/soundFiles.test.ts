/**
 * Every sound a player may ask for has its file in the app. A file that is missing makes this test
 * fail to load (Metro would fail the same way when it bundles the app).
 */
import { breathSoundNames } from '@/breathe/sounds';

import { soundFiles } from './soundFiles';

describe('the sound files', () => {
  it('has the bell, the chime and every breath sound, and nothing else', () => {
    expect(Object.keys(soundFiles).sort()).toEqual(['bell', 'chime', ...breathSoundNames].sort());
  });
});
