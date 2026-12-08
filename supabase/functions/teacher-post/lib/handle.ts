/**
 * What the server function does with one request from Maria's phone (Phase 12), once it knows the
 * request comes from a teacher: check it, turn it into content files exactly as docs/CONTENT.md
 * writes them, and make ONE commit on main. The usual "Pages" workflow then publishes it, and the
 * "Notify" workflow announces it when it asks to be announced: the same road as everything else.
 *
 * Rules that keep main publishable (a broken file would stop every publication):
 *   - every field is checked against the limits of shared/content-schema.ts (contract.ts);
 *   - Maria's text becomes Markdown the content check always accepts (markdownFromText);
 *   - a photo must be a JPEG of at most 1 MB and 2400 pixels, and leaves without its hidden details;
 *   - fields the phone does not manage (series, order, aura, featured, related, draft…) are kept
 *     as they were written, so a change from the phone never undoes work done by hand;
 *   - an example written by Claude (`sample: true`) stays one until Maria's own text replaces its
 *     text, so the release check still stops on example words left in the app;
 *   - taking a lesson away also takes it out of the notes that point to it.
 * tools/posting/handle.test.ts runs every kind of change and reads the result with the real
 * content check.
 */
import {
  LIMITS,
  postRequest,
  type EntryFields,
  type LessonFields,
  type PageFields,
  type PhotoChange,
  type PostRequest,
  type PostResult,
  type Problem,
} from './contract.ts';
import { bytesFromBase64, dayIn, jpegInfo, markdownFromText, readFrontmatter, slugFromTitle, stripJpeg, writeFrontmatter, type Frontmatter } from './files.ts';
import { RepoError, type Change, type Repo, type Snapshot } from './repo.ts';

/** The end of the first line of every commit the app makes: how the day's changes are counted. */
export const APP_MARK = '(from the app)';

export type HandleOptions = {
  repo: Repo;
  /** For `published` on a new post: the students' time zone (docs/V2.md: Nairobi). */
  timeZone?: string;
  now?: Date;
  /** How many times a change is made again when main moved in between. */
  attempts?: number;
};

const refuse = (problem: Problem, field?: string): PostResult => (field ? { ok: false, problem, field } : { ok: false, problem });

/** A plan: the files to write or take away, the commit's message, and the post's slug. */
type Plan = { changes: Change[]; message: string; slug?: string } | { problem: Problem; field?: string };

/** A photo, checked and cleaned, ready to be written. */
type ReadyPhoto = { do: 'keep'; alt?: string } | { do: 'none' } | { do: 'new'; bytes: Uint8Array; alt: string };

export async function handle(raw: unknown, { repo, timeZone = 'Africa/Nairobi', now = new Date(), attempts = 3 }: HandleOptions): Promise<PostResult> {
  const parsed = postRequest.safeParse(raw);
  if (!parsed.success) {
    const where = parsed.error.issues[0]?.path.filter((p) => typeof p === 'string' || typeof p === 'number').join('.');
    return refuse('invalid', where || undefined);
  }
  const request = parsed.data;

  // The photo first: it needs no network.
  let photo: ReadyPhoto | undefined;
  if ('photo' in request) {
    const ready = readyPhoto(request.photo);
    if (!ready) return refuse('photo', 'photo');
    photo = ready;
  }

  try {
    const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    if ((await repo.countSince(since, APP_MARK)) >= LIMITS.perDay) return refuse('tooMany');

    for (let attempt = 0; attempt < attempts; attempt++) {
      const snapshot = await repo.snapshot();
      const plan = await planFor(request, photo, snapshot, dayIn(timeZone, now));
      if ('problem' in plan) return refuse(plan.problem, plan.field);
      if (plan.changes.length === 0) return { ok: true, slug: plan.slug, commit: snapshot.commit };
      const done = await repo.commit(snapshot, plan.message, plan.changes);
      if (done.ok) return { ok: true, slug: plan.slug, commit: done.commit };
    }
    return refuse('busy');
  } catch (error) {
    if (error instanceof RepoError) return refuse(error.why === 'key' ? 'notSetUp' : 'github');
    throw error;
  }
}

