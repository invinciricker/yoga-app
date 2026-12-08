/**
 * What Maria's phone sends to the "teacher-post" server function, and what it answers (Phase 12).
 *
 * Used by BOTH sides:
 *   - the app (src/posting/) builds its requests with these shapes and reads the answers;
 *   - the server function (supabase/functions/teacher-post/) checks every request against them
 *     before it writes anything into content/.
 * It only imports zod, so it runs in the app, in Node (the tests) and in Deno (the function).
 *
 * The limits copy those of shared/content-schema.ts (the files the function writes must pass the
 * content check); tools/posting/contract.test.ts fails if the two ever drift apart.
 * Old versions of the app keep sending what they sent: only ever ADD optional fields here.
 */
import { z } from 'zod';

/** The function's name on Supabase: https://<project>.supabase.co/functions/v1/teacher-post */
export const POST_FUNCTION = 'teacher-post';

/** The same lists as shared/content-schema.ts (checked by a test). */
export const LEVELS = ['gentle', 'steady', 'strong'] as const;
export const FOCUS = ['whole-body', 'hips', 'back', 'shoulders', 'legs', 'core', 'balance', 'breath', 'sleep', 'energy'] as const;
export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export const BENEFIT_ICONS = ['moon', 'feather', 'wind', 'heart', 'sun', 'leaf'] as const;

export const LIMITS = {
  title: 60,
  summary: 140,
  /** The text under a post. The content format has no limit; this keeps a post readable on a phone. */
  text: 8000,
  note: 400,
  quote: 180,
  alt: 140,
  props: 6,
  prop: 24,
  flow: 30,
  flowName: 60,
  flowNote: 100,
  minutes: 180,
  focus: 3,
  /** A photo as sent: a JPEG, shrunk on the phone. The content check takes 1 MB and 2400 pixels at most. */
  photoBytes: 1_000_000,
  photoSide: 2400,
  /** Changes the app may make in one day (counted on the repository over the last 24 hours). */
  perDay: 40,
  // Maria's page
  name: 40,
  tagline: 80,
  benefits: 6,
  benefitTitle: 28,
  benefitText: 120,
  classes: 21,
  className: 40,
  classLevel: 24,
  placeName: 60,
  address: 120,
  pricing: 140,
} as const;

/** A slug: the folder name of a lesson or a note, permanent once published. */
const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(80);
/** One line of words: trimmed, never empty, never more than `max` characters. */
const line = (max: number) => z.string().trim().min(1).max(max);
/** An optional line: empty means "none". */
const maybeLine = (max: number) => z.string().trim().max(max).nullable();

/** A YouTube video id: the 11 characters after "v=" or "youtu.be/". */
export const youtubeIdPattern = /^[A-Za-z0-9_-]{11}$/;

/**
 * The video id in anything Maria may paste: a link from the YouTube app's Share button
 * (https://youtu.be/<id>?si=…), from a browser (https://www.youtube.com/watch?v=<id>&t=42s),
 * a Shorts or live link, an embed link, or the bare id. Undefined when there is none.
 */
export function youtubeId(pasted: string): string | undefined {
  const text = pasted.trim();
  if (youtubeIdPattern.test(text)) return text;
  let url: URL;
  try {
    url = new URL(/^[a-z]+:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return undefined;
  }
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, '');
  let id: string | null | undefined;
  if (host === 'youtu.be') id = url.pathname.split('/')[1];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts[0] === 'watch') id = url.searchParams.get('v');
    else if (['shorts', 'live', 'embed', 'v'].includes(parts[0] ?? '')) id = parts[1];
  }
  return id && youtubeIdPattern.test(id) ? id : undefined;
}

/** A clock time on a step of the flow, "3:45" (or "1:02:30"). */
export const flowAtPattern = /^\d{1,2}:[0-5]\d(:[0-5]\d)?$/;
/** A time of a class, "18:30". */
export const clockPattern = /^([01]\d|2[0-3]):[0-5]\d$/;
/** A phone number in the international format: "+254712345678". */
export const phonePattern = /^\+[1-9]\d{6,14}$/;
/** An Instagram name, without the @. */
export const instagramPattern = /^[A-Za-z0-9._]{1,30}$/;

/**
 * The photo of a post (or Maria's portrait on her page).
 *   keep   leave it as it is; `alt` changes its description
 *   none   no photo: the post gets a cover drawn from light (an aura); an old photo is removed
 *   new    a new JPEG, shrunk on the phone (base64), with its description
 */
export const photoChange = z.discriminatedUnion('do', [
  z.object({ do: z.literal('keep'), alt: line(LIMITS.alt).optional() }),
  z.object({ do: z.literal('none') }),
  z.object({ do: z.literal('new'), jpeg: z.string().min(16), alt: line(LIMITS.alt) }),
]);
export type PhotoChange = z.infer<typeof photoChange>;

/** The text under a post, as Maria typed it. Left out of an edit: the text stays as it was. */
const text = z.string().max(LIMITS.text);

