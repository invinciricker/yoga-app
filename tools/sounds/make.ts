/**
 * Makes the app's sounds into assets/sounds/ (docs/phases/phase-7.md, section 7; the chime, Phase 8;
 * the breath sounds and the louder bowl and chime, 7 Dec 2026).
 *
 *   npm run sounds
 *
 * The recipes are in sounds.ts. Never edit the WAV files by hand: change a recipe, run this, and
 * commit assets/sounds/ whole. A WAV file there that no recipe makes any more is deleted. The test
 * sounds.test.ts fails while the files differ from what this makes.
 */
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { makeSounds, PEAK, rateOf, readWav } from './sounds';

export const SOUNDS_DIR = path.join('assets', 'sounds');

async function main(): Promise<void> {
  await mkdir(SOUNDS_DIR, { recursive: true });
  const made = makeSounds();
  let total = 0;
  for (const [name, bytes] of Object.entries(made)) {
    const file = path.join(SOUNDS_DIR, `${name}.wav`);
    await writeFile(file, bytes);
    total += bytes.length;
    const data = readWav(bytes);
    const peak = data.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
    const dbfs = (20 * Math.log10(peak)).toFixed(1);
    const seconds = (data.length / rateOf(bytes)).toFixed(2);
    console.log(`${file}: ${seconds} s, peak ${peak.toFixed(3)} (${dbfs} dBFS), ${Math.round(bytes.length / 1024)} KB`);
  }
  for (const file of await readdir(SOUNDS_DIR)) {
    if (file.endsWith('.wav') && !(file.slice(0, -4) in made)) {
      await rm(path.join(SOUNDS_DIR, file));
      console.log(`${path.join(SOUNDS_DIR, file)}: no recipe makes it any more, deleted.`);
    }
  }
  console.log(`Peaks asked for: breaths ${PEAK.breath}, bell ${PEAK.bell}, chime ${PEAK.chime} of full scale. ${(total / 1024 / 1024).toFixed(1)} MB in all.`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
