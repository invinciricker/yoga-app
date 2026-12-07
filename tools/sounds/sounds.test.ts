/**
 * The sounds in assets/sounds/ are exactly what tools/sounds/ makes (docs/phases/phase-7.md,
 * section 7; the breath sounds, 7 Dec 2026), and they have the shapes asked for. Nobody can listen
 * in a test, so the shapes are measured: the pitch of each part of a bell (a Goertzel filter: how
 * much of one frequency a stretch of samples holds), how bright a stretch of breath is (how fast
 * its samples change), how loud each part is, the peak, and silence at both ends.
 */
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { BREATH_SECONDS, breathSoundNames } from '../../src/breathe/sounds';

import { BREATH_RATE, makeSounds, PEAK, rateOf, readWav, SAMPLE_RATE, soundNames } from './sounds';

const DIR = path.join(__dirname, '..', '..', 'assets', 'sounds');
const made = makeSounds();
const data = Object.fromEntries(soundNames.map((name) => [name, readWav(made[name])])) as Record<string, Float64Array>;

/** How strongly `hz` sounds in the samples from `from` to `to` seconds (an amplitude, 0 to about 1). */
function strength(samples: Float64Array, hz: number, from: number, to: number, rate = SAMPLE_RATE): number {
  const start = Math.round(from * rate);
  const end = Math.round(to * rate);
  const w = (2 * Math.PI * hz) / rate;
  let re = 0;
  let im = 0;
  for (let i = start; i < end; i++) {
    re += samples[i] * Math.cos(w * i);
    im += samples[i] * Math.sin(w * i);
  }
  return (2 * Math.hypot(re, im)) / (end - start);
}

/** The loudest sample between two moments, in seconds. */
function loudest(samples: Float64Array, from = 0, to = samples.length / SAMPLE_RATE, rate = SAMPLE_RATE): number {
  let most = 0;
  for (let i = Math.round(from * rate); i < Math.round(to * rate); i++) most = Math.max(most, Math.abs(samples[i]));
  return most;
}

/** How loud a part of a sound is on average (its RMS), between two parts of its length (0 to 1). */
function level(samples: Float64Array, from: number, to: number): number {
  const start = Math.round(from * samples.length);
  const end = Math.round(to * samples.length);
  let sum = 0;
  for (let i = start; i < end; i++) sum += samples[i] * samples[i];
  return Math.sqrt(sum / (end - start));
}

/**
 * How bright a part of a breath is, as the pitch of the one tone that would change as fast (in
 * hertz): a hiss high in the air ("S") is bright, a whispered "oo" is dark.
 */
function brightness(samples: Float64Array, from: number, to: number): number {
  const start = Math.round(from * samples.length);
  const end = Math.round(to * samples.length);
  let power = 0;
  let slope = 0;
  for (let i = start + 1; i < end; i++) {
    power += samples[i] * samples[i];
    slope += (samples[i] - samples[i - 1]) ** 2;
  }
  return (BREATH_RATE / Math.PI) * Math.asin(Math.min(1, Math.sqrt(slope / power) / 2));
}

/** The share of a sound's energy above `hz` (a second-order high-pass filter): what a phone's small speaker can play. */
function shareAbove(samples: Float64Array, hz: number, rate: number): number {
  const w = (2 * Math.PI * hz) / rate;
  const alpha = Math.sin(w) / (2 * Math.SQRT1_2);
  const cos = Math.cos(w);
  const b0 = (1 + cos) / 2;
  const b1 = -(1 + cos);
  const b2 = b0;
  const a0 = 1 + alpha;
  const a1 = -2 * cos;
  const a2 = 1 - alpha;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  let high = 0;
  let all = 0;
  for (let i = 0; i < samples.length; i++) {
    const x = samples[i];
    const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    high += y * y;
    all += x * x;
  }
  return high / all;
}

