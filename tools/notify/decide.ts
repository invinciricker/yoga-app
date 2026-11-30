/**
 * The decisions of the "Notify" Action (docs/phases/phase-10.md, section 3), with no network and no
 * clock of their own, so every rule is tested (notify.test.ts):
 *
 *   1. candidates   lessons and notes (content/journal/) with notify: true, not drafts, not samples,
 *                   published today or on one of the two days before, in the time zone
 *   2. the zone     NOTIFY_TIMEZONE, else Africa/Nairobi (where most of the students live)
 *   3. already      items whose key is in sent_notifications are dropped
 *   4. by day       nothing before 08:00 or from 21:00 there, and nothing on a day that already has a
 *                   row in sent_notifications: a later run sends
 *   5. one message  one item: its title, and its address; several: "{n} new things to explore", Home
 */
import type { Loaded } from '../content/read';

/** Where most of the students live (the owner, 30 Nov 2026). NOTIFY_TIMEZONE may change it. */
export const DEFAULT_TIMEZONE = 'Africa/Nairobi';
/** The first hour news may arrive, and the hour from which it waits for the next day. */
export const FIRST_HOUR = 8;
export const LAST_HOUR = 21;
/** An item is announced only on its published day or the two days after it. */
export const DAYS_LATE = 2;
/** Expo keeps a message this long for a phone that is off (two days, in seconds). */
export const TTL_SECONDS = 2 * 24 * 60 * 60;
/** Messages per request to Expo's push service, and receipt ids per request. */
export const SEND_BATCH = 100;
export const RECEIPT_BATCH = 1000;
/** Expo's advice: fetch the receipts about 15 minutes after sending. The test mode waits 1 minute. */
export const RECEIPT_WAIT_MS = 15 * 60 * 1000;
export const TEST_RECEIPT_WAIT_MS = 60 * 1000;
/** The test mode sends only to phones switched on this recently. */
export const TEST_WINDOW_MS = 30 * 60 * 1000;
/** The channel the app made for news (src/notifications/). */
export const CHANNEL = 'maria';

/** One lesson or note to announce. `key` is as the database writes it: lesson/<slug>, journal/<slug>. */
export type Candidate = { key: string; url: string; title: string; published: string };

/** The message everybody gets, before its address ("to") is added. */
export type Message = { title: string; body: string; data: { url: string }; channelId: string; ttl: number };

/** A valid IANA time zone, or the default one. */
export function zoneOf(value: string | undefined): string {
  const zone = (value ?? '').trim();
  if (!zone) return DEFAULT_TIMEZONE;
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: zone });
    return zone;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

/** The calendar day ("2026-12-01") and the hour (0 to 23) of a moment, in a time zone. */
export function zoned(at: Date, zone: string): { day: string; hour: number } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return { day: `${get('year')}-${get('month')}-${get('day')}`, hour: Number(get('hour')) };
}

/** A calendar day moved by whole days ("2026-12-01", -2 → "2026-11-29"). */
export function addDays(day: string, days: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Step 1: what may be announced today (in the zone), oldest first. */
export function candidatesOf(loaded: Pick<Loaded, 'lessons' | 'journal'>, today: string): Candidate[] {
  const earliest = addDays(today, -DAYS_LATE);
  const fits = (d: { notify: boolean; draft: boolean; sample: boolean; published: string }) =>
    d.notify && !d.draft && !d.sample && d.published >= earliest && d.published <= today;
  const lessons = loaded.lessons
    .filter((l) => fits(l.data))
    .map((l) => ({ key: `lesson/${l.slug}`, url: `/lesson/${l.slug}`, title: l.data.title, published: l.data.published }));
  const notes = loaded.journal
    .filter((e) => fits(e.data))
    .map((e) => ({ key: `journal/${e.slug}`, url: `/notes/${e.slug}`, title: e.data.title, published: e.data.published }));
  return [...lessons, ...notes].sort((a, b) => (a.published === b.published ? (a.key < b.key ? -1 : 1) : a.published < b.published ? -1 : 1));
}

/** Step 5: one message for everybody. */
export function messageFor(items: readonly Candidate[], teacher: string): Message {
  const single = items.length === 1 ? items[0] : undefined;
  return {
    title: `New from ${teacher}`,
    body: single ? single.title : `${items.length} new things to explore`,
    data: { url: single ? single.url : '/' },
    channelId: CHANNEL,
    ttl: TTL_SECONDS,
  };
}

/** The test mode's message (docs/phases/phase-10.md, section 3). */
export function testMessage(teacher: string): Message {
  return {
    title: `New from ${teacher}`,
    body: `This is a test. News from ${teacher} will look like this.`,
    data: { url: '/' },
    channelId: CHANNEL,
    ttl: TTL_SECONDS,
  };
}

/** What step 4 says about now. */
export type DayCheck = { ok: true } | { ok: false; why: 'night' | 'sentToday' };

/** Step 4: by day in the zone, and once a day. `sentAt` holds the moments of the rows recorded lately. */
export function dayCheck(now: Date, zone: string, sentAt: readonly string[]): DayCheck {
  const { day, hour } = zoned(now, zone);
  if (hour < FIRST_HOUR || hour >= LAST_HOUR) return { ok: false, why: 'night' };
  if (sentAt.some((at) => !Number.isNaN(Date.parse(at)) && zoned(new Date(at), zone).day === day)) return { ok: false, why: 'sentToday' };
  return { ok: true };
}

/** A list cut into pieces of at most `size`. */
export function batches<T>(list: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/** The sentence for the two receipt errors that mean the FCM key on expo.dev is wrong or missing. */
export const CREDENTIALS_SENTENCE =
  'Expo cannot reach Firebase for this app: check the FCM V1 key on expo.dev (docs/OWNER-SETUP.md, Before Phase 10).';
export const CREDENTIAL_ERRORS = new Set(['InvalidCredentials', 'MismatchSenderId']);
/** The keepalive's sentence, when the database does not answer. */
export const ASLEEP_SENTENCE =
  'Supabase did not answer. Open supabase.com/dashboard: if the project says Paused, press Resume, then run this workflow again.';
