// Takes the phone pictures for Google Play's listing (Phase 11; used for real in Phase 13, once
// Maria's own content is in: sample content must never be in the listing).
//
//   npm run content:build && npm run build:web     first, as for npm run shots
//   npm run store:shots                            → store/screenshots/1-today.png … 6-journal.png
//   npm run store:shots -- --out <folder>          somewhere else (Phase 11 drew a draft into
//                                                  docs/screens/phase-11/store-draft/)
//   npm run store:shots -- --light                 the light theme (dark otherwise)
//   npm run store:shots -- --demo                  with sample progress: candles lit, a series
//                                                  begun, journal pages (in memory only)
//
// Six pictures, 1080 × 1920 each (a 9:16 phone, no frame, no added words), made by the shots tool
// (tools/shots.mjs, with --store): Today, a lesson, Practice, the Breathe player, a sitting and the
// Journal. They show what the STORE app shows: the published content (content.json), no drafts.
// The lesson is the featured one (else one with a video, else the first); the breath is the first
// exercise; the sitting is the first published guided sitting, else the timer. The players are
// drawn still, at a calm moment (their "show" setting, preview and web only).
// Chrome is found through the environment variable CHROME_PATH, as for npm run shots.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const args = process.argv.slice(2);
const outAt = args.indexOf('--out');
const out = outAt >= 0 ? args[outAt + 1] : join('store', 'screenshots');
const scheme = args.includes('--light') ? 'light' : 'dark';
const demo = args.includes('--demo');

const contentFile = join(root, 'dist-site', 'content', 'v1', 'content.json');
if (!existsSync(join(root, 'dist', 'index.html'))) {
  console.error('The web export is missing. Run "npm run build:web" first.');
  process.exit(1);
}
if (!existsSync(contentFile)) {
  console.error('The content is missing. Run "npm run content:build" first.');
  process.exit(1);
}
const content = JSON.parse(readFileSync(contentFile, 'utf8'));

const lessons = content.lessons ?? [];
const lesson = lessons.find((l) => l.featured) ?? lessons.find((l) => l.video) ?? lessons[0];
const breath = (content.breath ?? [])[0];
const sitting = (content.meditations ?? [])[0];
if (!lesson) {
  console.error('The content has no lesson: nothing to show on the lesson picture.');
  process.exit(1);
}

// The players count ten seconds of settling in before the bell (SETTLE_MS in
// src/meditate/session.ts). A guided sitting is drawn four seconds after its first line appears;
// the timer while its settle-in words still show (later, the room is dark and empty).
const SETTLE_S = 10;
const firstLine = sitting?.lines?.[0]?.at;
const sitRoute = sitting
  ? `/sit-play/${sitting.slug}?show=${(SETTLE_S + (typeof firstLine === 'number' ? firstLine : 30)) * 1000 + 4000}`
  : '/sit-play/timer?minutes=5&show=5000';

const shots = [
  ['1-today', '/:seen'],
  ['2-lesson', `/lesson/${lesson.slug}`],
  ['3-practice', '/practice'],
  // Fourteen seconds into the player: past the bell, in the middle of a breath.
  ...(breath ? [['4-breathe', `/breath-play/${breath.slug}?minutes=3&show=14000`]] : []),
  ['5-sit', sitRoute],
  ['6-journal', '/journal'],
];

const routes = shots.map(([name, route]) => `${route}:as=${name}:${scheme}${demo ? ':demo' : ''}`);
const run = spawnSync(process.execPath, [join(root, 'tools', 'shots.mjs'), 'store', '--store', '--out', out, ...routes], {
  cwd: root,
  stdio: 'inherit',
});
if (run.status !== 0) process.exit(run.status ?? 1);
console.log(`Six pictures for Google Play in ${out}/ (1080 × 1920, ${scheme}${demo ? ', with sample progress' : ''}). Look at each one before uploading.`);
