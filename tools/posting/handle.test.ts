/**
 * The server function's work (Phase 12), on a copy of the real content/ folder in memory: every
 * kind of change Maria's phone can ask for, then the REAL content check (tools/content/read.ts)
 * on the result. A post from the phone must never stop the website from being published.
 */
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

import type { LessonFields, PageFields, PostRequest } from '../../supabase/functions/teacher-post/lib/contract';
import { base64FromBytes, readFrontmatter } from '../../supabase/functions/teacher-post/lib/files';
import { APP_MARK, handle } from '../../supabase/functions/teacher-post/lib/handle';
import { RepoError } from '../../supabase/functions/teacher-post/lib/repo';
import { formatProblem } from '../content/problems';
import { readContent } from '../content/read';
import { loadContent, memoryRepo, writeContent, type MemoryRepo } from './memoryRepo';

const CONTENT = path.join(__dirname, '..', '..', 'content');
const NOW = new Date('2026-12-07T09:00:00Z');

let start: Map<string, Uint8Array>;
let tmp: string;
let photo: string;
let counter = 0;

beforeAll(async () => {
  start = await loadContent(CONTENT);
  tmp = await mkdtemp(path.join(os.tmpdir(), 'ywm-posting-'));
  const jpeg = await sharp({ create: { width: 1600, height: 1000, channels: 3, background: '#7a5' } })
    .jpeg({ quality: 80 })
    .withExif({ IFD0: { Make: 'PhoneMaker' } })
    .toBuffer();
  photo = base64FromBytes(new Uint8Array(jpeg));
});
afterAll(async () => {
  await rm(tmp, { recursive: true, force: true });
});

const fresh = () => memoryRepo(start);
const run = (repo: MemoryRepo, request: unknown) => handle(request, { repo, now: NOW });
const text = (repo: MemoryRepo, p: string) => {
  const bytes = repo.files.get(p);
  return bytes === undefined ? undefined : new TextDecoder().decode(bytes);
};
const head = (repo: MemoryRepo, p: string) => readFrontmatter(text(repo, p) ?? '');

/** The real content check on the repository as it is now. */
async function check(repo: MemoryRepo) {
  const dir = path.join(tmp, `c${counter++}`);
  await writeContent(repo.files, dir);
  const { loaded, problems } = await readContent(dir, 'content');
  return { loaded, problems: problems.map(formatProblem) };
}

const lesson: LessonFields = {
  title: 'Morning flow: <hips> & *back*',
  summary: 'Twenty slow minutes to wake up the hips.',
  level: 'steady',
  minutes: 20,
  focus: ['hips', 'back', 'hips'],
  youtube: 'dQw4w9WgXcQ',
  props: ['Mat', 'Block'],
  flow: [
    { at: '0:00', name: 'Arriving', note: null },
    { at: null, name: "Child's pose", note: 'Knees wide' },
  ],
  note: 'Go slowly. Nothing to prove.',
  notify: true,
};

