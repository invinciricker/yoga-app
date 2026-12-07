/**
 * The app's sounds, made from plain arithmetic (docs/phases/phase-7.md, section 7, docs/phases/
 * phase-8.md, section 7, and the owner's ask of 7 Dec 2026): nothing recorded, nothing downloaded,
 * nothing licensed. Pure functions: the same code always gives the same bytes, which is what
 * sounds.test.ts checks against the files in assets/sounds/.
 *
 *   in-1.wav to in-12.wav    a breath in, "SSSssshhhiiii": air through moving filters. A hiss that
 *                            starts bright ("S"), slides down into "sh" and then a whispered "ee",
 *                            and grows softer for the whole step. One file for each length a step
 *                            may have (1 to 12 seconds): the sound lasts exactly as long as the step.
 *   out-1.wav to out-12.wav  a breath out, "SSSSssshhuuuuhhhh": the same hiss sliding down into a
 *                            darker whispered "oo" and a soft "hh", with more low air: deeper than
 *                            the breath in.
 *   bell.wav                 a struck bowl: a low tone at 220 Hz, slowly beating, with three quieter
 *                            partials at bell-like ratios (2.7, 5.4 and 8.9 times), each fading at
 *                            its own speed, the low one slowest; about 4 seconds. The start and the
 *                            end of a breathing session, and of a sitting (Phase 8).
 *   chime.wav                a small high bell for a line of a sitting (Phase 8): a tone at 660 Hz
 *                            with two quieter partials at 2.7 and 5.4 times, each fading at its own
 *                            speed, the low one slowest; about 2 seconds, and softer than the bowl.
 *
 * LOUD ENOUGH FOR A PHONE (7 Dec 2026). The owner could hardly hear the first sounds with his phone
 * at full volume: they peaked at a quarter of full scale, and a phone's small speaker barely plays
 * anything below about 800 Hz, where their tones were. The breath sounds now peak just under full
 * scale and sit mostly between 1,000 and 5,000 Hz, where a phone's speaker (and the ear) is at its
 * best; the bowl and the chime keep their pitch and are three times louder.
 *
 * Small 16-bit mono WAV files: the bowl and the chime at 22,050 samples a second, the breaths at
 * 16,000, which holds everything up to 8,000 Hz (the brightest "S" sits near 5,000) and keeps the
 * 24 breath files to about 5 MB in all.
 */
import { breathSoundNames, type BreathSoundName, type BreathWay } from '../../src/breathe/sounds';

/** The bowl and the chime. */
export const SAMPLE_RATE = 22050;
/** The breaths. */
export const BREATH_RATE = 16000;

/** How loud each sound is at its loudest, as a share of full scale. */
export const PEAK = { breath: 0.89, bell: 0.89, chime: 0.45 } as const;

// ------------------------------------------------------------------ the bowl and the chime

/** One part of a sound: a sine at `ratio` times the base pitch, `level` loud, fading with `fade` seconds. */
type Partial = { ratio: number; level: number; fade: number };

type Recipe = {
  /** The base pitch, in hertz. */
  hz: number;
  partials: Partial[];
  /** The rise at the start, in seconds (a half cosine, so it never clicks). */
  rise: number;
  /** The whole length, in seconds. Every partial is brought to exactly zero at the end. */
  length: number;
  peak: number;
};

export const recipes = {
  bell: {
    hz: 220,
    partials: [
      // The low tone, and a twin a hair apart, so it beats slowly like a real bowl (about once in 1.5 s).
      { ratio: 1, level: 1, fade: 1.6 },
      { ratio: 1.003, level: 0.35, fade: 1.6 },
      { ratio: 2.7, level: 0.45, fade: 0.9 },
      { ratio: 5.4, level: 0.22, fade: 0.5 },
      { ratio: 8.9, level: 0.12, fade: 0.28 },
    ],
    rise: 0.004,
    length: 4,
    peak: PEAK.bell,
  },
  chime: {
    hz: 660,
    partials: [
      { ratio: 1, level: 1, fade: 0.6 },
      { ratio: 2.7, level: 0.35, fade: 0.3 },
      { ratio: 5.4, level: 0.15, fade: 0.15 },
    ],
    rise: 0.003,
    length: 2,
    peak: PEAK.chime,
  },
} satisfies Record<string, Recipe>;

