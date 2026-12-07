/**
 * The fake backend: the same driver as supabase.ts, kept in memory. Used by the tests, the design
 * gallery, and by the web preview and the preview app when the address has ?backend=fake. Never in
 * the public app (state.ts, canUseFake). Nothing it holds leaves the phone or the browser.
 *
 * It behaves like the real database where the app's rules depend on it: one row per identity and
 * lesson (a new answer replaces the old one), the 300-answer cap, "teachers only" for the totals,
 * delete_my_data, and counts that come back as text, as a Postgres bigint may. It also holds
 * invented answers for the first three lessons of the content and for one slug the content does not
 * know, so "How lessons felt" has something to show:
 *
 *   lesson 1   8 answers, 20 days ago   2 too gentle · 5 just right · 1 too much   Calmer 3 · Tired 1
 *   lesson 2   5 answers, 12 days ago   0 · 4 · 1                                  Energised 2 · Stronger 1
 *   lesson 3   2 answers, 40 days ago   1 · 1 · 0                                  (no feelings)
 *   unknown    3 answers, 20 days ago   ("3 answers for lessons no longer in the app")
 * So All shows four, 30 days three, and 7 days nothing until an answer is sent to it.
 */
import { useContent } from '@/content/store';
import type { Difficulty, Feeling } from '@/practice/types';

import type { PostRequest } from '../../supabase/functions/teacher-post/lib/contract.ts';

import { normalizeStats, type LessonTotals } from './totals';
import type { Driver, Outcome, ReactionRow } from './types';

/** The fake's two accounts, for checking the sign-in page. Any other password is wrong. */
export const FAKE_TEACHER = 'maria@example.com';
export const FAKE_STUDENT_ACCOUNT = 'someone@example.com';
export const FAKE_PASSWORD = 'practice';
/** A slug that no content will ever hold. */
export const FAKE_UNKNOWN_SLUG = 'a-lesson-no-longer-here';
/** The cap of supabase/migrations/20261116000000_init.sql (reactions_guard). */
export const ANSWER_CAP = 300;

type Row = ReactionRow & { user: string; updated_at: string };

const DAY_MS = 24 * 60 * 60 * 1000;

/** The invented answers, for the first three lessons of `slugs` and one unknown slug. */
export function inventedRows(slugs: readonly string[], now: Date): Row[] {
  const ago = (days: number) => new Date(now.getTime() - days * DAY_MS).toISOString();
  const plan: { slug: string | undefined; days: number; answers: [Difficulty, Feeling | null][] }[] = [
    {
      slug: slugs[0],
      days: 20,
      answers: [
        ['gentle', 'calmer'], ['gentle', null], ['right', 'calmer'], ['right', 'calmer'],
        ['right', 'tired'], ['right', null], ['right', null], ['much', null],
      ],
    },
    {
      slug: slugs[1],
      days: 12,
      answers: [['right', 'energised'], ['right', 'energised'], ['right', 'stronger'], ['right', null], ['much', null]],
    },
    { slug: slugs[2], days: 40, answers: [['gentle', null], ['right', null]] },
    { slug: FAKE_UNKNOWN_SLUG, days: 20, answers: [['right', null], ['right', null], ['gentle', null]] },
  ];
  return plan.flatMap(({ slug, days, answers }, p) =>
    slug === undefined
      ? []
      : answers.map(([difficulty, feeling], i) => ({
          user: `invented-${p}-${i}`,
          lesson_slug: slug,
          difficulty,
          feeling,
          updated_at: ago(days),
        })),
  );
}