describe('the sounds', () => {
  it.each(soundNames)('%s.wav is byte for byte what npm run sounds makes', async (name) => {
    const committed = await readFile(path.join(DIR, `${name}.wav`));
    if (!committed.equals(made[name])) throw new Error(`assets/sounds/${name}.wav differs: run "npm run sounds" and commit assets/sounds/.`);
  });

  it('assets/sounds/ holds no other sound: nothing unused goes into the app', async () => {
    const files = (await readdir(DIR)).filter((file) => file.endsWith('.wav'));
    expect(files.sort()).toEqual(soundNames.map((name) => `${name}.wav`).sort());
  });

  it.each(soundNames)('%s.wav is a 16-bit mono WAV, silent at both ends', (name) => {
    const file = made[name];
    expect(file.toString('ascii', 0, 4)).toBe('RIFF');
    expect(file.readUInt16LE(22)).toBe(1); // mono
    expect(rateOf(file)).toBe(name === 'bell' || name === 'chime' ? SAMPLE_RATE : BREATH_RATE);
    expect(file.readUInt16LE(34)).toBe(16);
    const samples = data[name];
    expect(samples[0]).toBe(0);
    expect(samples[samples.length - 1]).toBe(0);
  });

  it('the bell is a low 220 Hz tone with bell-like partials, the low one fading slowest, over about 4 seconds', () => {
    const bell = data.bell;
    expect(bell.length / SAMPLE_RATE).toBeCloseTo(4, 2);
    expect(loudest(bell)).toBeCloseTo(PEAK.bell, 3);
    const early = (hz: number) => strength(bell, hz, 0.02, 0.32);
    const late = (hz: number) => strength(bell, hz, 1.5, 1.8);
    // The low tone is the strongest; each partial is there, and each is quieter than the one below.
    const partials = [220, 220 * 2.7, 220 * 5.4, 220 * 8.9].map(early);
    for (let i = 1; i < partials.length; i++) {
      expect(partials[i]).toBeGreaterThan(0.015);
      expect(partials[i]).toBeLessThan(partials[i - 1]);
    }
    // Non-whole ratios: almost nothing at the whole multiples 2 and 3 times the low tone.
    expect(early(440)).toBeLessThan(0.1 * early(220));
    expect(early(660)).toBeLessThan(0.1 * early(220));
    // The low one fades slowest: after 1.5 s it keeps far more of itself than the highest one.
    expect(late(220) / early(220)).toBeGreaterThan(10 * (late(220 * 8.9) / early(220 * 8.9)));
    // Still sounding after three seconds, gone by the end.
    expect(loudest(bell, 3, 3.2)).toBeGreaterThan(0.06);
    expect(loudest(bell, 3.95, 4)).toBeLessThan(0.015);
  });

  it('the chime is a small high bell: 660 Hz with partials at 2.7 and 5.4 times, about 2 seconds, softer than the bowl', () => {
    const chime = data.chime;
    expect(chime.length / SAMPLE_RATE).toBeCloseTo(2, 2);
    expect(loudest(chime)).toBeCloseTo(PEAK.chime, 3);
    expect(PEAK.chime).toBeLessThan(PEAK.bell);
    const early = (hz: number) => strength(chime, hz, 0.01, 0.16);
    const late = (hz: number) => strength(chime, hz, 0.6, 0.75);
    // The tone is the strongest; each partial is there, and each is quieter than the one below.
    const partials = [660, 660 * 2.7, 660 * 5.4].map(early);
    for (let i = 1; i < partials.length; i++) {
      expect(partials[i]).toBeGreaterThan(0.006);
      expect(partials[i]).toBeLessThan(partials[i - 1]);
    }
    // Non-whole ratios: almost nothing at twice the tone.
    expect(early(1320)).toBeLessThan(0.1 * early(660));
    // The low one fades slowest.
    expect(late(660) / early(660)).toBeGreaterThan(5 * (late(660 * 5.4) / early(660 * 5.4)));
    // Struck, not swelled: loud within 10 ms; still there after a second, gone by the end.
    expect(loudest(chime, 0.004, 0.01)).toBeGreaterThan(0.5 * PEAK.chime);
    expect(loudest(chime, 1, 1.1)).toBeGreaterThan(0.015);
    expect(loudest(chime, 1.95, 2)).toBeLessThan(0.006);
  });

  it('the bowl and the chime are three times as loud as they were before 7 Dec 2026 (0.3 and 0.15 of full scale)', () => {
    expect(PEAK.bell).toBeCloseTo(3 * 0.3, 1);
    expect(PEAK.chime).toBeCloseTo(3 * 0.15, 2);
  });
});