/** Checks a new photo and removes its hidden details. Undefined: not a photo the app can publish. */
function readyPhoto(change: PhotoChange): ReadyPhoto | undefined {
  if (change.do !== 'new') return change;
  const bytes = bytesFromBase64(change.jpeg);
  if (!bytes || bytes.length > LIMITS.photoBytes) return undefined;
  const size = jpegInfo(bytes);
  if (!size || size.width > LIMITS.photoSide || size.height > LIMITS.photoSide) return undefined;
  const clean = stripJpeg(bytes);
  if (!clean) return undefined;
  return { do: 'new', bytes: clean, alt: change.alt };
}

function planFor(request: PostRequest, photo: ReadyPhoto | undefined, snapshot: Snapshot, today: string): Promise<Plan> {
  switch (request.action) {
    case 'lesson':
      return planLesson(request.slug, request.fields, request.text, photo!, snapshot, today);
    case 'entry':
      return planEntry(request.slug, request.fields, request.text, photo!, snapshot, today);
    case 'page':
      return planPage(request.fields, request.text, photo!, snapshot);
    case 'delete':
      return planDelete(request.what, request.slug, snapshot);
    case 'approve':
      return planApprove(request.what, request.slug, snapshot);
  }
}

// ------------------------------------------------------------------ helpers
/** The folder names in use under a folder of content/ ("content/lessons/"). */
function foldersIn(snapshot: Snapshot, folder: string): Set<string> {
  const names = new Set<string>();
  for (const path of snapshot.files) {
    if (path.startsWith(folder)) names.add(path.slice(folder.length).split('/')[0] ?? '');
  }
  names.delete('');
  return names;
}

/** A title for a commit message: one line, never too long. */
const quoted = (title: string) => `"${title.replace(/\s+/g, ' ').replace(/"/g, "'").slice(0, 60)}"`;

/** A key order close to docs/CONTENT.md, so files written by the phone read like the others. */
function ordered(data: Frontmatter, order: readonly string[]): Frontmatter {
  const out: Frontmatter = {};
  for (const key of order) if (key in data) out[key] = data[key];
  for (const key of Object.keys(data)) if (!(key in out)) out[key] = data[key];
  return out;
}

const LESSON_ORDER = ['title', 'summary', 'published', 'level', 'minutes', 'focus', 'draft', 'series', 'order', 'cover', 'coverAlt', 'aura', 'video', 'props', 'flow', 'note', 'featured', 'notify'] as const;
const ENTRY_ORDER = ['kind', 'title', 'summary', 'published', 'draft', 'cover', 'coverAlt', 'aura', 'quote', 'related', 'notify'] as const;
const PAGE_ORDER = ['name', 'tagline', 'portrait', 'portraitAlt', 'benefits', 'classes', 'location', 'pricing', 'contact'] as const;

/** Sets a field, or takes it away when there is nothing in it. */
function put(data: Frontmatter, key: string, value: unknown): void {
  const empty = value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0);
  if (empty) delete data[key];
  else data[key] = value;
}

/**
 * Applies a photo change to a post's folder. `nameKey`/`altKey`: "cover"/"coverAlt", or
 * "portrait"/"portraitAlt" on Maria's page. The new photo is always "<name>.jpg".
 */
function applyPhoto(data: Frontmatter, photo: ReadyPhoto, folder: string, nameKey: string, altKey: string, fileName: string, changes: Change[], files: ReadonlySet<string>): void {
  const before = typeof data[nameKey] === 'string' ? (data[nameKey] as string) : undefined;
  if (photo.do === 'keep') {
    if (before && photo.alt) data[altKey] = photo.alt;
    return;
  }
  if (photo.do === 'none') {
    if (before && files.has(folder + before)) changes.push({ path: folder + before, remove: true });
    delete data[nameKey];
    delete data[altKey];
    return;
  }
  if (before && before !== fileName && files.has(folder + before)) changes.push({ path: folder + before, remove: true });
  changes.push({ path: folder + fileName, bytes: photo.bytes });
  data[nameKey] = fileName;
  data[altKey] = photo.alt;
}

/** Reads a post's file for a change. Undefined: there is no such post (or it cannot be read). */
async function existing(snapshot: Snapshot, path: string): Promise<{ data: Frontmatter; body: string } | undefined> {
  const file = await snapshot.read(path);
  return file === undefined ? undefined : readFrontmatter(file);
}