/** reaction_stats in JavaScript: totals per lesson since a moment, most answers first, counts as text. */
export function statsOf(rows: readonly Row[], since: string | null): Record<string, string>[] {
  const from = since === null ? -Infinity : Date.parse(since);
  const by = new Map<string, Row[]>();
  for (const row of rows) {
    if (Date.parse(row.updated_at) < from) continue;
    by.set(row.lesson_slug, [...(by.get(row.lesson_slug) ?? []), row]);
  }
  const n = (list: Row[], test: (r: Row) => boolean) => String(list.filter(test).length);
  return [...by.entries()]
    .sort(([a, x], [b, y]) => y.length - x.length || (a < b ? -1 : 1))
    .map(([slug, list]) => ({
      lesson_slug: slug,
      total: String(list.length),
      gentle: n(list, (r) => r.difficulty === 'gentle'),
      just_right: n(list, (r) => r.difficulty === 'right'),
      too_much: n(list, (r) => r.difficulty === 'much'),
      calmer: n(list, (r) => r.feeling === 'calmer'),
      energised: n(list, (r) => r.feeling === 'energised'),
      stronger: n(list, (r) => r.feeling === 'stronger'),
      tired: n(list, (r) => r.feeling === 'tired'),
      last_at: list.map((r) => r.updated_at).sort().at(-1) ?? '',
    }));
}

/** The invented totals for all time, as the page reads them (the gallery, ?backend=fake,teacher). */
export function inventedTotals(slugs: readonly string[], now: Date): LessonTotals[] {
  return normalizeStats(statsOf(inventedRows(slugs, now), null));
}

/** The fake "server" and the fake "phone storage" of its two sessions. Tests read and steer it. */
export type FakeWorld = {
  online: boolean;
  /** How many anonymous identities were ever made. */
  anonymousSignIns: number;
  /** The student session kept on this phone: its user id. */
  student?: string;
  /** The teacher session kept on this phone: its email. */
  teacher?: string;
  /** Emails on the teachers list. */
  teachers: Set<string>;
  /** Answers sent from this phone (the invented ones are added when the totals are asked for). */
  rows: Row[];
  /** Notification addresses registered (Phase 10), by token, as push_tokens holds them. */
  tokens: Map<string, { user: string; enabled: boolean }>;
  /** Every request, in order: "upsert lesson-a", "delete_my_data", "signInAnonymously"… */
  log: string[];
  /** When set, every request waits for it first (a test holds a send "on its way"). */
  gate?: Promise<void>;
  /** How many requests are waiting at the gate. */
  waiting: number;
  /** The invented answers are part of the totals (off in some tests). */
  invented: boolean;
  /** What the teacher posted (Phase 12), in order. Nothing is published: the content stays as it was. */
  posts: PostRequest[];
};

export const fakeWorld: FakeWorld = freshWorld();

function freshWorld(): FakeWorld {
  return { online: true, anonymousSignIns: 0, teachers: new Set([FAKE_TEACHER]), rows: [], tokens: new Map(), log: [], invented: true, waiting: 0, posts: [] };
}

/** Back to an empty world: online, no sessions, no answers, Maria on the teachers list. */
export function resetFake(): void {
  Object.assign(fakeWorld, freshWorld());
  delete fakeWorld.student;
  delete fakeWorld.teacher;
  delete fakeWorld.gate;
}

/** Holds every request until the returned function is called (to test a send on its way). */
export function holdRequests(): () => void {
  let release = () => {};
  fakeWorld.gate = new Promise<void>((resolve) => {
    release = () => {
      delete fakeWorld.gate;
      resolve();
    };
  });
  return release;
}

/** One request: waits for the gate, writes the log, and answers "offline" when the network is off. */
async function request(name: string): Promise<boolean> {
  if (fakeWorld.gate) {
    fakeWorld.waiting += 1;
    await fakeWorld.gate;
    fakeWorld.waiting -= 1;
  }
  fakeWorld.log.push(name);
  return fakeWorld.online;
}

function lessonSlugs(): string[] {
  return useContent.getState().content.lessons.map((l) => l.slug);
}