describe('the breath sounds ("SSSssshhhiiii" in, "SSSSssshhuuuuhhhh" out)', () => {
  it('there is one for each way and each whole second a step may last, 1 to 12', () => {
    expect(breathSoundNames).toHaveLength(2 * 12);
    expect(BREATH_SECONDS).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    for (const name of breathSoundNames) expect(soundNames).toContain(name);
  });

  it.each(breathSoundNames)('%s lasts exactly its step, peaks just under full scale and swells in without a click', (name) => {
    const samples = data[name];
    const seconds = Number(name.split('-')[1]);
    expect(samples.length).toBe(seconds * BREATH_RATE);
    // Loud: its loudest sample is just under full scale (the first tones peaked at a quarter).
    expect(loudest(samples, 0, seconds, BREATH_RATE)).toBeCloseTo(PEAK.breath, 3);
    expect(PEAK.breath).toBeGreaterThan(0.85);
    // A soft swell: still quiet in its first 10 ms, at its loudest within the first fifth.
    expect(loudest(samples, 0, 0.01, BREATH_RATE)).toBeLessThan(0.05);
    expect(loudest(samples, 0, seconds / 5, BREATH_RATE)).toBeCloseTo(PEAK.breath, 3);
  });

  it.each(breathSoundNames)('%s grows softer for the whole step, and is still there near its end', (name) => {
    const samples = data[name];
    // Each fifth after the first is softer than the one before (the first holds the swell).
    const fifths = [0, 1, 2, 3, 4].map((k) => level(samples, k / 5, (k + 1) / 5));
    for (let k = 2; k < 5; k++) expect(fifths[k]).toBeLessThan(fifths[k - 1]);
    // Softer by the end: the last fifth at most 0.6 as loud as the loudest one (-4.4 dB)...
    const loudestFifth = Math.max(...fifths);
    expect(fifths[4]).toBeLessThan(0.6 * loudestFifth);
    // ...yet long: between 75 % and 85 % of the step it is still at least a fifth as loud (-14 dB).
    expect(level(samples, 0.75, 0.85)).toBeGreaterThan(0.2 * loudestFifth);
  });

  it.each(BREATH_SECONDS)('a breath of %i s starts with a bright "S" and darkens as it goes, the breath out darker than the breath in', (seconds) => {
    const breathIn = data[`in-${seconds}`];
    const breathOut = data[`out-${seconds}`];
    for (const samples of [breathIn, breathOut]) {
      // The "S": bright, like a tone above 3,500 Hz; then down to the vowel, far darker.
      expect(brightness(samples, 0.02, 0.1)).toBeGreaterThan(3500);
      expect(brightness(samples, 0.6, 0.85)).toBeLessThan(0.7 * brightness(samples, 0.02, 0.1));
    }
    // The vowels: "ee" in stays above 2,000 Hz, "oo" and "hh" out sink below 1,800 Hz.
    expect(brightness(breathIn, 0.6, 0.85)).toBeGreaterThan(2000);
    expect(brightness(breathOut, 0.6, 0.85)).toBeLessThan(1800);
    expect(brightness(breathOut, 0.6, 0.85)).toBeLessThan(0.75 * brightness(breathIn, 0.6, 0.85));
  });

  it('each sits mostly above 800 Hz, where a phone speaker plays it well (the low bell barely does)', () => {
    for (const name of breathSoundNames) expect([name, shareAbove(data[name], 800, BREATH_RATE) > 0.7]).toEqual([name, true]);
    expect(shareAbove(data.bell, 800, SAMPLE_RATE)).toBeLessThan(0.1);
  });
});
