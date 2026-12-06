/**
 * Makes every picture of the app's icon from the candle, the architect's drawing of 3 Dec 2026
 * (docs/phases/phase-11.md, section 1). The sources are the SVG files in tools/assets/candle/.
 *
 *   npm run icons                                       makes the eight pictures below
 *   npm run icons -- --sheet docs/screens/phase-11/icons.png
 *                                                       also draws them all on one page, small and
 *                                                       large, to check them by eye (sheet.ts)
 *
 * The pictures are committed. Never edit them by hand: change an SVG, run this, commit both.
 * icons.test.ts checks what matters about the committed files (sizes, transparency, the safe zone,
 * the white notification icon, the flat themed icon).
 *
 * CAREFUL: every picture named in app.config.ts is part of the build's fingerprint. Running this
 * again after a store release changes nothing if the SVGs did not change (the same sharp makes the
 * same bytes), but a changed picture means a NEW BUILD.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import sharp from 'sharp';

const ROOT = path.join(__dirname, '..', '..');
export const CANDLE_DIR = path.join(__dirname, 'candle');

export type Icon = {
  /** Where the picture goes, from the top of the repository. */
  file: string;
  /** Its source in tools/assets/candle/. */
  from: string;
  /** Width and height in pixels. */
  size: number;
  /** What it is for, said when it is made. */
  what: string;
};

/** The pictures, as the brief lists them. app.config.ts names the first seven. */
export const ICONS: Icon[] = [
  { file: 'assets/images/icon.png', from: 'icon.svg', size: 1024, what: 'the app icon, a full square' },
  { file: 'assets/images/adaptive-icon-foreground.png', from: 'flame.svg', size: 1024, what: "Android's launcher: the flame, on transparent" },
  { file: 'assets/images/adaptive-icon-background.png', from: 'ground.svg', size: 1024, what: "Android's launcher: the ground and its halo" },
  { file: 'assets/images/adaptive-icon-monochrome.png', from: 'monochrome.svg', size: 1024, what: "Android 13's themed icons: one flat shape" },
  { file: 'assets/images/splash-icon.png', from: 'splash.svg', size: 1024, what: 'the splash: the flame and a soft halo, on transparent' },
  { file: 'assets/images/notification-icon.png', from: 'notification.svg', size: 96, what: 'the status bar: white on transparent' },
  { file: 'assets/images/favicon.png', from: 'icon.svg', size: 96, what: "the web preview's tab" },
  { file: 'store/icon-512.png', from: 'icon.svg', size: 512, what: "Google Play's icon, 32-bit, a full square" },
];

/**
 * One SVG drawn at exactly `size` pixels. The SVG is drawn at that size (not drawn large and then
 * shrunk), so small pictures stay sharp. Always with an alpha channel: a "32-bit PNG", which is
 * what Google Play asks for, and what Android expects of the transparent layers.
 */
export async function render(svgFile: string, size: number): Promise<Buffer> {
  const svg = await readFile(path.join(CANDLE_DIR, svgFile));
  const { width } = await sharp(svg).metadata();
  if (!width) throw new Error(`${svgFile} has no width.`);
  // sharp draws an SVG at 72 dots per inch: this density gives exactly `size` pixels.
  const density = (72 * size) / width;
  return sharp(svg, { density })
    .resize(size, size) // only guards against rounding: the drawing is already this size
    .ensureAlpha()
    .png({ compressionLevel: 9, adaptiveFiltering: false, palette: false })
    .toBuffer();
}

export async function makeIcons(): Promise<void> {
  for (const icon of ICONS) {
    const bytes = await render(icon.from, icon.size);
    const out = path.join(ROOT, icon.file);
    await mkdir(path.dirname(out), { recursive: true });
    await writeFile(out, bytes);
    console.log(`${icon.file}: ${icon.size} × ${icon.size}, ${Math.round(bytes.length / 1024)} KB (${icon.what})`);
  }
}

// Only when this file is the one being run (not when a test imports it).
if (require.main === module) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--sheet');
  const sheet = at >= 0 ? args[at + 1] : undefined;
  if (at >= 0 && !sheet) {
    console.error('Say where the sheet goes: npm run icons -- --sheet docs/screens/phase-11/icons.png');
    process.exit(1);
  }
  makeIcons()
    .then(async () => {
      if (!sheet) return;
      const { makeSheet } = await import('./sheet');
      await makeSheet(path.resolve(ROOT, sheet));
      console.log(`${sheet}: every size on one page, to look at next to docs/phases/phase-11/icon/reference/sizes.png`);
    })
    .catch((error: unknown) => {
      console.error(error);
      process.exit(1);
    });
}