const flowStep = z.object({
  at: z.string().trim().regex(flowAtPattern).nullable(),
  name: line(LIMITS.flowName),
  note: maybeLine(LIMITS.flowNote),
});

export const lessonFields = z.object({
  title: line(LIMITS.title),
  summary: line(LIMITS.summary),
  level: z.enum(LEVELS),
  minutes: z.number().int().min(1).max(LIMITS.minutes),
  focus: z.array(z.enum(FOCUS)).min(1).max(LIMITS.focus),
  /** The YouTube id, or null for a lesson without a video. */
  youtube: z.string().regex(youtubeIdPattern).nullable(),
  props: z.array(line(LIMITS.prop)).max(LIMITS.props),
  flow: z.array(flowStep).max(LIMITS.flow),
  /** "A note from Maria". */
  note: maybeLine(LIMITS.note),
  /** Announce it to those who switched news on. Left out of an edit: as it was. */
  notify: z.boolean().optional(),
});
export type LessonFields = z.infer<typeof lessonFields>;

export const entryFields = z.object({
  kind: z.enum(['tip', 'note']),
  title: line(LIMITS.title),
  summary: line(LIMITS.summary),
  /** One sentence for Today. */
  quote: maybeLine(LIMITS.quote),
  notify: z.boolean().optional(),
});
export type EntryFields = z.infer<typeof entryFields>;

export const pageFields = z.object({
  name: line(LIMITS.name),
  tagline: maybeLine(LIMITS.tagline),
  benefits: z
    .array(z.object({ icon: z.enum(BENEFIT_ICONS), title: line(LIMITS.benefitTitle), text: line(LIMITS.benefitText) }))
    .max(LIMITS.benefits),
  classes: z
    .array(
      z.object({
        day: z.enum(WEEKDAYS),
        start: z.string().regex(clockPattern),
        end: z.string().regex(clockPattern).nullable(),
        name: line(LIMITS.className),
        level: maybeLine(LIMITS.classLevel),
      }),
    )
    .max(LIMITS.classes),
  location: z
    .object({ name: line(LIMITS.placeName), address: line(LIMITS.address), mapsUrl: z.string().trim().url().nullable() })
    .nullable(),
  pricing: maybeLine(LIMITS.pricing),
  contact: z.object({
    whatsapp: z.string().regex(phonePattern).nullable(),
    phone: z.string().regex(phonePattern).nullable(),
    instagram: z.string().regex(instagramPattern).nullable(),
    email: z.string().trim().email().nullable(),
    website: z.string().trim().url().nullable(),
  }),
});
export type PageFields = z.infer<typeof pageFields>;

/**
 * One request. Every one makes one commit on the repository's main branch, so it is live for
 * everyone a few minutes later, and it can always be undone from the repository's history.
 *   lesson   a new lesson (no slug) or a change to one (its slug)
 *   entry    a new tip or note, or a change to one
 *   page     Maria's page (content/studio/studio.md)
 *   delete   takes a lesson, a tip or a note away
 *   approve  publishes a breathing exercise or a sitting that waited as a draft for Maria's yes
 */
export const postRequest = z.discriminatedUnion('action', [
  z.object({ action: z.literal('lesson'), slug: slug.optional(), fields: lessonFields, text: text.optional(), photo: photoChange }),
  z.object({ action: z.literal('entry'), slug: slug.optional(), fields: entryFields, text: text.optional(), photo: photoChange }),
  z.object({ action: z.literal('page'), fields: pageFields, text: text.optional(), photo: photoChange }),
  z.object({ action: z.literal('delete'), what: z.enum(['lesson', 'entry']), slug }),
  z.object({ action: z.literal('approve'), what: z.enum(['breath', 'meditation']), slug }),
]);
export type PostRequest = z.infer<typeof postRequest>;

/**
 * Why a request was not done, in one word the app turns into a calm sentence (src/strings.ts).
 *   invalid     something in the request breaks a rule (`field` says which, when known)
 *   photo       the photo is not a JPEG the app made, or is too big
 *   teachersOnly  not signed in as a teacher (or the sign-in is too old)
 *   notSetUp    the owner has not finished the set-up (the function has no key for the repository)
 *   tooMany     the day's number of changes is reached
 *   notFound    the post to change or take away is not there (any more)
 *   taken       (never sent today: a new post always gets a free name)
 *   busy        the repository changed three times while this was being saved: try again
 *   github      GitHub refused or did not answer (its key expired, an outage…)
 */
export const problems = ['invalid', 'photo', 'teachersOnly', 'notSetUp', 'tooMany', 'notFound', 'taken', 'busy', 'github'] as const;
export type Problem = (typeof problems)[number];

export const postResult = z.union([
  z.object({
    ok: z.literal(true),
    /** The post's slug (for a new post, the name it was given). */
    slug: z.string().optional(),
    /** The commit that holds the change. */
    commit: z.string(),
  }),
  z.object({ ok: z.literal(false), problem: z.enum(problems).catch('github'), field: z.string().optional() }),
]);
export type PostResult = z.infer<typeof postResult>;
