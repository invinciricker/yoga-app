/**
 * The committed icon pictures (docs/phases/phase-11.md, section 1 and "Watch out for" 2): their
 * sizes, what must be transparent and what must not, nothing important outside Android's safe
 * zone, the themed icon one flat shape, the notification icon pure white. And that they are still
 * what "npm run icons" makes of the SVGs.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import sharp from 'sharp';

import { ICONS, render } from './icons';

const ROOT = path.join(__dirname, '..', '..');

type Pixels = { data: Buffer; width: number; height: number };

async function pixels(file: string): Promise<Pixels> {
  const { data, info } = await sharp(path.join(ROOT, file)).raw().toBuffer({ resolveWithObject: true });
  if (info.channels !== 4) throw new Error(`${file} has ${info.channels} channels, not 4.`);
  return { data, width: info.width, height: info.height };
}

/** Each pixel as [red, green, blue, alpha, x, y]. */
function* each({ data, width }: Pixels): Generator<[number, number, number, number, number, number]> {
  for (let i = 0; i < data.length; i += 4) {
    const p = i / 4;
    yield [data[i], data[i + 1], data[i + 2], data[i + 3], p % width, Math.floor(p / width)];
  }
}

/**
 * Android's adaptive icons are 108 dp; a launcher may show any shape inside the middle circle of
 * 66 dp (the "safe zone"). In a 1024-pixel picture, its radius is 1024 × 33 / 108.
 */
const SAFE_RADIUS = (1024 * 33) / 108;
/** Faint enough to be the edge of a soft halo, not a part of the drawing. */
const VISIBLE = 8;

describe('the icon pictures', () => {
  it.each(ICONS.map((icon) => [icon.file, icon.size] as const))('%s is %d × %d, with an alpha channel', async (file, size) => {
    const meta = await sharp(path.join(ROOT, file)).metadata();
    expect([meta.format, meta.width, meta.height, meta.channels]).toEqual(['png', size, size, 4]);
  });

  it.each(['assets/images/icon.png', 'assets/images/adaptive-icon-background.png', 'store/icon-512.png', 'assets/images/favicon.png'])(
    '%s is a full square: no transparent pixel, no rounded corner',
    async (file) => {
      let seeThrough = 0;
      for (const [, , , alpha] of each(await pixels(file))) if (alpha !== 255) seeThrough++;
      expect(seeThrough).toBe(0);
    },
  );

  it('the store icon is under 1 MB (Google Play)', async () => {
    const bytes = await readFile(path.join(ROOT, 'store/icon-512.png'));
    expect(bytes.length).toBeLessThan(1024 * 1024);
  });

  it.each(['assets/images/adaptive-icon-foreground.png', 'assets/images/adaptive-icon-monochrome.png'])(
    '%s keeps everything inside the safe zone, so no mask cuts it',
    async (file) => {
      let outside = 0;
      let inside = 0;
      for (const [, , , alpha, x, y] of each(await pixels(file))) {
        if (alpha < VISIBLE) continue;
        if (Math.hypot(x + 0.5 - 512, y + 0.5 - 512) > SAFE_RADIUS) outside++;
        else inside++;
      }
      expect(outside).toBe(0);
      expect(inside).toBeGreaterThan(1000);
    },
  );

  it('the splash and the flame are transparent around the drawing (the colour behind is the app\'s)', async () => {
    for (const file of ['assets/images/splash-icon.png', 'assets/images/adaptive-icon-foreground.png']) {
      const all = await pixels(file);
      const corners = [0, all.width - 1, (all.height - 1) * all.width, all.height * all.width - 1];
      for (const p of corners) expect(all.data[p * 4 + 3]).toBe(0);
    }
  });

  it('the themed icon is one flat shape of one colour', async () => {
    const colours = new Set<string>();
    for (const [r, g, b, alpha] of each(await pixels('assets/images/adaptive-icon-monochrome.png'))) {
      if (alpha > 0) colours.add(`${r},${g},${b}`);
    }
    expect([...colours]).toHaveLength(1);
  });

  it('the notification icon is pure white on transparent (anything else shows as a white square)', async () => {
    let white = 0;
    let other = 0;
    for (const [r, g, b, alpha] of each(await pixels('assets/images/notification-icon.png'))) {
      if (alpha === 0) continue;
      if (r === 255 && g === 255 && b === 255) white++;
      else other++;
    }
    expect(other).toBe(0);
    // A flame, not a square: well under half of the 96 × 96 pixels.
    expect(white).toBeGreaterThan(500);
    expect(white).toBeLessThan((96 * 96) / 2);
  });

  it.each(ICONS.map((icon) => [icon.file, icon] as const))('%s is what "npm run icons" makes of its SVG', async (file, icon) => {
    const made = await sharp(await render(icon.from, icon.size)).raw().toBuffer();
    const kept = (await pixels(file)).data;
    expect(made.length).toBe(kept.length);
    let largest = 0;
    for (let i = 0; i < made.length; i++) largest = Math.max(largest, Math.abs(made[i] - kept[i]));
    // Identical with the sharp of package-lock.json; a point or two of rounding is allowed.
    expect(largest).toBeLessThanOrEqual(2);
  });
});