// ------------------------------------------------------------------ a lesson
async function planLesson(slugGiven: string | undefined, f: LessonFields, text: string | undefined, photo: ReadyPhoto, snapshot: Snapshot, today: string): Promise<Plan> {
  const lessons = 'content/lessons/';
  let slug = slugGiven;
  let data: Frontmatter;
  let body: string;
  if (slug) {
    const was = await existing(snapshot, `${lessons}${slug}/lesson.md`);
    if (!was) return { problem: 'notFound' };
    data = { ...was.data };
    body = was.body;
  } else {
    slug = slugFromTitle(f.title, foldersIn(snapshot, lessons), 'lesson');
    data = { published: today };
    body = '';
  }
  const folder = `${lessons}${slug}/`;
  const changes: Change[] = [];

  data.title = f.title;
  data.summary = f.summary;
  data.level = f.level;
  data.minutes = f.minutes;
  data.focus = [...new Set(f.focus)];
  const video = data.video as { provider?: string } | undefined;
  if (f.youtube) data.video = { provider: 'youtube', id: f.youtube };
  else if (!video || video.provider === 'youtube') delete data.video;
  put(data, 'props', [...new Set(f.props)]);
  put(
    data,
    'flow',
    f.flow.map((step) => {
      const out: Frontmatter = {};
      if (step.at) out.at = step.at;
      out.name = step.name;
      if (step.note) out.note = step.note;
      return out;
    }),
  );
  put(data, 'note', f.note);
  if (f.notify !== undefined) put(data, 'notify', f.notify || null);
  applyPhoto(data, photo, folder, 'cover', 'coverAlt', 'cover.jpg', changes, snapshot.files);
  if (text !== undefined) {
    body = markdownFromText(text);
    delete data.sample; // her own words replace the example text: no longer a sample
  }

  changes.push({ path: `${folder}lesson.md`, text: writeFrontmatter(ordered(data, LESSON_ORDER), body) });
  const message = slugGiven ? `content: lesson ${quoted(f.title)} changed ${APP_MARK}` : `content: new lesson ${quoted(f.title)} ${APP_MARK}`;
  return { changes, message, slug };
}

// ------------------------------------------------------------------ a tip or a note
async function planEntry(slugGiven: string | undefined, f: EntryFields, text: string | undefined, photo: ReadyPhoto, snapshot: Snapshot, today: string): Promise<Plan> {
  const journal = 'content/journal/';
  let slug = slugGiven;
  let data: Frontmatter;
  let body: string;
  if (slug) {
    const was = await existing(snapshot, `${journal}${slug}/entry.md`);
    if (!was) return { problem: 'notFound' };
    data = { ...was.data };
    body = was.body;
  } else {
    // A tip or a note is its text: a new one needs some.
    if (text === undefined || text.trim() === '') return { problem: 'invalid', field: 'text' };
    slug = slugFromTitle(f.title, foldersIn(snapshot, journal), f.kind);
    data = { published: today };
    body = '';
  }
  const folder = `${journal}${slug}/`;
  const changes: Change[] = [];

  data.kind = f.kind;
  data.title = f.title;
  data.summary = f.summary;
  put(data, 'quote', f.quote);
  if (f.notify !== undefined) put(data, 'notify', f.notify || null);
  applyPhoto(data, photo, folder, 'cover', 'coverAlt', 'cover.jpg', changes, snapshot.files);
  if (text !== undefined) {
    if (text.trim() === '') return { problem: 'invalid', field: 'text' };
    body = markdownFromText(text);
    delete data.sample;
  }

  changes.push({ path: `${folder}entry.md`, text: writeFrontmatter(ordered(data, ENTRY_ORDER), body) });
  const message = slugGiven ? `content: ${f.kind} ${quoted(f.title)} changed ${APP_MARK}` : `content: new ${f.kind} ${quoted(f.title)} ${APP_MARK}`;
  return { changes, message, slug };
}