describe('a new lesson', () => {
  it('is one commit on main, with its photo, read back by the content check', async () => {
    const repo = fresh();
    const result = await run(repo, {
      action: 'lesson',
      fields: lesson,
      text: 'Roll out the mat.\n\n- Breathe\n- Move\n\n# Not a heading <b>',
      photo: { do: 'new', jpeg: photo, alt: 'Maria in a low lunge' },
    } satisfies PostRequest);
    expect(result).toEqual({ ok: true, slug: 'morning-flow-hips-back', commit: 'c1' });
    expect(repo.commits).toHaveLength(1);
    expect(repo.commits[0]!.message).toBe(`content: new lesson "Morning flow: <hips> & *back*" ${APP_MARK}`);

    const file = head(repo, 'content/lessons/morning-flow-hips-back/lesson.md');
    expect(file?.data).toEqual({
      title: 'Morning flow: <hips> & *back*',
      summary: 'Twenty slow minutes to wake up the hips.',
      published: '2026-12-07',
      level: 'steady',
      minutes: 20,
      focus: ['hips', 'back'],
      cover: 'cover.jpg',
      coverAlt: 'Maria in a low lunge',
      video: { provider: 'youtube', id: 'dQw4w9WgXcQ' },
      props: ['Mat', 'Block'],
      flow: [{ at: '0:00', name: 'Arriving' }, { name: "Child's pose", note: 'Knees wide' }],
      note: 'Go slowly. Nothing to prove.',
      notify: true,
    });
    // The photo left without its hidden details.
    const cover = repo.files.get('content/lessons/morning-flow-hips-back/cover.jpg')!;
    expect(Buffer.from(cover).includes(Buffer.from('PhoneMaker'))).toBe(false);

    const { loaded, problems } = await check(repo);
    expect(problems).toEqual([]);
    const made = loaded!.lessons.find((l) => l.slug === 'morning-flow-hips-back')!;
    expect(made.data.title).toBe('Morning flow: <hips> & *back*');
    expect(made.body).toEqual([
      { type: 'paragraph', spans: [{ text: 'Roll out the mat.' }] },
      { type: 'list', ordered: false, items: [[{ text: 'Breathe' }], [{ text: 'Move' }]] },
      { type: 'paragraph', spans: [{ text: '# Not a heading <b>' }] },
    ]);
  });

  it('gets a free name when the title is taken, and needs no text or photo', async () => {
    const repo = fresh();
    const request = { action: 'lesson', fields: { ...lesson, title: 'Evening wind-down', youtube: null, flow: [], props: [], note: null, notify: false }, photo: { do: 'none' } };
    expect(await run(repo, request)).toMatchObject({ ok: true, slug: 'evening-wind-down-2' });
    const data = head(repo, 'content/lessons/evening-wind-down-2/lesson.md')!.data;
    expect(data).not.toHaveProperty('video');
    expect(data).not.toHaveProperty('notify');
    expect(data).not.toHaveProperty('flow');
    expect((await check(repo)).problems).toEqual([]);
  });
});

describe('changing a lesson', () => {
  it('keeps what the phone does not manage (series, order, aura, featured) and the text when not sent', async () => {
    const repo = fresh();
    const before = head(repo, 'content/lessons/evening-wind-down/lesson.md')!;
    const result = await run(repo, {
      action: 'lesson',
      slug: 'evening-wind-down',
      fields: { ...lesson, title: 'Evening wind-down, slower', youtube: null, notify: undefined },
      photo: { do: 'keep' },
    });
    expect(result).toMatchObject({ ok: true, slug: 'evening-wind-down' });
    const after = head(repo, 'content/lessons/evening-wind-down/lesson.md')!;
    expect(after.data).toMatchObject({ title: 'Evening wind-down, slower', series: 'seven-evenings-of-rest', order: 1, aura: 'dusk', featured: true, published: '2026-11-16' });
    expect(after.data.sample).toBe(true); // its example text is still there
    expect(after.data).not.toHaveProperty('video');
    expect(after.body).toBe(before.body);
    expect(repo.commits[0]!.message).toBe(`content: lesson "Evening wind-down, slower" changed ${APP_MARK}`);
    expect((await check(repo)).problems).toEqual([]);
  });

  it('is no longer a sample once her own text replaces the example text', async () => {
    const repo = fresh();
    await run(repo, { action: 'lesson', slug: 'evening-wind-down', fields: lesson, text: 'My own words.', photo: { do: 'keep' } });
    const after = head(repo, 'content/lessons/evening-wind-down/lesson.md')!;
    expect(after.data).not.toHaveProperty('sample');
    expect(after.body).toBe('My own words.\n');
  });

  it('keeps a video from our own hosting when the phone sends no YouTube link', async () => {
    const repo = fresh();
    const p = 'content/lessons/breath-before-sleep/lesson.md';
    repo.files.set(p, new TextEncoder().encode(text(repo, p)!.replace('order: 2', 'order: 2\nvideo:\n  provider: file\n  src: v/x.mp4')));
    await run(repo, { action: 'lesson', slug: 'breath-before-sleep', fields: { ...lesson, youtube: null }, photo: { do: 'keep' } });
    expect(head(repo, p)!.data.video).toEqual({ provider: 'file', src: 'v/x.mp4' });
  });

  it('replaces, then removes, the photo', async () => {
    const repo = fresh();
    const folder = 'content/lessons/slow-morning-flow/';
    await run(repo, { action: 'lesson', slug: 'slow-morning-flow', fields: lesson, photo: { do: 'new', jpeg: photo, alt: 'A mat by a window' } });
    expect(repo.files.has(`${folder}cover.jpg`)).toBe(true);
    expect((await check(repo)).problems).toEqual([]);
    await run(repo, { action: 'lesson', slug: 'slow-morning-flow', fields: lesson, photo: { do: 'keep', alt: 'Another description' } });
    expect(head(repo, `${folder}lesson.md`)!.data.coverAlt).toBe('Another description');
    await run(repo, { action: 'lesson', slug: 'slow-morning-flow', fields: lesson, photo: { do: 'none' } });
    expect(repo.files.has(`${folder}cover.jpg`)).toBe(false);
    expect(head(repo, `${folder}lesson.md`)!.data).not.toHaveProperty('cover');
    expect(head(repo, `${folder}lesson.md`)!.data).not.toHaveProperty('coverAlt');
    expect((await check(repo)).problems).toEqual([]);
  });

  it('says so when the lesson is not there', async () => {
    expect(await run(fresh(), { action: 'lesson', slug: 'no-such-lesson', fields: lesson, photo: { do: 'keep' } })).toEqual({ ok: false, problem: 'notFound' });
  });
});

