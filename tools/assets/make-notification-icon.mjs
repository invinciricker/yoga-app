// Makes Android's small notification icon (Phase 10): the disc of the app's icon as a plain
// silhouette, white on transparent, 96 × 96. Android draws only its shape (in the status bar, and
// tinted with the gold of app.config.ts in the notification itself), so it has no halo and no colour.
// Run once (the picture is committed):  node tools/assets/make-notification-icon.mjs
// Phase 11 redraws it with the real icon. Kept apart from make-icons.mjs on purpose: running that
// script again could change the other pictures by a few bytes, and every picture named in
// app.config.ts is part of the build's fingerprint.
import { Buffer } from 'node:buffer';

import sharp from 'sharp';

const SIZE = 96;
// Android's status-bar icons are 24 dp with 2 dp of room on each side: the disc keeps inside the
// middle 20 dp (80 of 96 pixels), a little smaller so it sits as quietly as the small letters there.
const RADIUS = 36;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}">
  <circle cx="${SIZE / 2}" cy="${SIZE / 2}" r="${RADIUS}" fill="#FFFFFF"/>
</svg>`;

const out = new URL('../../assets/images/notification-icon.png', import.meta.url).pathname;
await sharp(Buffer.from(svg)).png().toFile(out);
console.log('made assets/images/notification-icon.png');
