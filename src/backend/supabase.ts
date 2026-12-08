/**
 * The real driver: the ONLY file of the app that imports @supabase/supabase-js
 * (src/backend/config.test.ts fails if another file outside src/backend/ does).
 *
 * Two clients, kept apart, each with its own session in AsyncStorage:
 *   student   the anonymous identity of this install (ywm:auth:student:v1), never on the web
 *   teacher   Maria's email and password (ywm:auth:teacher:v1)
 * Signing in as a teacher never replaces the student identity, so the phone's own answers stay
 * deletable whatever Maria does with her sign-in.
 *
 * Both clients are made on first use, never at launch. Sessions refresh only while the app is in
 * the foreground (Expo's Supabase guide). Every request gives up after 10 seconds. supabase-js may
 * warn about two clients in one place: with two storage keys that is expected.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, isAuthRetryableFetchError, type AuthError, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '@/config';

import { POST_FUNCTION, postResult } from '../../supabase/functions/teacher-post/lib/contract.ts';

import type { Driver, Outcome, PostOutcome, StatsOutcome } from './types';

/** How long any request may take before the app stops waiting for it. */
export const REQUEST_TIMEOUT_MS = 10_000;

/**
 * How long a post may take (Phase 12): a photo is up to 1.3 MB to send on a slow phone network,
 * and the server function then makes a commit on GitHub (a few seconds).
 */
export const POST_TIMEOUT_MS = 90_000;

/** Where each session is kept on the phone. Not touched by "Delete my data" (deletion.ts signs out instead). */
export const sessionKeys = { student: 'ywm:auth:student:v1', teacher: 'ywm:auth:teacher:v1' } as const;
type Who = keyof typeof sessionKeys;

/** fetch, giving up after REQUEST_TIMEOUT_MS (and still obeying the caller's own signal). */
const timedFetch: typeof fetch = (input, init) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const outer = init?.signal;
  if (outer) {
    if (outer.aborted) controller.abort();
    else outer.addEventListener('abort', () => controller.abort());
  }
  return fetch(input, { ...init, signal: controller.signal }).finally(() => clearTimeout(timer));
};

const clients: Partial<Record<Who, SupabaseClient>> = {};

function client(who: Who): SupabaseClient {
  const existing = clients[who];
  if (existing) return existing;
  const made = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      storage: AsyncStorage,
      storageKey: sessionKeys[who],
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
    global: { fetch: timedFetch },
  });
  // On a phone, refresh the session only while the app is in the foreground. (On the web the
  // library follows the page's visibility by itself.)
  if (Platform.OS !== 'web') {
    if (AppState.currentState === 'active') void made.auth.startAutoRefresh();
    AppState.addEventListener('change', (state) => {
      if (state === 'active') void made.auth.startAutoRefresh();
      else void made.auth.stopAutoRefresh();
    });
  }
  clients[who] = made;
  return made;
}

/** A sign-in or sign-up error: no network or the server unwell is "offline"; anything else "refused". */
function authOutcome(error: AuthError | null): Outcome {
  if (!error) return 'ok';
  if (isAuthRetryableFetchError(error)) return 'offline';
  const status = error.status ?? 0;
  if (status === 0 || status >= 500 || status === 408 || status === 429) return 'offline';
  return 'refused';
}

type DbError = { code?: string } | null;

/**
 * A request to the database. status 0 is no answer at all (no network, the 10 seconds passed);
 * 5xx the database asleep or busy; 401 a session that is missing or out of date (the library
 * refreshes it, or forgets it if the server no longer knows it, before the next try). Those are
 * tried again later. Anything else is the database's rules saying no.
 */
function dbOutcome(error: DbError, status: number): Outcome {
  if (!error) return 'ok';
  if (status === 0 || status >= 500 || status === 401 || status === 408 || status === 429) return 'offline';
  return 'refused';
}

/** Runs a request; a throw (which the library should never do) counts as no answer. */
async function safely<T>(run: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await run();
  } catch {
    return fallback;
  }
}