describe('tips and notes', () => {
  it('posts a tip with a photo and a sentence for Today', async () => {
    const repo = fresh();
    const result = await run(repo, {
      action: 'entry',
      fields: { kind: 'tip', title: 'Soften the jaw', summary: 'Check the jaw first.', quote: 'Let the teeth part.', notify: false },
      text: 'When a pose gets hard, the jaw tightens first.',
      photo: { do: 'new', jpeg: photo, alt: 'A relaxed face' },
    });
    expect(result).toMatchObject({ ok: true, slug: 'soften-the-jaw-2' });
    const { loaded, problems } = await check(repo);
    expect(problems).toEqual([]);
    expect(loaded!.journal.find((e) => e.slug === 'soften-the-jaw-2')!.data).toMatchObject({ kind: 'tip', quote: 'Let the teeth part.' });
  });

  it('needs some text', async () => {
    const fields = { kind: 'note', title: 'A note', summary: 'Short.', quote: null };
    expect(await run(fresh(), { action: 'entry', fields, text: '  \n ', photo: { do: 'none' } })).toEqual({ ok: false, problem: 'invalid', field: 'text' });
    expect(await run(fresh(), { action: 'entry', fields, photo: { do: 'none' } })).toEqual({ ok: false, problem: 'invalid', field: 'text' });
  });

  it('changes a note and keeps the lessons it points to', async () => {
    const repo = fresh();
    await run(repo, {
      action: 'entry',
      slug: 'why-we-slow-down',
      fields: { kind: 'note', title: 'Why we slow down', summary: 'Nothing to prove.', quote: null },
      text: 'New words.',
      photo: { do: 'keep' },
    });
    const data = head(repo, 'content/journal/why-we-slow-down/entry.md')!.data;
    expect(data).toMatchObject({ related: ['evening-wind-down'], aura: 'candle' });
    expect(data).not.toHaveProperty('quote');
    expect((await check(repo)).problems).toEqual([]);
  });
});

describe('taking a post away', () => {
  it('takes a lesson away, and out of the notes that point to it', async () => {
    const repo = fresh();
    const result = await run(repo, { action: 'delete', what: 'lesson', slug: 'evening-wind-down' });
    expect(result).toMatchObject({ ok: true });
    expect([...repo.files.keys()].some((p) => p.startsWith('content/lessons/evening-wind-down/'))).toBe(false);
    expect(head(repo, 'content/journal/why-we-slow-down/entry.md')!.data).not.toHaveProperty('related');
    expect(repo.commits[0]!.message).toBe(`content: lesson "Evening wind-down" taken away ${APP_MARK}`);
    expect((await check(repo)).problems).toEqual([]);
  });

  it('takes every sample away and the content still passes', async () => {
    const repo = fresh();
    for (const slug of ['evening-wind-down', 'breath-before-sleep', 'slow-morning-flow']) {
      expect(await run(repo, { action: 'delete', what: 'lesson', slug })).toMatchObject({ ok: true });
    }
    for (const slug of ['soften-the-jaw', 'why-we-slow-down']) {
      expect(await run(repo, { action: 'delete', what: 'entry', slug })).toMatchObject({ ok: true });
    }
    expect((await check(repo)).problems).toEqual([]);
  });

  it('says so when there is nothing to take away', async () => {
    expect(await run(fresh(), { action: 'delete', what: 'entry', slug: 'nothing-here' })).toEqual({ ok: false, problem: 'notFound' });
  });
});

