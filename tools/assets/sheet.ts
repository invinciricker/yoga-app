/**
 * Draws every picture of the icon on one page, at the sizes people will meet them, on the model of
 * the architect's docs/phases/phase-11/icon/reference/sizes.png. Made from the committed files in
 * assets/images/ and store/ (not from the SVGs), so it shows what the app really carries.
 *
 *   npm run icons -- --sheet docs/screens/phase-11/icons.png
 *
 * Each picture is shrunk to its size first, then placed pixel for pixel: what is blurry here is
 * blurry on the phone. The launcher's pictures are made as Android makes them: the ground, the
 * flame on top, the middle two thirds kept (72 of 108 dp), then cut by a circle or a rounded square.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import sharp from 'sharp';

const ROOT = path.join(__dirname, '..', '..');
const read = (file: string) => readFile(path.join(ROOT, file));

const WIDTH = 1500;
const HEIGHT = 760;
const PAGE = '#1B1B1B';
const LABEL = '#C9C3B6';
const FONT = 'DejaVu Sans, sans-serif';

/** A picture shrunk to `size`, as a data address for the page. */
async function shrunk(bytes: Buffer, size: number): Promise<string> {
  const png = await sharp(bytes).resize(size, size, { kernel: 'lanczos3' }).png().toBuffer();
  return `data:image/png;base64,${png.toString('base64')}`;
}

/** What a launcher shows: the two layers, the middle 72 of 108 dp, at `size` pixels. */
async function launcherFace(size: number): Promise<string> {
  const ground = await read('assets/images/adaptive-icon-background.png');
  const flame = await read('assets/images/adaptive-icon-foreground.png');
  const whole = await sharp(ground).composite([{ input: flame }]).png().toBuffer();
  const side = Math.round((1024 * 72) / 108);
  const edge = Math.round((1024 - side) / 2);
  const middle = await sharp(whole).extract({ left: edge, top: edge, width: side, height: side }).png().toBuffer();
  return shrunk(middle, size);
}

/** The themed icon (Android 13 and later): the flat shape, its middle, tinted like Android does. */
async function themedFace(size: number, tint: string): Promise<string> {
  const shape = await read('assets/images/adaptive-icon-monochrome.png');
  const side = Math.round((1024 * 72) / 108);
  const edge = Math.round((1024 - side) / 2);
  const middle = await sharp(shape).extract({ left: edge, top: edge, width: side, height: side }).png().toBuffer();
  const alpha = await sharp(middle).resize(size, size, { kernel: 'lanczos3' }).extractChannel('alpha').toBuffer();
  const tinted = await sharp({ create: { width: size, height: size, channels: 3, background: tint } })
    .joinChannel(alpha)
    .png()
    .toBuffer();
  return `data:image/png;base64,${tinted.toString('base64')}`;
}

/** The notification icon as the status bar shows it, tinted. */
async function tintedNotification(size: number, tint: string): Promise<string> {
  const alpha = await sharp(await read('assets/images/notification-icon.png'))
    .resize(size, size, { kernel: 'lanczos3' })
    .extractChannel('alpha')
    .toBuffer();
  const tinted = await sharp({ create: { width: size, height: size, channels: 3, background: tint } })
    .joinChannel(alpha)
    .png()
    .toBuffer();
  return `data:image/png;base64,${tinted.toString('base64')}`;
}

const image = (href: string, x: number, y: number, size: number, clip?: string) =>
  `<image href="${href}" x="${x}" y="${y}" width="${size}" height="${size}"${clip ? ` clip-path="url(#${clip})"` : ''}/>`;
const label = (text: string, x: number, y: number, color = LABEL, size = 17) =>
  `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" fill="${color}">${text}</text>`;
/** A rounded square of `size` at x, y, with Google Play's corners (a fifth of the side). */
const roundClip = (id: string, x: number, y: number, size: number, share = 0.2) =>
  `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${size * share}"/></clipPath>`;