type ToneName = keyof typeof recipes;

/**
 * The samples of a bowl or a chime, from -1 to 1. Each partial fades exponentially (`fade` is the
 * time it takes to fall to about a third), multiplied by a gentle half-cosine over the last 15 % so
 * that every sound ends at exactly zero. The whole is then scaled so that its loudest sample is `peak`.
 */
export function samples(recipe: Recipe): Float64Array {
  const count = Math.round(recipe.length * SAMPLE_RATE);
  const out = new Float64Array(count);
  const tailStart = 0.85 * count;
  for (let i = 0; i < count; i++) {
    const t = i / SAMPLE_RATE;
    const rise = t < recipe.rise ? 0.5 * (1 - Math.cos((Math.PI * t) / recipe.rise)) : 1;
    const tail = i < tailStart ? 1 : 0.5 * (1 + Math.cos((Math.PI * (i - tailStart)) / (count - 1 - tailStart)));
    let value = 0;
    for (const p of recipe.partials) {
      value += p.level * Math.exp(-t / p.fade) * Math.sin(2 * Math.PI * recipe.hz * p.ratio * t);
    }
    out[i] = value * rise * tail;
  }
  return scaledTo(out, recipe.peak);
}

// ------------------------------------------------------------------ the breaths

/** A band of a whispered vowel: its centre moving from one frequency to another, how narrow it is, how loud. */
type Formant = { hz: [number, number]; q: number; level: number };

type Voice = {
  /** Where the noise starts, so that every file has its own air. */
  seed: number;
  /** The hiss: its centre slides from "S" to "sh" over the first 40 % of the breath. */
  hiss: { hz: [number, number]; q: [number, number]; level: number; until: number };
  /** The whispered vowel that the hiss turns into ("ee" in, "oo" then "hh" out). */
  vowel: Formant[];
  /** The narrowness of the vowel's bands at the start and at the end (wider is breathier). */
  vowelQ: [number, number];
  /** Low air under it all, for depth (heard with headphones more than on a phone's speaker). */
  body: { hz: [number, number]; level: number };
  /** A gentle low-pass over everything, sliding down: the sound darkens as the breath goes on. */
  top: [number, number];
};

/** The two breaths ("SSSssshhhiiii" and "SSSSssshhuuuuhhhh", the owner's words). */
export const voices: Record<BreathWay, Voice> = {
  in: {
    seed: 1,
    hiss: { hz: [4800, 2600], q: [1.8, 1.4], level: 1.6, until: 0.5 },
    vowel: [
      { hz: [420, 380], q: 3, level: 0.4 },
      { hz: [1900, 2150], q: 4, level: 1 },
      { hz: [2800, 3000], q: 5, level: 0.55 },
    ],
    vowelQ: [1, 1],
    body: { hz: [700, 450], level: 0.6 },
    top: [7000, 3800],
  },
  out: {
    seed: 2,
    hiss: { hz: [4300, 2200], q: [1.8, 1.4], level: 1.6, until: 0.55 },
    vowel: [
      { hz: [380, 600], q: 3, level: 0.9 },
      { hz: [850, 1200], q: 3.5, level: 1 },
      { hz: [2300, 2500], q: 4, level: 0.4 },
    ],
    // "uuuu" narrows into a breathier "hhhh".
    vowelQ: [1, 0.6],
    body: { hz: [600, 380], level: 0.85 },
    top: [6500, 2400],
  },
};

/** How the breath grows softer: its level falls as e^(-DECAY × part of the step) (about 7 dB by the end). */
const DECAY = 0.9;
/** The breath swells in over this part of the step, at most `RISE_MAX` seconds, so it never clicks. */
const RISE_PART = 0.15;
const RISE_MAX = 0.22;
/** The last part of the step, over which the sound fades to exactly nothing. */
const TAIL_PART = 0.12;
/** How much the air wavers, slowly, like a real breath. */
const FLUTTER = 2.8;
/**
 * The filters and the slow fade are set again every this many samples (2 ms), not at every
 * sample: far too quick to hear as steps, and many times faster to make (the tests make every
 * sound again, through Babel, where Math.tan is slow).
 */