describe("Maria's page", () => {
  const page: PageFields = {
    name: 'Maria Wanjiru',
    tagline: 'Hatha yoga · Nairobi',
    benefits: [{ icon: 'moon', title: 'Sleep more deeply', text: 'Slow breathing tells the body the day is over.' }],
    classes: [
      { day: 'tue', start: '18:30', end: '19:45', name: 'Evening flow', level: 'All levels' },
      { day: 'sat', start: '08:00', end: null, name: 'Morning class', level: null },
    ],
    location: { name: 'The Garden Studio', address: 'Ngong Road, Nairobi', mapsUrl: 'https://maps.app.goo.gl/abc123' },
    pricing: 'First class free.',
    contact: { whatsapp: '+254712345678', phone: null, instagram: 'maria.yoga', email: null, website: null },
  };

  it('writes her page with her portrait, read back by the content check', async () => {
    const repo = fresh();
    const result = await run(repo, { action: 'page', fields: page, text: 'I came to yoga after a long illness.', photo: { do: 'new', jpeg: photo, alt: 'Maria on her mat' } });
    expect(result).toMatchObject({ ok: true });
    const data = head(repo, 'content/studio/studio.md')!.data;
    expect(data).not.toHaveProperty('sample');
    expect(data).toMatchObject({ name: 'Maria Wanjiru', portrait: 'portrait.jpg', contact: { whatsapp: '+254712345678', instagram: 'maria.yoga' } });
    expect(data.classes).toEqual([
      { day: 'tue', start: '18:30', end: '19:45', name: 'Evening flow', level: 'All levels' },
      { day: 'sat', start: '08:00', name: 'Morning class' },
    ]);
    const { loaded, problems } = await check(repo);
    expect(problems).toEqual([]);
    expect(loaded!.studio?.data.name).toBe('Maria Wanjiru');
  });

  it('stays a sample while its example introduction is left as it was', async () => {
    const repo = fresh();
    await run(repo, { action: 'page', fields: page, photo: { do: 'none' } });
    expect(head(repo, 'content/studio/studio.md')!.data.sample).toBe(true);
  });

  it('can be emptied down to her name', async () => {
    const repo = fresh();
    const bare: PageFields = { name: 'Maria', tagline: null, benefits: [], classes: [], location: null, pricing: null, contact: { whatsapp: null, phone: null, instagram: null, email: null, website: null } };
    expect(await run(repo, { action: 'page', fields: bare, photo: { do: 'none' } })).toMatchObject({ ok: true });
    expect((await check(repo)).problems).toEqual([]);
  });
});