// ------------------------------------------------------------------ Maria's page
async function planPage(f: PageFields, text: string | undefined, photo: ReadyPhoto, snapshot: Snapshot): Promise<Plan> {
  const folder = 'content/studio/';
  const was = await existing(snapshot, `${folder}studio.md`);
  const data: Frontmatter = was ? { ...was.data } : {};
  let body = was?.body ?? '';
  const changes: Change[] = [];

  data.name = f.name;
  put(data, 'tagline', f.tagline);
  data.benefits = f.benefits.map((b) => ({ icon: b.icon, title: b.title, text: b.text }));
  data.classes = f.classes.map((c) => {
    const out: Frontmatter = { day: c.day, start: c.start };
    if (c.end) out.end = c.end;
    out.name = c.name;
    if (c.level) out.level = c.level;
    return out;
  });
  if (f.location) {
    const place: Frontmatter = { name: f.location.name, address: f.location.address };
    if (f.location.mapsUrl) place.mapsUrl = f.location.mapsUrl;
    data.location = place;
  } else delete data.location;
  put(data, 'pricing', f.pricing);
  const contact: Frontmatter = {};
  for (const [key, value] of Object.entries(f.contact)) if (value) contact[key] = value;
  data.contact = contact;
  applyPhoto(data, photo, folder, 'portrait', 'portraitAlt', 'portrait.jpg', changes, snapshot.files);
  if (text !== undefined) {
    body = markdownFromText(text);
    delete data.sample;
  }

  changes.push({ path: `${folder}studio.md`, text: writeFrontmatter(ordered(data, PAGE_ORDER), body) });
  return { changes, message: `content: the teacher's page changed ${APP_MARK}` };
}

// ------------------------------------------------------------------ taking a post away
async function planDelete(what: 'lesson' | 'entry', slug: string, snapshot: Snapshot): Promise<Plan> {
  const folder = what === 'lesson' ? `content/lessons/${slug}/` : `content/journal/${slug}/`;
  const changes: Change[] = [...snapshot.files].filter((p) => p.startsWith(folder)).map((path) => ({ path, remove: true as const }));
  if (changes.length === 0) return { problem: 'notFound' };

  let title = slug;
  const main = await existing(snapshot, `${folder}${what === 'lesson' ? 'lesson.md' : 'entry.md'}`);
  if (typeof main?.data.title === 'string') title = main.data.title;

  if (what === 'lesson') {
    // A note may point to this lesson ("related"): the content check refuses a pointer to nothing.
    const entries = [...snapshot.files].filter((p) => /^content\/journal\/[^/]+\/entry\.md$/.test(p));
    const read = await Promise.all(entries.map(async (path) => ({ path, file: await existing(snapshot, path) })));
    for (const { path, file } of read) {
      const related = file?.data.related;
      if (!file || !Array.isArray(related) || !related.includes(slug)) continue;
      const data = { ...file.data };
      put(data, 'related', related.filter((s) => s !== slug));
      changes.push({ path, text: writeFrontmatter(ordered(data, ENTRY_ORDER), file.body) });
    }
  }
  const kind = what === 'lesson' ? 'lesson' : typeof main?.data.kind === 'string' ? main.data.kind : 'note';
  return { changes, message: `content: ${kind} ${quoted(title)} taken away ${APP_MARK}` };
}

// ------------------------------------------------------------------ a draft Maria says yes to
/** At most this many published, as the content check counts them (docs/V2.md, limit 2). */
const PUBLISHED_AT_MOST = { breath: 6, meditation: 8 } as const;

async function planApprove(what: 'breath' | 'meditation', slug: string, snapshot: Snapshot): Promise<Plan> {
  const folder = what === 'breath' ? 'content/breath/' : 'content/meditations/';
  const name = what === 'breath' ? 'breath.yaml' : 'meditation.yaml';
  const path = `${folder}${slug}/${name}`;
  const file = await snapshot.read(path);
  if (file === undefined) return { problem: 'notFound' };
  // Only the line "draft: true" goes: the rest of the file, its comments included, stays as written.
  const draftLine = /^draft:[ \t]*true[ \t]*(#.*)?(\r?\n|$)/m;
  if (!draftLine.test(file)) return { changes: [], message: '', slug };

  // Published already, besides this one: the files without a draft line.
  const others = [...snapshot.files].filter((p) => p.startsWith(folder) && p.endsWith(`/${name}`) && p !== path);
  const texts = await Promise.all(others.map((p) => snapshot.read(p)));
  const published = texts.filter((t) => t !== undefined && !draftLine.test(t)).length;
  if (published + 1 > PUBLISHED_AT_MOST[what]) return { problem: 'invalid', field: 'limit' };

  const title = /^title:[ \t]*(.+)$/m.exec(file)?.[1]?.trim().replace(/^["']|["']$/g, '') ?? slug;
  const kind = what === 'breath' ? 'breathing exercise' : 'sitting';
  return {
    changes: [{ path, text: file.replace(draftLine, '') }],
    message: `content: ${kind} ${quoted(title)} published ${APP_MARK}`,
    slug,
  };
}