const CONTROL = 32;

/** A small, fixed source of white noise (mulberry32), from -1.73 to 1.73: the same seed always gives the same air. */
function noiseFrom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    // Even from -√3 to √3: the power of one, like the other sources of noise.
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296 - 0.5) * 3.4641016151377544;
  };
}

/**
 * A filter whose pitch may move while it runs without clicks (a "state-variable" filter, the
 * trapezoidal form). `tune` sets its centre (or corner) and how narrow it is; `run` takes one
 * sample, after which `low` holds the low-pass output and `band` the band-pass one, normalised to
 * a gain of one at its centre.
 */
class MovingFilter {
  low = 0;
  band = 0;
  private s1 = 0;
  private s2 = 0;
  private k = 1;
  private a1 = 1;
  private a2 = 0;
  private a3 = 0;
  constructor(private readonly rate: number) {}

  tune(hz: number, q: number): this {
    const g = Math.tan((Math.PI * hz) / this.rate);
    this.k = 1 / q;
    this.a1 = 1 / (1 + g * (g + this.k));
    this.a2 = g * this.a1;
    this.a3 = g * this.a2;
    return this;
  }

  run(x: number): this {
    const v3 = x - this.s2;
    const v1 = this.a1 * this.s1 + this.a2 * v3;
    const v2 = this.s2 + this.a2 * this.s1 + this.a3 * v3;
    this.s1 = 2 * v1 - this.s1;
    this.s2 = 2 * v2 - this.s2;
    this.low = v2;
    this.band = this.k * v1;
    return this;
  }
}

/** From `range[0]` to `range[1]` while `part` goes from `from` to `to`, eased at both ends (smoothstep). */
function glide(range: readonly [number, number], part: number, from = 0, to = 1): number {
  const x = Math.min(1, Math.max(0, (part - from) / (to - from)));
  return range[0] + (range[1] - range[0]) * x * x * (3 - 2 * x);
}

/** The samples of a breath in or out lasting `seconds`, from -1 to 1, its loudest sample at PEAK.breath. */
export function breathSamples(way: BreathWay, seconds: number): Float64Array {
  const voice = voices[way];
  const count = Math.round(seconds * BREATH_RATE);
  const out = new Float64Array(count);
  const noise = noiseFrom(voice.seed * 1000 + seconds);
  const hissFilter = new MovingFilter(BREATH_RATE);
  const vowelFilters = voice.vowel.map(() => new MovingFilter(BREATH_RATE));
  const bodyFilter = new MovingFilter(BREATH_RATE);
  const topFilter = new MovingFilter(BREATH_RATE);
  // The slow wavering of the air: noise below about 4 Hz.
  const flutterFilter = new MovingFilter(BREATH_RATE).tune(4, 0.7);
  const riseEnd = Math.min(RISE_MAX, RISE_PART * seconds) * BREATH_RATE;
  const tailStart = (1 - TAIL_PART) * count;
  let hissLevel = 0;
  let vowelLevel = 0;
  let fade = 0;

  for (let i = 0; i < count; i++) {
    if (i % CONTROL === 0) {
      const part = i / count;
      // The hiss: "S" sliding down to "sh", fading as the vowel comes in.
      hissFilter.tune(glide(voice.hiss.hz, part, 0, 0.4), glide(voice.hiss.q, part, 0, 0.4));
      hissLevel = voice.hiss.level * glide([1, 0.15], part, 0, voice.hiss.until);
      // The whispered vowel: each band gliding to its place, coming in as the hiss goes.
      const narrow = glide(voice.vowelQ, part, 0.3, 1);
      for (let j = 0; j < voice.vowel.length; j++) {
        const band = voice.vowel[j];
        vowelFilters[j].tune(glide(band.hz, part, 0.2, 0.9), band.q * narrow);
      }
      vowelLevel = glide([0.3, 1.4], part, 0, 0.4);
      // Low air, for depth; the darkening low-pass over everything.
      bodyFilter.tune(glide(voice.body.hz, part), 0.7);
      topFilter.tune(glide(voice.top, part), Math.SQRT1_2);
      // Softer and softer as the breath goes on.
      fade = Math.exp(-DECAY * part);
    }

    const hiss = hissLevel * hissFilter.run(noise()).band;
    // One noise through every band of the vowel, as one breath through one mouth.
    const breath = noise();
    let vowel = 0;
    for (let j = 0; j < vowelFilters.length; j++) vowel += voice.vowel[j].level * vowelFilters[j].run(breath).band;
    const body = voice.body.level * bodyFilter.run(noise()).low;
    const flutter = 1 + FLUTTER * flutterFilter.run(noise()).low;
    const mixed = topFilter.run(hiss + vowelLevel * vowel + body).low;

    // The shape: a short swell (a half cosine, so it never clicks), the fade, then to exactly
    // nothing at the last sample.
    const swell = i < riseEnd ? 0.5 * (1 - Math.cos((Math.PI * i) / riseEnd)) : 1;
    const tail = i < tailStart ? 1 : 0.5 * (1 + Math.cos((Math.PI * (i - tailStart)) / (count - 1 - tailStart)));
    out[i] = mixed * flutter * swell * fade * tail;
  }
  return scaledTo(out, PEAK.breath);
}