describe('a draft Maria says yes to', () => {
  it('publishes a breathing exercise and keeps every other line', async () => {
    const repo = fresh();
    const p = 'content/breath/alternate-nostril/breath.yaml';
    const before = text(repo, p)!;
    expect(await run(repo, { action: 'approve', what: 'breath', slug: 'alternate-nostril' })).toMatchObject({ ok: true, slug: 'alternate-nostril' });
    const after = text(repo, p)!;
    expect(after).not.toMatch(/^draft:/m);
    expect(after.split('\n').length).toBe(before.split('\n').length - 1);
    const { loaded, problems } = await check(repo);
    expect(problems).toEqual([]);
    expect(loaded!.breath.find((b) => b.slug === 'alternate-nostril')!.data.draft).toBe(false);
  });

  it('publishes the four sittings, then has nothing more to do', async () => {
    const repo = fresh();
    for (const slug of ['arriving', 'body-scan', 'kindness', 'before-sleep']) {
      expect(await run(repo, { action: 'approve', what: 'meditation', slug })).toMatchObject({ ok: true });
    }
    expect(repo.commits).toHaveLength(4);
    expect(await run(repo, { action: 'approve', what: 'meditation', slug: 'arriving' })).toMatchObject({ ok: true });
    expect(repo.commits).toHaveLength(4); // no empty commit
    expect((await check(repo)).problems).toEqual([]);
  });

  it('never publishes more than the app shows', async () => {
    const repo = fresh();
    // Two more published exercises: six already, so a seventh is refused.
    for (const slug of ['one-more', 'two-more']) {
      repo.files.set(`content/breath/${slug}/breath.yaml`, repo.files.get('content/breath/box/breath.yaml')!);
    }
    expect(await run(repo, { action: 'approve', what: 'breath', slug: 'alternate-nostril' })).toEqual({ ok: false, problem: 'invalid', field: 'limit' });
  });
});

describe('what is refused', () => {
  it('a request that breaks a rule, naming the field', async () => {
    expect(await run(fresh(), { action: 'lesson', fields: { ...lesson, minutes: 0 }, photo: { do: 'none' } })).toEqual({ ok: false, problem: 'invalid', field: 'fields.minutes' });
    expect(await run(fresh(), { action: 'lesson', fields: { ...lesson, title: 'x'.repeat(61) }, photo: { do: 'none' } })).toEqual({ ok: false, problem: 'invalid', field: 'fields.title' });
    expect(await run(fresh(), { action: 'nothing' })).toMatchObject({ ok: false, problem: 'invalid' });
    expect(await run(fresh(), 'not even an object')).toMatchObject({ ok: false, problem: 'invalid' });
  });

  it('a photo that is not a JPEG, or too big', async () => {
    const png = base64FromBytes(new Uint8Array(await sharp({ create: { width: 10, height: 10, channels: 3, background: '#000' } }).png().toBuffer()));
    expect(await run(fresh(), { action: 'lesson', fields: lesson, photo: { do: 'new', jpeg: png, alt: 'x' } })).toEqual({ ok: false, problem: 'photo', field: 'photo' });
    const huge = base64FromBytes(new Uint8Array(await sharp({ create: { width: 2600, height: 100, channels: 3, background: '#000' } }).jpeg().toBuffer()));
    expect(await run(fresh(), { action: 'lesson', fields: lesson, photo: { do: 'new', jpeg: huge, alt: 'x' } })).toEqual({ ok: false, problem: 'photo', field: 'photo' });
  });

  it('more changes than a day allows', async () => {
    const repo = fresh();
    repo.today = 40;
    expect(await run(repo, { action: 'delete', what: 'entry', slug: 'soften-the-jaw' })).toEqual({ ok: false, problem: 'tooMany' });
    expect(repo.commits).toHaveLength(0);
  });

  it('tries again when main moved, and gives up after three tries', async () => {
    const once = fresh();
    let moves = 1;
    once.beforeCommit = () => {
      if (moves-- > 0) once.move();
    };
    expect(await run(once, { action: 'delete', what: 'entry', slug: 'soften-the-jaw' })).toMatchObject({ ok: true });

    const always = fresh();
    always.beforeCommit = () => always.move();
    expect(await run(always, { action: 'delete', what: 'entry', slug: 'soften-the-jaw' })).toEqual({ ok: false, problem: 'busy' });
  });

  it('GitHub refusing the key, or not answering', async () => {
    const key = fresh();
    key.snapshot = async () => {
      throw new RepoError('key', '401');
    };
    expect(await run(key, { action: 'delete', what: 'entry', slug: 'soften-the-jaw' })).toEqual({ ok: false, problem: 'notSetUp' });
    const down = fresh();
    down.countSince = async () => {
      throw new RepoError('offline', 'timeout');
    };
    expect(await run(down, { action: 'delete', what: 'entry', slug: 'soften-the-jaw' })).toEqual({ ok: false, problem: 'github' });
  });
});
