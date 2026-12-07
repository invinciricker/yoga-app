/**
 * The teacher's changes that are on their way (Phase 12): sent and accepted, but not yet in the
 * content this phone downloaded. A commit on main is live a few minutes later (the "Pages"
 * workflow, then GitHub's cache of about ten minutes), so "Your posts" shows them as "On its way"
 * until the content says otherwise.
 *
 * Kept on the phone (ywm:posting:v1), read leniently, removed when the teacher signs out.
 * `settle` is pure: what the content shows decides, or the clock.
 */
import { create } from 'zustand';

import type { ContentFile } from '../../shared/content-schema';

import { readJson, removeKey, storageKeys, writeJson } from '@/lib/storage';

export type PendingWhat = 'lesson' | 'entry' | 'page' | 'breath' | 'meditation';
export type PendingHow = 'new' | 'change' | 'delete' | 'approve';
export type Pending = { what: PendingWhat; how: PendingHow; slug?: string; title: string; at: string };
/** What the last send did, said once at the top of "Your posts". */
export type DoneKind = PendingHow | 'page';

/** A change that cannot be seen in the content (its words) is "on its way" this long. */
export const CHANGE_SHOWN_MS = 15 * 60 * 1000;
/** Nothing stays "on its way" longer than this: after it, the content is the truth. */
export const PENDING_AT_MOST_MS = 2 * 60 * 60 * 1000;

const WHATS: readonly string[] = ['lesson', 'entry', 'page', 'breath', 'meditation'];
const HOWS: readonly string[] = ['new', 'change', 'delete', 'approve'];

/** What was saved, read back leniently: anything it cannot read is left out. */
export function parsePending(raw: unknown): Pending[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item): Pending[] => {
    if (typeof item !== 'object' || item === null) return [];
    const { what, how, slug, title, at } = item as Record<string, unknown>;
    if (typeof what !== 'string' || !WHATS.includes(what) || typeof how !== 'string' || !HOWS.includes(how)) return [];
    if (typeof title !== 'string' || typeof at !== 'string' || Number.isNaN(Date.parse(at))) return [];
    return [{ what: what as PendingWhat, how: how as PendingHow, title, at, ...(typeof slug === 'string' ? { slug } : {}) }];
  });
}

/** Is this change visible in the content now? */
export function arrived(p: Pending, content: ContentFile): boolean {
  const list =
    p.what === 'lesson' ? content.lessons
    : p.what === 'entry' ? content.journal
    : p.what === 'breath' ? (content.breath ?? [])
    : p.what === 'meditation' ? (content.meditations ?? [])
    : undefined;
  if (!list || !p.slug) return false;
  const item = list.find((i) => i.slug === p.slug) as { draft?: boolean } | undefined;
  if (p.how === 'new') return item !== undefined;
  if (p.how === 'delete') return item === undefined;
  if (p.how === 'approve') return item !== undefined && item.draft !== true;
  return false; // a change of words: only the clock says
}

/** The changes still on their way, given the content and the time. */
export function settle(pending: readonly Pending[], content: ContentFile, now: Date): Pending[] {
  return pending.filter((p) => {
    const age = now.getTime() - Date.parse(p.at);
    if (age > PENDING_AT_MOST_MS) return false;
    if (p.how === 'change' || p.what === 'page') return age < CHANGE_SHOWN_MS;
    return !arrived(p, content);
  });
}

type PostingState = {
  pending: Pending[];
  started: boolean;
  /** What the last send did (memory only): "Your posts" says it once. */
  done?: DoneKind;
  say: (done: DoneKind | undefined) => void;
  start: () => Promise<void>;
  /** Remembers a change just accepted (the newest first). */
  add: (p: Pending) => Promise<void>;
  /** Forgets what has arrived or is too old. */
  tidy: (content: ContentFile, now?: Date) => Promise<void>;
  /** The teacher signed out: forget everything. */
  clear: () => Promise<void>;
};

async function keep(pending: Pending[]): Promise<void> {
  usePosting.setState({ pending });
  if (pending.length === 0) await removeKey(storageKeys.posting);
  else await writeJson(storageKeys.posting, pending);
}

export const usePosting = create<PostingState>((set, get) => ({
  pending: [],
  started: false,
  start: async () => {
    if (get().started) return;
    set({ pending: parsePending(await readJson(storageKeys.posting)), started: true });
  },
  add: async (p) => {
    // A newer change to the same post replaces the older one.
    const others = get().pending.filter((o) => !(o.what === p.what && o.slug !== undefined && o.slug === p.slug));
    await keep([p, ...others]);
  },
  tidy: async (content, now = new Date()) => {
    const before = get().pending;
    const after = settle(before, content, now);
    if (after.length !== before.length) await keep(after);
  },
  say: (done) => set({ done }),
  clear: async () => {
    set({ done: undefined });
    await keep([]);
  },
}));