const circleClip = (id: string, x: number, y: number, size: number) =>
  `<clipPath id="${id}"><circle cx="${x + size / 2}" cy="${y + size / 2}" r="${size / 2}"/></clipPath>`;

export async function makeSheet(out: string): Promise<void> {
  const store = await read('store/icon-512.png');
  const icon = await read('assets/images/icon.png');
  const favicon = await read('assets/images/favicon.png');
  const splash = await read('assets/images/splash-icon.png');
  const notification = await read('assets/images/notification-icon.png');

  const clips: string[] = [];
  const parts: string[] = [];

  // Row 1: Google Play's icon at four sizes (the store rounds its corners itself).
  const storeSizes: [number, number, number][] = [
    [300, 30, 40],
    [192, 370, 94],
    [96, 602, 142],
    [48, 738, 166],
  ];
  for (const [size, x, y] of storeSizes) {
    const id = `store${size}`;
    clips.push(roundClip(id, x, y, size));
    parts.push(image(await shrunk(store, size), x, y, size, id));
  }
  parts.push(label('store 512', 30, 366), label('store 192', 370, 366), label('store 96', 602, 366), label('store 48', 738, 366));

  // The launcher, on a dark and a light wallpaper: circle and rounded-square masks, 112 and 56 px.
  const big = await launcherFace(112);
  const small = await launcherFace(56);
  for (const [x, wall, ink] of [
    [860, '#25303F', '#F3ECDD'],
    [1170, '#E8E4DA', '#1E1E1E'],
  ] as [number, string, string][]) {
    parts.push(`<rect x="${x}" y="40" width="290" height="300" rx="20" fill="${wall}"/>`);
    const spots: [string, number, number, number][] = [
      [big, x + 24, 70, 112],
      [big, x + 154, 70, 112],
      [small, x + 52, 220, 56],
      [small, x + 182, 220, 56],
    ];
    spots.forEach(([face, sx, sy, size], i) => {
      const id = `launch${x}-${i}`;
      clips.push(i % 2 === 0 ? circleClip(id, sx, sy, size) : roundClip(id, sx, sy, size, 0.3));
      parts.push(image(face, sx, sy, size, id));
    });
    parts.push(label('Yoga with Maria', x + 24, 318, ink));
  }
  parts.push(label('launcher: circle and squircle masks, 112 and 56 px', 860, 366));

  // Row 2: the themed icon (Android 13 and later), the splash, the notification, the small ones.
  clips.push(circleClip('themed', 30, 410, 140));
  parts.push(`<circle cx="100" cy="480" r="70" fill="#DDE5D3"/>`);
  parts.push(image(await themedFace(140, '#2F4A2C'), 30, 410, 140, 'themed'));
  parts.push(label('themed (Android 13+)', 30, 586));

  parts.push(`<rect x="240" y="390" width="220" height="300" fill="#0C1311"/>`);
  parts.push(image(await shrunk(splash, 200), 250, 440, 200));
  parts.push(label('splash, 200 wide', 240, 716));

  parts.push(`<rect x="500" y="430" width="420" height="64" fill="#1E2028"/>`);
  parts.push(label('18:42', 516, 468, '#F3ECDD', 18));
  parts.push(image(await tintedNotification(24, '#E3B45E'), 598, 450, 24));
  parts.push(image(await shrunk(notification, 24), 654, 450, 24));
  parts.push(label('notification: as Android tints it, and the white file', 500, 526));

  clips.push(roundClip('icon48', 1060, 430, 48));
  parts.push(image(await shrunk(icon, 48), 1060, 430, 48, 'icon48'));
  parts.push(image(await shrunk(favicon, 32), 1130, 438, 32));
  parts.push(image(await shrunk(favicon, 16), 1180, 446, 16));
  parts.push(label('48, favicon 32 and 16', 1060, 526));

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
  <defs>${clips.join('')}</defs>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="${PAGE}"/>
  ${parts.join('\n  ')}
</svg>`;
  await sharp(Buffer.from(svg)).png().toFile(out);
}
