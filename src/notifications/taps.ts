/**
 * Where a tapped notification leads (Phase 10). Pure, so every case is tested (notifications.test.ts).
 *
 *   a daily nudge                    Home, at Today, without the billboard first
 *   news, data.url "/"               Home
 *   news, data.url "/lesson/<slug>"  that lesson, when the content holds it
 *   news, data.url "/notes/<slug>"   that note, when the content holds it
 *   anything else                    Home: never a web page, never another app, never an address
 *                                    the app does not know
 *
 * A slug the content does not hold YET (the tap launched the app before the new content arrived)
 * is "unknown": the caller refreshes the content once and asks again (Life.tsx).
 */
import type { ContentFile } from '../../shared/content-schema';

/** What a tapped notification carries in `data` that matters here. */
export type TapData = { kind?: unknown; url?: unknown };

export type TapTarget =
  | { to: 'today' }
  | { to: 'home' }
  | { to: 'lesson'; slug: string }
  | { to: 'note'; slug: string }
  /** An address of the app for something the content does not hold (yet). */
  | { to: 'unknown'; kind: 'lesson' | 'note'; slug: string };

/** The kind written into every daily nudge's data, so a tap on it is known without the network. */
export const NUDGE_KIND = 'nudge';

const SLUG = '[a-z0-9]+(?:-[a-z0-9]+)*';
const LESSON = new RegExp(`^/lesson/(${SLUG})$`);
const NOTE = new RegExp(`^/notes/(${SLUG})$`);

/** Where a notification with this data leads, given the content on the phone. */
export function tapTarget(data: TapData | undefined, content: Pick<ContentFile, 'lessons' | 'journal'>): TapTarget {
  if (data?.kind === NUDGE_KIND) return { to: 'today' };
  const url = typeof data?.url === 'string' ? data.url : undefined;
  if (url === undefined || url === '/') return { to: 'home' };
  const lesson = LESSON.exec(url)?.[1];
  if (lesson) {
    return content.lessons.some((l) => l.slug === lesson) ? { to: 'lesson', slug: lesson } : { to: 'unknown', kind: 'lesson', slug: lesson };
  }
  const note = NOTE.exec(url)?.[1];
  if (note) {
    return content.journal.some((e) => e.slug === note) ? { to: 'note', slug: note } : { to: 'unknown', kind: 'note', slug: note };
  }
  return { to: 'home' };
}