export const fakeDriver: Driver = {
  student: {
    stored: async () => fakeWorld.student !== undefined,
    // A kept session works without the network, as long as it has not expired (it never does here).
    session: async () => (fakeWorld.student !== undefined ? 'yes' : 'no'),
    signInAnonymously: async () => {
      if (!(await request('signInAnonymously'))) return 'offline';
      fakeWorld.anonymousSignIns += 1;
      fakeWorld.student = `anonymous-${fakeWorld.anonymousSignIns}`;
      return 'ok';
    },
    upsertReaction: async (row): Promise<Outcome> => {
      if (!(await request(`upsert ${row.lesson_slug}`))) return 'offline';
      const user = fakeWorld.student;
      if (!user) return 'offline'; // no session: the real database answers 401
      const mine = fakeWorld.rows.filter((r) => r.user === user);
      const existing = mine.find((r) => r.lesson_slug === row.lesson_slug);
      if (!existing && mine.length >= ANSWER_CAP) return 'refused'; // "too many reactions for one user"
      const updated = { ...row, user, updated_at: new Date().toISOString() };
      fakeWorld.rows = [...fakeWorld.rows.filter((r) => r !== existing), updated];
      return 'ok';
    },
    deleteMyData: async () => {
      if (!(await request('delete_my_data'))) return 'offline';
      const user = fakeWorld.student;
      if (!user) return 'offline';
      fakeWorld.rows = fakeWorld.rows.filter((r) => r.user !== user);
      for (const [token, row] of fakeWorld.tokens) if (row.user === user) fakeWorld.tokens.delete(token);
      return 'ok';
    },
    registerPushToken: async (row) => {
      if (!(await request(`register_push_token ${row.p_enabled ? 'on' : 'off'}`))) return 'offline';
      const user = fakeWorld.student;
      if (!user) return 'offline'; // no session: the real database answers 401
      // The database's own check (push_tokens.token: 20 to 200 characters).
      if (row.p_token.length < 20 || row.p_token.length > 200) return 'refused';
      // A token belongs to one identity: registering it again moves it (a reinstall, Delete my data).
      fakeWorld.tokens.set(row.p_token, { user, enabled: row.p_enabled });
      return 'ok';
    },
    signOut: async () => {
      fakeWorld.log.push('student signOut');
      delete fakeWorld.student;
    },
  },

  teacher: {
    signIn: async (email, password) => {
      if (!(await request('teacher signIn'))) return 'offline';
      const known = email.trim().toLowerCase();
      if (password !== FAKE_PASSWORD || (known !== FAKE_TEACHER && known !== FAKE_STUDENT_ACCOUNT)) return 'wrong';
      fakeWorld.teacher = known;
      return 'ok';
    },
    isTeacher: async () => {
      if (!(await request('is_teacher'))) return 'offline';
      return fakeWorld.teacher !== undefined && fakeWorld.teachers.has(fakeWorld.teacher);
    },
    stats: async (since) => {
      if (!(await request(`reaction_stats ${since ?? 'all'}`))) return { ok: false, why: 'offline' };
      if (!fakeWorld.teacher || !fakeWorld.teachers.has(fakeWorld.teacher)) return { ok: false, why: 'teachersOnly' };
      const invented = fakeWorld.invented ? inventedRows(lessonSlugs(), new Date()) : [];
      return { ok: true, rows: statsOf([...invented, ...fakeWorld.rows], since) };
    },
    post: async (asked) => {
      if (!(await request(`teacher-post ${asked.action}`))) return 'offline';
      if (!fakeWorld.teacher || !fakeWorld.teachers.has(fakeWorld.teacher)) return { ok: false, problem: 'teachersOnly' };
      fakeWorld.posts.push(asked);
      // A new post gets a name from its title, as the server function would give it.
      const title = 'fields' in asked && 'title' in asked.fields ? asked.fields.title : undefined;
      const given = 'slug' in asked ? asked.slug : undefined;
      const slug = given ?? (title ? title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'post' : undefined);
      return { ok: true, slug, commit: `fake-${fakeWorld.posts.length}` };
    },
    signOut: async () => {
      fakeWorld.log.push('teacher signOut');
      delete fakeWorld.teacher;
    },
  },
};