// ------------------------------------------------------------------ the files

export type SoundName = ToneName | BreathSoundName;
export const soundNames: SoundName[] = ['bell', 'chime', ...breathSoundNames];

/** Scales the samples so that the loudest is `peak`. */
function scaledTo(data: Float64Array, peak: number): Float64Array {
  const loudest = data.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
  const scale = loudest === 0 ? 0 : peak / loudest;
  for (let i = 0; i < data.length; i++) data[i] *= scale;
  return data;
}

/** The samples of a sound and how many it plays a second. */
export function soundSamples(name: SoundName): { rate: number; data: Float64Array } {
  if (name === 'bell' || name === 'chime') return { rate: SAMPLE_RATE, data: samples(recipes[name]) };
  const parts = name.split('-');
  return { rate: BREATH_RATE, data: breathSamples(parts[0] as BreathWay, Number(parts[1])) };
}

/** A 16-bit mono WAV file holding the samples. */
export function wav(data: Float64Array, rate: number = SAMPLE_RATE): Buffer {
  const bytes = data.length * 2;
  const file = Buffer.alloc(44 + bytes);
  file.write('RIFF', 0, 'ascii');
  file.writeUInt32LE(36 + bytes, 4);
  file.write('WAVE', 8, 'ascii');
  file.write('fmt ', 12, 'ascii');
  file.writeUInt32LE(16, 16); // the size of this part
  file.writeUInt16LE(1, 20); // plain PCM
  file.writeUInt16LE(1, 22); // mono
  file.writeUInt32LE(rate, 24);
  file.writeUInt32LE(rate * 2, 28); // bytes a second
  file.writeUInt16LE(2, 32); // bytes a sample
  file.writeUInt16LE(16, 34); // bits a sample
  file.write('data', 36, 'ascii');
  file.writeUInt32LE(bytes, 40);
  for (let i = 0; i < data.length; i++) {
    const value = Math.max(-32768, Math.min(32767, Math.round(data[i] * 32767)));
    file.writeInt16LE(value, 44 + i * 2);
  }
  return file;
}

/** Every sound, as the bytes of its file. */
export function makeSounds(): Record<SoundName, Buffer> {
  return Object.fromEntries(
    soundNames.map((name) => {
      const { rate, data } = soundSamples(name);
      return [name, wav(data, rate)];
    }),
  ) as Record<SoundName, Buffer>;
}

/** How many samples a second a WAV file made by `wav` plays. */
export function rateOf(file: Buffer): number {
  return file.readUInt32LE(24);
}

/** The 16-bit samples of a WAV file made by `wav`, back as numbers from -1 to 1 (for the tests). */
export function readWav(file: Buffer): Float64Array {
  const count = file.readUInt32LE(40) / 2;
  const out = new Float64Array(count);
  for (let i = 0; i < count; i++) out[i] = file.readInt16LE(44 + i * 2) / 32767;
  return out;
}
