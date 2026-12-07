/**
 * Maria's side: her sign-in and her totals (docs/phases/phase-9.md, section 4).
 *
 * A small store says whether this phone (or browser) is signed in as a teacher, and keeps the last
 * totals seen for each chip and when (ywm:teacher:v1), so "How lessons felt" opens offline. Signing
 * out removes them. The teacher's own session is kept by supabase.ts under its own key, apart from
 * the student's: signing in or out here never touches the phone's own answers.
 */
import { create } from 'zustand';

import { readJson, removeKey, storageKeys, writeJson } from '@/lib/storage';

import type { PostRequest } from '../../supabase/functions/teacher-post/lib/contract.ts';

import { driver } from './driver';
import { useBackend } from './state';
import { normalizeStats, parseTotals, ranges, sinceOf, type LessonTotals, type Range } from './totals';
import type { PostOutcome } from './types';

export type Seen = { rows: LessonTotals[]; at: string };
export type TeacherMemory = { signedIn: boolean; seen: Partial<Record<Range, Seen>> };

/** What was saved, read back leniently. */
export function parseTeacher(raw: unknown): TeacherMemory {
  if (typeof raw !== 'object' || raw === null) return { signedIn: false, seen: {} };
  const r = raw as Record<string, unknown>;
  const seen: TeacherMemory['seen'] = {};
  if (r.signedIn === true && typeof r.seen === 'object' && r.seen !== null) {
    for (const range of ranges) {
      const s = (r.seen as Record<string, unknown>)[range];
      if (typeof s !== 'object' || s === null) continue;
      const { rows, at } = s as Record<string, unknown>;
      if (typeof at === 'string' && !Number.isNaN(Date.parse(at))) seen[range] = { rows: parseTotals(rows), at };
    }
  }
  return { signedIn: r.signedIn === true, seen };
}

type TeacherState = TeacherMemory & {
  /** True once ywm:teacher:v1 has been read (the splash screen waits for this). */
  started: boolean;
  start: () => Promise<void>;
};

export const useTeacher = create<TeacherState>((set, get) => ({
  signedIn: false,
  seen: {},
  started: false,
  start: async () => {
    if (get().started) return;
    set({ ...parseTeacher(await readJson(storageKeys.teacher)), started: true });
  },
}));

/** Keeps the store on the phone (never while the fake is on: it lives in memory only). */
async function remember(memory: TeacherMemory): Promise<void> {
  useTeacher.setState(memory);
  if (useBackend.getState().fake) return;
  if (memory.signedIn) await writeJson(storageKeys.teacher, memory);
  else await removeKey(storageKeys.teacher);
}

export type SignInResult = 'ok' | 'wrong' | 'offline' | 'notTeacher';

/**
 * Signs in with Maria's email and password, then asks the database whether this account is a
 * teacher. Not a teacher: signed out again at once. Cannot ask (offline): signed out too, so the
 * page can simply be tried again.
 */
export async function signIn(email: string, password: string): Promise<SignInResult> {
  const outcome = await driver().teacher.signIn(email.trim(), password);
  if (outcome !== 'ok') return outcome;
  const teacher = await driver().teacher.isTeacher();
  if (teacher !== true) {
    await driver().teacher.signOut();
    return teacher === 'offline' ? 'offline' : 'notTeacher';
  }
  await remember({ signedIn: true, seen: {} });
  return 'ok';
}

/** Signs the teacher out and forgets the totals seen. The student identity stays as it was. */
export async function signOut(): Promise<void> {
  await driver().teacher.signOut();
  await remember({ signedIn: false, seen: {} });
}

/** Sends a post to the server function with the teacher's sign-in (Phase 12, src/posting/). */
export function postToTeacherFunction(request: PostRequest): Promise<PostOutcome> {
  return driver().teacher.post(request);
}

/** rpc('is_teacher') for the teacher session. */
export function isTeacher(): Promise<boolean | 'offline'> {
  return driver().teacher.isTeacher();
}

/** rpc('reaction_stats', { since }), `null` for all, with every count a number. */
export async function totals(since: string | null): Promise<{ ok: true; rows: LessonTotals[] } | { ok: false; why: 'offline' | 'teachersOnly' }> {
  const result = await driver().teacher.stats(since);
  return result.ok ? { ok: true, rows: normalizeStats(result.rows) } : result;
}

/**
 * Asks for the totals of one chip and keeps them with the time. "stale": the database could not be
 * reached (the last totals seen stay); "signedOut": the database answered "teachers only" (the
 * owner took this account off the list), so this phone signed out.
 */
export async function refreshTotals(range: Range, now = new Date()): Promise<'fresh' | 'stale' | 'signedOut'> {
  const result = await totals(sinceOf(range, now));
  if (!result.ok) {
    if (result.why === 'offline') return 'stale';
    await signOut();
    return 'signedOut';
  }
  const { signedIn, seen } = useTeacher.getState();
  if (!signedIn) return 'signedOut'; // signed out while the answer was on its way
  await remember({ signedIn, seen: { ...seen, [range]: { rows: result.rows, at: now.toISOString() } } });
  return 'fresh';
}
