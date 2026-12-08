/**
 * The words the backend speaks, shared by the real one (supabase.ts) and the fake one (fake.ts).
 *
 * A "driver" is the thin layer that talks to the database. Everything that decides WHAT to send
 * and WHEN (identity.ts, answers.ts, deletion.ts, teacher.ts) sits above it and is the same for
 * the real database and the fake, so the tests of those rules run on the fake.
 */
import type { Difficulty, Feeling } from '@/practice/types';

import type { PostRequest, PostResult } from '../../supabase/functions/teacher-post/lib/contract.ts';

/**
 * How a request ended.
 *   ok        done
 *   offline   no answer in time: no network, a timeout (10 seconds), the database asleep or busy,
 *             a session that needs refreshing. Try again later, quietly.
 *   refused   the database's rules said no (a Postgres error, such as the 300-answer cap). Never
 *             retried, so nothing loops.
 */
export type Outcome = 'ok' | 'offline' | 'refused';

/** One answer, as the table "reactions" takes it. The database fills user_id from the session. */
export type ReactionRow = { lesson_slug: string; difficulty: Difficulty; feeling: Feeling | null };

/** One phone's notification address, as rpc('register_push_token') takes it (Phase 10). */
export type PushTokenRow = { p_token: string; p_platform: 'android' | 'ios'; p_enabled: boolean };

/** What a teacher's sign-in came to, before asking whether the account is a teacher. */
export type SignInOutcome = 'ok' | 'wrong' | 'offline';

/**
 * What a post from Maria's phone came to (Phase 12): the server function's answer, or "offline"
 * when it could not be reached in time (no network, the 90 seconds passed). An offline post may or
 * may not have been made: the app says so, and "Your posts" shows what arrived.
 */
export type PostOutcome = PostResult | 'offline';

/** Maria's totals, as the database gave them (read leniently by totals.ts), or why not. */
export type StatsOutcome = { ok: true; rows: unknown } | { ok: false; why: 'offline' | 'teachersOnly' };

export type Driver = {
  /** The anonymous identity of this install: the person's own answers. Never on the web preview. */
  student: {
    /** True when a student session is kept on this phone (read from storage: no network). */
    stored: () => Promise<boolean>;
    /** Is there a usable session? "offline" when one is kept but cannot be refreshed now. */
    session: () => Promise<'yes' | 'no' | 'offline'>;
    signInAnonymously: () => Promise<Outcome>;
    upsertReaction: (row: ReactionRow) => Promise<Outcome>;
    /** rpc('delete_my_data'): every answer this identity sent, and its notification addresses. */
    deleteMyData: () => Promise<Outcome>;
    /** rpc('register_push_token'): this phone's notification address, news on or off (Phase 10). */
    registerPushToken: (row: PushTokenRow) => Promise<Outcome>;
    /** Forgets the session on this phone (never needs the network). */
    signOut: () => Promise<void>;
  };
  /** Maria's sign-in, kept apart from the student's. */
  teacher: {
    signIn: (email: string, password: string) => Promise<SignInOutcome>;
    /** rpc('is_teacher'). */
    isTeacher: () => Promise<boolean | 'offline'>;
    /** rpc('reaction_stats', { since }), `null` for all time. */
    stats: (since: string | null) => Promise<StatsOutcome>;
    /** Sends a post to the server function "teacher-post" with the teacher's sign-in (Phase 12). */
    post: (request: PostRequest) => Promise<PostOutcome>;
    signOut: () => Promise<void>;
  };
};
