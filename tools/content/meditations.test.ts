/**
 * Tests of the guided sittings in the content check, the content build and the app's reader
 * (docs/phases/phase-8.md, section 1, and "Watch out for" 5). Each bad example copies the valid
 * tree, adds the four sittings of docs/phases/phase-8/meditations/, breaks ONE thing, then reads
 * the sentence the owner would see.
 */
import { cp, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { contentFile, meditation, readableMeditations, secondsOfSitTime, sitTimeText } from '../../shared/content-schema';
import { buildContent } from './build';
import { formatProblem } from './problems';
import { readContent } from './read';

const VALID = path.join(__dirname, '__fixtures__', 'valid');
const ARCHITECT = path.join(__dirname, '..', '..', 'docs', 'phases', 'phase-8', 'meditations');
const SLUGS = ['arriving', 'before-sleep', 'body-scan', 'kindness'];
const NOW = new Date('2026-11-29T12:00:00Z');

let tmp: string;
beforeAll(async () => {
  tmp = await mkdtemp(path.join(os.tmpdir(), 'ywm-sit-'));
});
afterAll(async () => {
  await rm(tmp, { recursive: true, force: true });
});

let counter = 0;
/** The valid tree with the four sittings, as content/meditations/<slug>/meditation.yaml. */
async function treeWithSittings(): Promise<string> {
  const dir = path.join(tmp, `d${counter++}`);
  await cp(VALID, dir, { recursive: true });
  for (const slug of SLUGS) {
    await mkdir(path.join(dir, 'meditations', slug), { recursive: true });
    await cp(path.join(ARCHITECT, `${slug}.yaml`), path.join(dir, 'meditations', slug, 'meditation.yaml'));
  }
  return dir;
}

/** Replaces text in one sitting of a tree (the text must be there). */
async function edit(dir: string, slug: string, from: string | RegExp, to: string): Promise<void> {
  const file = path.join(dir, 'meditations', slug, 'meditation.yaml');
  const before = await readFile(file, 'utf8');
  const after = before.replace(from, to);
  if (after === before) throw new Error(`Nothing to replace: ${String(from)}`);
  await writeFile(file, after);
}

/** The problems after one change to one sitting, as the owner reads them. */
async function problemsAfter(slug: string, from: string | RegExp, to: string): Promise<string[]> {
  const dir = await treeWithSittings();
  await edit(dir, slug, from, to);
  const { problems } = await readContent(dir, 'content');
  return problems.map(formatProblem);
}

const ARRIVING = 'content/meditations/arriving/meditation.yaml';
const KINDNESS = 'content/meditations/kindness/meditation.yaml';

describe('the content check of a guided sitting', () => {
  it('accepts the four sittings written by the architect', async () => {
    const { loaded, problems } = await readContent(await treeWithSittings(), 'content');
    expect(problems.map(formatProblem)).toEqual([]);
    expect(loaded?.meditations.map((m) => m.slug)).toEqual(SLUGS);
  });

  it('refuses a folder named timer: the name belongs to the quiet timer', async () => {
    const dir = await treeWithSittings();
    await rename(path.join(dir, 'meditations', 'arriving'), path.join(dir, 'meditations', 'timer'));
    const { problems } = await readContent(dir, 'content');
    expect(problems.map(formatProblem)).toEqual([
      'content/meditations/timer: The name "timer" belongs to the app\'s own quiet timer: give this sitting another name.',
    ]);
  });

  it('refuses a folder whose name is not a slug, and one without its file', async () => {
    const dir = await treeWithSittings();
    await rename(path.join(dir, 'meditations', 'kindness'), path.join(dir, 'meditations', 'Kind_ness'));
    await mkdir(path.join(dir, 'meditations', 'empty'));
    const { problems } = await readContent(dir, 'content');
    expect(problems.map(formatProblem)).toEqual([
      expect.stringMatching(/^content\/meditations\/Kind_ness: The name of this folder may only have lowercase letters/),
      'content/meditations/empty: This folder has no meditation.yaml: add it, or delete the folder.',
    ]);
  });

  it('refuses YAML that cannot be read, with its line', async () => {
    expect(await problemsAfter('arriving', 'title: Arriving', 'title: "Arriving')).toEqual([
      expect.stringMatching(/^content\/meditations\/arriving\/meditation.yaml \(line \d+\): The lines cannot be read/),
    ]);
  });

  it('refuses minutes that are not a whole number from 3 to 30', async () => {
    const sentence = (found: string) => `${ARRIVING}: "minutes" is ${found}: a sitting lasts a whole number of minutes from 3 to 30.`;
    expect(await problemsAfter('arriving', 'minutes: 5', 'minutes: 2')).toEqual([sentence('2')]);
    expect(await problemsAfter('arriving', 'minutes: 5', 'minutes: 31')).toEqual([sentence('31')]);
    expect(await problemsAfter('arriving', 'minutes: 5', 'minutes: 5.5')).toEqual([sentence('5.5')]);
    expect(await problemsAfter('arriving', 'minutes: 5', 'minutes: five')).toEqual([sentence('"five"')]);
    expect(await problemsAfter('arriving', 'minutes: 5\n', '')).toEqual([
      `${ARRIVING}: "minutes" is missing: add how long the sitting lasts, a whole number from 3 to 30.`,
    ]);
    expect(await problemsAfter('arriving', 'minutes: 5', 'minutes: 30')).toEqual([]);
  });

  it('refuses an "at" that is not minutes and seconds as text, and shows how', async () => {
    expect(await problemsAfter('arriving', 'at: "0:25"', 'at: 25')).toEqual([
      `${ARRIVING}: Line 2: "at" must be minutes and seconds from the start bell, in quotes, like at: "1:30" (found 25).`,
    ]);
    expect(await problemsAfter('arriving', 'at: "0:25"', 'at: "0:25s"')).toEqual([
      `${ARRIVING}: Line 2: "at" must be minutes and seconds from the start bell, in quotes, like at: "1:30" (found "0:25s").`,
    ]);
    expect(await problemsAfter('arriving', '  - at: "0:25"\n    text:', '  - text:')).toEqual([
      `${ARRIVING}: Line 2 has no "at": add when it appears, in minutes and seconds from the start bell, in quotes, like at: "1:30".`,
    ]);
  });

  it('refuses a first line before 0:05: the bell rings first', async () => {
    expect(await problemsAfter('arriving', 'at: "0:05"', 'at: "0:04"')).toEqual([
      `${ARRIVING}: Line 1 comes at 0:04: the bell rings first, so the first line comes at "0:05" or later.`,
    ]);
  });

  it('refuses a line less than 15 seconds after the one before, or not after it', async () => {
    expect(await problemsAfter('arriving', 'at: "0:25"', 'at: "0:19"')).toEqual([
      `${ARRIVING}: Line 2 comes at 0:19, 14 seconds after line 1: leave at least 15 seconds between two lines.`,
    ]);
    expect(await problemsAfter('arriving', 'at: "0:25"', 'at: "0:20"')).toEqual([]);
    expect(await problemsAfter('arriving', 'at: "0:50"', 'at: "0:20"')).toEqual([
      `${ARRIVING}: Line 3 comes at 0:20, not after line 2 (0:25): the lines go in time order.`,
    ]);
  });

  it('refuses a line less than 30 seconds before the end, and one after it', async () => {
    // Arriving lasts 5 minutes: its last line may come at 4:30 at the latest.
    expect(await problemsAfter('arriving', 'at: "4:30"', 'at: "4:31"')).toEqual([
      `${ARRIVING}: Line 9 comes at 4:31, 29 seconds before the end (5:00): the last line comes at least 30 seconds before the end, so the bell follows a moment of quiet.`,
    ]);
    expect(await problemsAfter('arriving', 'at: "4:30"', 'at: "6:00"')).toEqual([
      `${ARRIVING}: Line 9 comes at 6:00, after the end of the sitting (5:00): the last line comes at least 30 seconds before the end.`,
    ]);
  });

  it('refuses more than 40 lines, and a line over 160 characters', async () => {
    const many = Array.from({ length: 41 }, (_, i) => `  - at: "${sitTimeText(5 + i * 15)}"\n    text: "Line ${i + 1}."`).join('\n');
    expect(await problemsAfter('arriving', /lines:\n[\s\S]*?\n\nwhy:/, `lines:\n${many}\n\nwhy:`)).toEqual([
      `${ARRIVING}: "lines" has too many items: 40 at most (it has 41).`,
    ]);
    const long = 'A'.repeat(161);
    expect(await problemsAfter('arriving', '"Let the counting go. Just breathing, just sitting."', `"${long}"`)).toEqual([
      `${ARRIVING}: In line 8: "text" is too long: 160 characters at most (it has 161).`,
    ]);
  });

  it('refuses an unknown posture, level or time of day', async () => {
    expect(await problemsAfter('arriving', 'posture: sit', 'posture: stand')).toEqual([
      `${ARRIVING}: "posture" must be sit or lie (found "stand").`,
    ]);
    expect(await problemsAfter('arriving', 'level: promising', 'level: proven')).toEqual([
      `${ARRIVING}: "level" in "why" must be strong, promising, early or traditional (found "proven").`,
    ]);
    expect(await problemsAfter('arriving', 'suggest: [morning]', 'suggest: [night]')).toEqual([
      `${ARRIVING}: item 1 of "suggest" must be morning, afternoon or evening (found "night").`,
    ]);
  });

  it('refuses a missing line, and a line it does not know', async () => {
    expect(await problemsAfter('kindness', 'goodFor: Warming up a cold day\n', '')).toEqual([
      `${KINDNESS}: "goodFor" is missing: add it to the file.`,
    ]);
    expect(await problemsAfter('kindness', 'order: 3', 'order: 3\nsteps: []')).toEqual([
      `${KINDNESS}: "steps" is not a line this kind of file understands: check the spelling, or remove it.`,
    ]);
    // Posture may be left out: the sitting is then sat.
    expect(await problemsAfter('kindness', 'posture: sit\n', '')).toEqual([]);
  });

  it('refuses a picture, a table or HTML in the Markdown', async () => {
    expect(await problemsAfter('kindness', 'Sit comfortably.\n', 'Sit comfortably.\n\n  ![A cushion](cushion.jpg)\n')).toEqual([
      `${KINDNESS}: In "how": A picture cannot be used in a sitting's text.`,
    ]);
    const html = await problemsAfter('kindness', 'Sit comfortably.\n', 'Sit comfortably.\n\n  <b>Bold</b>\n');
    expect(html).toEqual([expect.stringContaining(`${KINDNESS}: In "how":`)]);
  });

  it('refuses more than eight published sittings, and does not count drafts', async () => {
    const dir = await treeWithSittings();
    // Nine published: the four, published, and five more.
    for (const slug of SLUGS) await edit(dir, slug, 'draft: true\n', '');
    for (const slug of ['one', 'two', 'three', 'four', 'five']) {
      await mkdir(path.join(dir, 'meditations', slug));
      await cp(path.join(ARCHITECT, 'arriving.yaml'), path.join(dir, 'meditations', slug, 'meditation.yaml'));
      await edit(dir, slug, 'draft: true\n', '');
    }
    const { problems } = await readContent(dir, 'content');
    expect(problems.map(formatProblem)).toEqual([
      'content/meditations: 9 guided sittings are published: 8 at most, so that choosing stays easy. Add "draft: true" to one, or delete one.',
    ]);
    // One of them a draft again: eight published, and the check is content.
    await edit(dir, 'five', 'order: 1', 'order: 1\ndraft: true');
    expect((await readContent(dir, 'content')).problems).toEqual([]);
  });
});

describe('the content build of the guided sittings', () => {
  it('writes them by order, their times in seconds, their Markdown as blocks, the drafts in preview.json only', async () => {
    const dir = await treeWithSittings();
    await edit(dir, 'body-scan', 'draft: true\n', '');
    const result = await buildContent({ contentDir: dir, outDir: path.join(tmp, `out${counter++}`), now: NOW });
    if (!result.ok) throw new Error(result.problems.map(formatProblem).join('\n'));
    expect(result.content.meditations?.map((m) => m.slug)).toEqual(['body-scan']);
    expect(result.preview.meditations?.map((m) => m.slug)).toEqual(['arriving', 'body-scan', 'kindness', 'before-sleep']);
    expect(result.counts.meditations).toBe(1);
    expect(result.drafts).toContain(ARRIVING);

    const arriving = result.preview.meditations![0];
    expect(arriving.draft).toBe(true);
    expect(arriving.minutes).toBe(5);
    expect(arriving.posture).toBe('sit');
    expect(arriving.suggest).toEqual(['morning']);
    expect(arriving.lines.map((l) => l.at)).toEqual([5, 25, 50, 80, 115, 160, 205, 240, 270]);
    expect(arriving.lines[0].text).toBe('Sit so that you feel steady and awake. Let your hands rest wherever they are comfortable.');
    expect(arriving.how[0]).toEqual({ type: 'paragraph', spans: [expect.objectContaining({ text: expect.stringContaining('A short sitting to arrive') })] });
    expect(arriving.why.level).toBe('promising');
    expect(arriving.why.sources).toHaveLength(2);
    expect(result.preview.meditations![3]).toMatchObject({ slug: 'before-sleep', minutes: 12, posture: 'lie' });
    // Before sleep has no "suggest" on purpose: nothing is invented.
    expect('suggest' in result.preview.meditations![3]).toBe(false);

    // The app reads every one of them, every line kept.
    const read = contentFile.parse(JSON.parse(JSON.stringify(result.preview)));
    expect(read.meditations?.map((m) => [m.slug, m.lines.length])).toEqual([
      ['arriving', 9],
      ['body-scan', 13],
      ['kindness', 12],
      ['before-sleep', 12],
    ]);
  });
});

describe('the app reading guided sittings', () => {
  const sitting = (extra: Record<string, unknown> = {}) => ({
    slug: 'test',
    title: 'Test',
    summary: 'A test.',
    goodFor: 'Tests',
    order: 1,
    minutes: 5,
    posture: 'sit',
    how: [],
    lines: [{ at: 5, text: 'First.' }, { at: 60, text: 'Second.' }],
    why: { level: 'early', text: [], sources: ['A source.'] },
    ...extra,
  });

  it('leaves out WHOLE a sitting whose minutes it cannot read, and keeps the others', () => {
    const read = readableMeditations([
      sitting({ slug: 'new', minutes: '5 to 10' }),
      sitting({ slug: 'half', minutes: 4.5 }),
      sitting({ slug: 'none', minutes: undefined }),
      sitting({ slug: 'old' }),
    ]) as { slug: string }[];
    expect(read.map((m) => m.slug)).toEqual(['old']);
  });

  it('drops a line it cannot read, or one outside the sitting, and keeps the sitting', () => {
    const read = meditation.parse(
      sitting({
        lines: [
          { at: 60, text: 'Second.' },
          { at: '1:30', text: 'Written as text.' },
          { at: 5, text: 'First.' },
          { at: 90, words: 'A new kind of line.' },
          { at: 300, text: 'At the end bell.' },
          { at: -1, text: 'Before the start.' },
        ],
      }),
    );
    expect(read.lines).toEqual([{ at: 5, text: 'First.' }, { at: 60, text: 'Second.' }]);
  });

  it('keeps a sitting with no line it can read: the bells still keep the time', () => {
    expect(meditation.parse(sitting({ lines: [{ at: 'soon', text: 'x' }] })).lines).toEqual([]);
    expect(meditation.parse(sitting({ lines: 'none' })).lines).toEqual([]);
  });

  it('reads an unknown posture as sit, leaves out an unknown level, ignores unknown lines', () => {
    const read = meditation.parse(sitting({ posture: 'walk', why: { level: 'mixed', text: [], sources: [] }, voice: 'arriving.m4a' }));
    expect(read.posture).toBe('sit');
    expect(read.why.level).toBeUndefined();
    expect('voice' in read).toBe(false);
    expect(meditation.parse(sitting({ posture: undefined })).posture).toBe('sit');
    expect(meditation.parse(sitting({ posture: 'lie' })).posture).toBe('lie');
  });

  it('reads a file without meditations (built before Phase 8) as before', () => {
    const read = contentFile.safeParse({
      schemaVersion: 1,
      generatedAt: NOW.toISOString(),
      site: { appName: 'A', teacherFirstName: 'M' },
      studio: { name: 'M' },
      series: [],
      lessons: [],
      journal: [],
    });
    expect(read.success).toBe(true);
    expect(read.data?.meditations).toBeUndefined();
  });

  it('turns minutes and seconds into seconds, and back', () => {
    expect(secondsOfSitTime('0:05')).toBe(5);
    expect(secondsOfSitTime('11:00')).toBe(660);
    expect(secondsOfSitTime('1:60')).toBeUndefined();
    expect(secondsOfSitTime(90)).toBeUndefined();
    expect(sitTimeText(90)).toBe('1:30');
    expect(sitTimeText(660)).toBe('11:00');
  });
});