export const supabaseDriver: Driver = {
  student: {
    stored: async () => safely(async () => (await AsyncStorage.getItem(sessionKeys.student)) !== null, false),

    session: () =>
      safely(async () => {
        const { data, error } = await client('student').auth.getSession();
        if (data.session) return 'yes' as const;
        // A session the library could not refresh but still keeps is never replaced by a second
        // anonymous identity: wait for the network instead.
        if (error && (authOutcome(error) === 'offline' || (await supabaseDriver.student.stored()))) return 'offline' as const;
        return 'no' as const;
      }, 'offline' as const),

    signInAnonymously: () =>
      safely(async () => authOutcome((await client('student').auth.signInAnonymously()).error), 'offline' as Outcome),

    upsertReaction: (row) =>
      safely(async () => {
        const { error, status } = await client('student').from('reactions').upsert(row, { onConflict: 'user_id,lesson_slug' });
        return dbOutcome(error, status);
      }, 'offline' as Outcome),

    deleteMyData: () =>
      safely(async () => {
        const { error, status } = await client('student').rpc('delete_my_data');
        return dbOutcome(error, status);
      }, 'offline' as Outcome),

    registerPushToken: (row) =>
      safely(async () => {
        const { error, status } = await client('student').rpc('register_push_token', row);
        return dbOutcome(error, status);
      }, 'offline' as Outcome),

    signOut: () =>
      safely(async () => {
        // "local": the session leaves this phone at once, whatever the network does.
        await client('student').auth.signOut({ scope: 'local' });
      }, undefined),
  },

  teacher: {
    signIn: (email, password) =>
      safely(async () => {
        const { error } = await client('teacher').auth.signInWithPassword({ email, password });
        if (!error) return 'ok' as const;
        // Wrong details, an account not confirmed: the same calm sentence.
        return authOutcome(error) === 'offline' ? ('offline' as const) : ('wrong' as const);
      }, 'offline' as const),

    isTeacher: () =>
      safely(async () => {
        const { data, error, status } = await client('teacher').rpc('is_teacher');
        if (error) return dbOutcome(error, status) === 'offline' ? ('offline' as const) : false;
        return data === true;
      }, 'offline' as const),

    stats: (since) =>
      safely(async (): Promise<StatsOutcome> => {
        const { data, error, status } = await client('teacher').rpc('reaction_stats', { since });
        if (!error) return { ok: true, rows: data };
        // 42501: "teachers only" (this account is no longer on the list), or no teacher session at
        // all (the server no longer knows it). Only an answer from the database itself says so.
        if (status > 0 && status < 500 && (error as DbError)?.code === '42501') return { ok: false, why: 'teachersOnly' };
        return { ok: false, why: 'offline' };
      }, { ok: false, why: 'offline' } as StatsOutcome),

    post: (request) =>
      safely(async (): Promise<PostOutcome> => {
        // The session as it is now (the library refreshes it first when it is about to expire).
        const { data } = await client('teacher').auth.getSession();
        const token = data.session?.access_token;
        if (!token) return { ok: false, problem: 'teachersOnly' };
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), POST_TIMEOUT_MS);
        try {
          const response = await fetch(`${SUPABASE_URL}/functions/v1/${POST_FUNCTION}`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}`, apikey: SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
            body: JSON.stringify(request),
            signal: controller.signal,
          });
          const answer = postResult.safeParse(await response.json().catch(() => undefined));
          if (answer.success) return answer.data;
          // Not the function's own answer: Supabase's gate refused the sign-in, or something between.
          if (response.status === 401) return { ok: false, problem: 'teachersOnly' };
          return response.status === 404 ? { ok: false, problem: 'notSetUp' } : 'offline';
        } finally {
          clearTimeout(timer);
        }
      }, 'offline' as PostOutcome),

    signOut: () =>
      safely(async () => {
        await client('teacher').auth.signOut({ scope: 'local' });
      }, undefined),
  },
};
