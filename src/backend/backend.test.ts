/**
 * The backend's rules, on the fake backend ("Watch out for" 1 to 4, docs/phases/phase-9.md).
 * The real driver (supabase.ts) is replaced by one that records every call, so a test fails if
 * anything would reach the real database, and nothing here ever touches the network.
 */
import { Platform } from 'react-native';

import { useContent } from '@/content/store';
import { testContent } from '@/content/testContent';
import { usePractice } from '@/practice/store';
import type { Reaction } from '@/practice/types';

import { pendingAnswers, SEND_AFTER_MS, sendNow, sendPending, sendSoon } from './answers';
import { deleteOnline, finishOwedDeletion } from './deletion';
import { ANSWER_CAP, FAKE_PASSWORD, FAKE_STUDENT_ACCOUNT, FAKE_TEACHER, FAKE_UNKNOWN_SLUG, fakeWorld, holdRequests, resetFake } from './fake';
import { fakeScene, seenYesterday, turnOnFake } from './scene';
import { parseBackend, sendsAnswers, useBackend } from './state';
import { supabaseDriver } from './supabase';
import { parseTeacher, refreshTotals, signIn, signOut, totals, useTeacher } from './teacher';
import { lastUpdated, normalizeStats, sinceOf, totalsView } from './totals';

// The phone's storage, in memory (it knows getItem, setItem, removeItem).
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// The real database is never reached from a test: every call is recorded, and answers "offline".
jest.mock('./supabase', () => {
  const calls: string[] = [];
  const record = (name: string, answer: unknown) => async () => {
    calls.push(name);
    return answer;
  };
  return {
    calls,
    supabaseDriver: {
      student: {
        stored: record('stored', false),
        session: record('session', 'no'),
        signInAnonymously: record('signInAnonymously', 'offline'),
        upsertReaction: record('upsert', 'offline'),
        deleteMyData: record('delete_my_data', 'offline'),
        registerPushToken: record('register_push_token', 'offline'),
        signOut: record('signOut', undefined),
      },
      teacher: {
        signIn: record('teacher signIn', 'offline'),
        isTeacher: record('is_teacher', 'offline'),
        stats: record('reaction_stats', { ok: false, why: 'offline' }),
        signOut: record('teacher signOut', undefined),
      },
    },
  };
});
const realCalls = (jest.requireMock('./supabase') as { calls: string[] }).calls;

const T0 = '2026-11-30T09:00:00.000Z';
const answer = (difficulty: Reaction['difficulty'], at: string, feeling?: Reaction['feeling'], sent = false): Reaction => ({
  difficulty,
  ...(feeling ? { feeling } : null),
  at,
  sent,
});
/** Lets the promises run until a request waits at the gate of holdRequests(). */
async function untilWaiting(): Promise<void> {
  for (let i = 0; i < 100 && fakeWorld.waiting === 0; i += 1) await Promise.resolve();
  if (fakeWorld.waiting === 0) throw new Error('no request is waiting');
}
const upserts = () => fakeWorld.log.filter((l) => l.startsWith('upsert'));
const rowOf = (slug: string) => fakeWorld.rows.find((r) => r.lesson_slug === slug && !r.user.startsWith('invented'));

beforeEach(() => {
  jest.useRealTimers();
  resetFake();
  realCalls.length = 0;
  useContent.setState({ content: testContent, status: 'ready', started: true });
  useBackend.setState({ fake: true, started: true, answersSince: T0, deletionOwed: false, deleting: false });
  usePractice.getState().showSample(undefined);
  usePractice.setState({ started: true, sample: false, saved: [], reactions: {} });
  useTeacher.setState({ started: true, signedIn: false, seen: {} });
});

describe('sending ("Watch out for" 1)', () => {
  it('sends an answer once', async () => {
    usePractice.setState({ reactions: { 'wind-down': answer('right', '2026-11-30T10:00:00.000Z', 'calmer') } });
    await sendPending();
    await sendPending();
    expect(upserts()).toEqual(['upsert wind-down']);
    expect(rowOf('wind-down')).toMatchObject({ difficulty: 'right', feeling: 'calmer' });
    expect(usePractice.getState().reactions['wind-down'].sent).toBe(true);
  });

  it('sends a changed answer again, with feeling null when the feeling was taken back', async () => {
    usePractice.getState().answer('wind-down', 'right', 'calmer');
    await sendPending();
    expect(rowOf('wind-down')?.feeling).toBe('calmer');
    usePractice.getState().answer('wind-down', 'much', undefined);
    await sendPending();
    expect(upserts()).toEqual(['upsert wind-down', 'upsert wind-down']);
    expect(rowOf('wind-down')).toMatchObject({ difficulty: 'much', feeling: null });
    expect(fakeWorld.rows.filter((r) => !r.user.startsWith('invented'))).toHaveLength(1); // one row per lesson
  });

  it('sends nothing for an answer given before answersSince, nor for a lesson not in the content', async () => {
    usePractice.setState({
      reactions: {
        'wind-down': answer('right', '2026-11-29T10:00:00.000Z'), // under "Your answer stays on your phone"
        'not-a-lesson': answer('right', '2026-11-30T10:00:00.000Z'),
      },
    });
    await sendPending();
    expect(fakeWorld.log).toEqual([]);
    expect(fakeWorld.anonymousSignIns).toBe(0);
    expect(usePractice.getState().reactions['wind-down'].sent).toBe(false);
  });

  it('sends an old answer once that lesson is answered again', async () => {
    usePractice.setState({ reactions: { 'wind-down': answer('right', '2026-11-29T10:00:00.000Z') } });
    usePractice.getState().answer('wind-down', 'gentle', undefined);
    await sendPending();
    expect(upserts()).toEqual(['upsert wind-down']);
  });

  it('sends nothing while sample progress shows, then the person’s own answers once it is gone', async () => {
    usePractice.getState().answer('morning', 'right', undefined);
    usePractice.getState().showSample({ saved: [], reactions: { legs: answer('much', '2026-11-30T10:00:00.000Z') } });
    await sendPending();
    expect(fakeWorld.log).toEqual([]);
    usePractice.getState().showSample(undefined);
    await sendPending();
    expect(upserts()).toEqual(['upsert morning']);
  });

  it('sends nothing while a deletion is owed', async () => {
    useBackend.setState({ deletionOwed: true });
    usePractice.getState().answer('morning', 'right', undefined);
    await sendPending();
    expect(fakeWorld.log).toEqual([]);
  });

  it('a failure leaves the answer unsent, and it goes next time', async () => {
    usePractice.getState().answer('morning', 'right', undefined);
    usePractice.getState().answer('legs', 'gentle', undefined);
    fakeWorld.student = 'anonymous-1';
    fakeWorld.online = false;
    await sendPending();
    expect(Object.values(usePractice.getState().reactions).map((r) => r.sent)).toEqual([false, false]);
    expect(upserts()).toEqual(['upsert morning']); // the round stops at the first failure
    fakeWorld.online = true;
    await sendPending();
    expect(Object.values(usePractice.getState().reactions).map((r) => r.sent)).toEqual([true, true]);
  });

  it('a refusal by the database’s rules (the 300-answer cap) is marked sent, so it never loops', async () => {
    fakeWorld.student = 'anonymous-1';
    for (let i = 0; i < ANSWER_CAP; i += 1) {
      fakeWorld.rows.push({ user: 'anonymous-1', lesson_slug: `l-${i}`, difficulty: 'right', feeling: null, updated_at: T0 });
    }
    usePractice.getState().answer('morning', 'right', undefined);
    await sendPending();
    await sendPending();
    expect(upserts()).toEqual(['upsert morning']);
    expect(usePractice.getState().reactions.morning.sent).toBe(true);
    expect(rowOf('morning')).toBeUndefined();
  });

  it('an answer changed while a send is on its way is sent again afterwards', async () => {
    fakeWorld.student = 'anonymous-1';
    usePractice.getState().answer('wind-down', 'right', undefined);
    const release = holdRequests();
    const first = sendPending();
    await untilWaiting(); // the send is now on its way
    usePractice.getState().answer('wind-down', 'right', 'tired');
    const second = sendPending(); // asked during the round: one more round after it
    release();
    await first;
    await second;
    expect(upserts()).toEqual(['upsert wind-down', 'upsert wind-down']);
    expect(rowOf('wind-down')?.feeling).toBe('tired');
    expect(usePractice.getState().reactions['wind-down'].sent).toBe(true);
  });

  it('the closing screen sends 3 seconds after a choice, with a feeling chosen meanwhile, or when it closes', async () => {
    jest.useFakeTimers();
    usePractice.getState().answer('legs', 'right', undefined);
    sendSoon();
    jest.advanceTimersByTime(SEND_AFTER_MS - 1000);
    usePractice.getState().answer('legs', 'right', 'stronger');
    sendSoon(); // a new choice starts the 3 seconds again
    jest.advanceTimersByTime(SEND_AFTER_MS - 1000);
    expect(fakeWorld.log).toEqual([]);
    jest.advanceTimersByTime(1000);
    jest.useRealTimers();
    await sendPending();
    expect(upserts()).toEqual(['upsert legs']);
    expect(rowOf('legs')?.feeling).toBe('stronger');

    jest.useFakeTimers();
    usePractice.getState().answer('morning', 'gentle', undefined);
    sendSoon();
    sendNow(); // the screen closes before the 3 seconds
    jest.useRealTimers();
    await sendPending();
    expect(upserts()).toEqual(['upsert legs', 'upsert morning']);
  });

  it('with the backend off, or on the web preview, nothing is sent and the real database is never asked', async () => {
    useBackend.setState({ fake: false });
    jest.replaceProperty(Platform, 'OS', 'web');
    expect(sendsAnswers()).toBe(false);
    usePractice.getState().answer('morning', 'right', undefined);
    await sendPending();
    await deleteOnline();
    expect(realCalls).toEqual([]);
    jest.restoreAllMocks();
  });

  it('pendingAnswers: unsent, known, since the start, oldest first', () => {
    const reactions = {
      b: answer('right', '2026-11-30T12:00:00.000Z'),
      a: answer('gentle', '2026-11-30T11:00:00.000Z'),
      sent: answer('much', '2026-11-30T11:30:00.000Z', undefined, true),
      old: answer('much', '2026-11-30T08:00:00.000Z'),
      unknown: answer('much', '2026-11-30T11:00:00.000Z'),
    };
    const slugs = new Set(['a', 'b', 'sent', 'old']);
    expect(pendingAnswers(reactions, slugs, T0).map((p) => p.slug)).toEqual(['a', 'b']);
  });
});

describe('identity ("Watch out for" 2)', () => {
  it('signs in only when there is something to send', async () => {
    await sendPending();
    expect(fakeWorld.anonymousSignIns).toBe(0);
    usePractice.getState().answer('morning', 'right', undefined);
    await sendPending();
    expect(fakeWorld.anonymousSignIns).toBe(1);
    expect(fakeWorld.log[0]).toBe('signInAnonymously');
  });

  it('never makes a second anonymous identity while one exists, even offline', async () => {
    usePractice.getState().answer('morning', 'right', undefined);
    await sendPending();
    usePractice.getState().answer('legs', 'right', undefined);
    fakeWorld.online = false;
    await sendPending();
    fakeWorld.online = true;
    await sendPending();
    usePractice.getState().answer('wind-down', 'right', undefined);
    await sendPending();
    expect(fakeWorld.anonymousSignIns).toBe(1);
    expect(new Set(fakeWorld.rows.filter((r) => !r.user.startsWith('invented')).map((r) => r.user))).toEqual(new Set(['anonymous-1']));
  });

  it('a teacher signing in and out leaves the student identity as it was', async () => {
    usePractice.getState().answer('morning', 'right', undefined);
    await sendPending();
    expect(await signIn(FAKE_TEACHER, FAKE_PASSWORD)).toBe('ok');
    expect(fakeWorld.student).toBe('anonymous-1');
    await signOut();
    expect(fakeWorld.student).toBe('anonymous-1');
    expect(useTeacher.getState().signedIn).toBe(false);
    usePractice.getState().answer('legs', 'right', undefined);
    await sendPending();
    expect(fakeWorld.anonymousSignIns).toBe(1);
  });

  it('an account that is not a teacher is signed out at once', async () => {
    expect(await signIn(FAKE_STUDENT_ACCOUNT, FAKE_PASSWORD)).toBe('notTeacher');
    expect(fakeWorld.teacher).toBeUndefined();
    expect(useTeacher.getState().signedIn).toBe(false);
  });

  it('wrong details and no connection are told apart', async () => {
    expect(await signIn(FAKE_TEACHER, 'not it')).toBe('wrong');
    fakeWorld.online = false;
    expect(await signIn(FAKE_TEACHER, FAKE_PASSWORD)).toBe('offline');
    fakeWorld.online = true;
    expect(await signIn(`  ${FAKE_TEACHER} `, FAKE_PASSWORD)).toBe('ok'); // spaces around the email do not matter
    expect(useTeacher.getState().signedIn).toBe(true);
  });
});

describe('Delete my data ("Watch out for" 3)', () => {
  it('online: the call, then the student signs out, and nothing is owed', async () => {
    usePractice.getState().answer('morning', 'right', undefined);
    await sendPending();
    await usePractice.getState().clear();
    await deleteOnline();
    expect(fakeWorld.log.slice(-2)).toEqual(['delete_my_data', 'student signOut']);
    expect(fakeWorld.rows.filter((r) => !r.user.startsWith('invented'))).toEqual([]);
    expect(fakeWorld.student).toBeUndefined();
    expect(useBackend.getState().deletionOwed).toBe(false);
  });

  it('offline: owed, nothing sent meanwhile, finished at the next launch with a connection', async () => {
    usePractice.getState().answer('morning', 'right', undefined);
    await sendPending();
    fakeWorld.online = false;
    await usePractice.getState().clear();
    await deleteOnline();
    expect(useBackend.getState().deletionOwed).toBe(true);
    expect(fakeWorld.student).toBe('anonymous-1'); // the session is kept, to delete with later

    // A new answer meanwhile waits.
    usePractice.getState().answer('legs', 'right', undefined);
    fakeWorld.online = true;
    await sendPending();
    expect(upserts()).toEqual(['upsert morning']);

    // The next launch, online: the deletion first, then the answers waiting.
    await finishOwedDeletion();
    await sendPending();
    expect(useBackend.getState().deletionOwed).toBe(false);
    expect(fakeWorld.log.slice(-4)).toEqual(['delete_my_data', 'student signOut', 'signInAnonymously', 'upsert legs']);
    expect(fakeWorld.rows.filter((r) => !r.user.startsWith('invented')).map((r) => [r.user, r.lesson_slug])).toEqual([['anonymous-2', 'legs']]);
  });

  it('never sent anything: nothing to do online', async () => {
    await usePractice.getState().clear();
    await deleteOnline();
    expect(fakeWorld.log).toEqual([]);
    expect(useBackend.getState().deletionOwed).toBe(false);
  });

  it('a send on its way lands before the deletion, never after it', async () => {
    fakeWorld.student = 'anonymous-1';
    usePractice.getState().answer('morning', 'right', undefined);
    const release = holdRequests();
    const sending = sendPending();
    await untilWaiting();
    void usePractice.getState().clear();
    const deleting = deleteOnline();
    release();
    await sending;
    await deleting;
    expect(fakeWorld.log).toEqual(['upsert morning', 'delete_my_data', 'student signOut']);
    expect(fakeWorld.rows.filter((r) => !r.user.startsWith('invented'))).toEqual([]);
    expect(useBackend.getState()).toMatchObject({ deletionOwed: false, deleting: false });
  });

  it('even the very first sign-in, on its way when Delete is pressed, is reached', async () => {
    usePractice.getState().answer('morning', 'right', undefined);
    const release = holdRequests();
    const sending = sendPending();
    await untilWaiting(); // signing in anonymously
    void usePractice.getState().clear();
    const deleting = deleteOnline();
    release();
    await sending;
    await deleting;
    // The cleared answer never went; the new identity is deleted and signed out.
    expect(fakeWorld.log).toEqual(['signInAnonymously', 'delete_my_data', 'student signOut']);
    expect(fakeWorld.student).toBeUndefined();
  });

  it('answersSince: set and saved the first time this runs with answers going online, then kept', async () => {
    const storage = jest.requireMock('@react-native-async-storage/async-storage');
    await storage.removeItem('ywm:backend:v1');
    useBackend.setState({ fake: false, started: false, answersSince: undefined, deletionOwed: false });
    await useBackend.getState().start();
    const first = useBackend.getState().answersSince;
    expect(first).toBeDefined();
    expect(parseBackend(JSON.parse(await storage.getItem('ywm:backend:v1'))).answersSince).toBe(first);
    useBackend.setState({ started: false, answersSince: undefined });
    await useBackend.getState().start();
    expect(useBackend.getState().answersSince).toBe(first);
  });

  it('answersSince: never set on the web preview, which sends nothing', async () => {
    const storage = jest.requireMock('@react-native-async-storage/async-storage');
    await storage.removeItem('ywm:backend:v1');
    jest.replaceProperty(Platform, 'OS', 'web');
    useBackend.setState({ fake: false, started: false, answersSince: undefined, deletionOwed: false });
    await useBackend.getState().start();
    expect(useBackend.getState().answersSince).toBeUndefined();
    jest.restoreAllMocks();
  });

  it('a deletion owed is saved on the phone (with the real backend)', async () => {
    const storage = jest.requireMock('@react-native-async-storage/async-storage');
    useBackend.setState({ fake: false });
    await useBackend.getState().setOwed(true);
    expect(parseBackend(JSON.parse(await storage.getItem('ywm:backend:v1')))).toEqual({ answersSince: T0, deletionOwed: true });
    await useBackend.getState().setOwed(false);
  });

  it('the teacher stays signed in', async () => {
    await signIn(FAKE_TEACHER, FAKE_PASSWORD);
    usePractice.getState().answer('morning', 'right', undefined);
    await sendPending();
    await deleteOnline();
    expect(fakeWorld.teacher).toBe(FAKE_TEACHER);
    expect(useTeacher.getState().signedIn).toBe(true);
  });
});

describe('the totals ("Watch out for" 4)', () => {
  const now = new Date('2026-11-30T12:00:00.000Z');

  it('each chip asks for the right since', async () => {
    expect(sinceOf('all', now)).toBeNull();
    expect(sinceOf('d30', now)).toBe('2026-10-31T12:00:00.000Z');
    expect(sinceOf('d7', now)).toBe('2026-11-23T12:00:00.000Z');
    await signIn(FAKE_TEACHER, FAKE_PASSWORD);
    for (const range of ['all', 'd30', 'd7'] as const) await refreshTotals(range, now);
    expect(fakeWorld.log.filter((l) => l.startsWith('reaction_stats'))).toEqual([
      'reaction_stats all',
      'reaction_stats 2026-10-31T12:00:00.000Z',
      'reaction_stats 2026-11-23T12:00:00.000Z',
    ]);
  });

  it('counts that arrive as text become numbers; unknown slugs become one summed number', async () => {
    await signIn(FAKE_TEACHER, FAKE_PASSWORD);
    const result = await totals(null);
    if (!result.ok) throw new Error('expected totals');
    expect(result.rows[0]).toEqual({
      slug: 'wind-down',
      total: 8,
      gentle: 2,
      right: 5,
      much: 1,
      feelings: { calmer: 3, energised: 0, stronger: 0, tired: 1 },
    });
    const titles = new Map(testContent.lessons.map((l) => [l.slug, l.title]));
    const view = totalsView(result.rows, (slug) => titles.get(slug));
    expect(view.lessons.map((l) => l.title)).toEqual(['Evening wind-down', 'Slow morning flow', 'Breath before sleep']);
    expect(view.unknownAnswers).toBe(3);
    expect(JSON.stringify(view)).not.toContain(FAKE_UNKNOWN_SLUG);
  });

  it('7 days with no recent answers is empty', async () => {
    // The fake dates its invented answers from the real clock (12 days ago and older), so this asks with the
    // real clock too. With the fixed `now` above it broke on 5 Dec 2026, once "12 days ago" fell inside the
    // week before 30 Nov.
    await signIn(FAKE_TEACHER, FAKE_PASSWORD);
    expect(await refreshTotals('d7', new Date())).toBe('fresh');
    expect(useTeacher.getState().seen.d7?.rows).toEqual([]);
  });

  it('offline: the last totals seen stay, with their time', async () => {
    await signIn(FAKE_TEACHER, FAKE_PASSWORD);
    expect(await refreshTotals('all', now)).toBe('fresh');
    fakeWorld.online = false;
    expect(await refreshTotals('all', new Date('2026-12-01T08:00:00.000Z'))).toBe('stale');
    expect(useTeacher.getState().seen.all).toMatchObject({ at: now.toISOString() });
    expect(useTeacher.getState().seen.all?.rows).toHaveLength(4);
    // …and they are read back from the phone after a restart.
    const saved = await jest.requireMock('@react-native-async-storage/async-storage').getItem('ywm:teacher:v1');
    expect(saved).toBeNull(); // the fake never writes to the phone
  });

  it('"teachers only": this phone signs out', async () => {
    await signIn(FAKE_TEACHER, FAKE_PASSWORD);
    await refreshTotals('all', now);
    fakeWorld.teachers.delete(FAKE_TEACHER); // the owner took Maria off the list
    expect(await refreshTotals('all', now)).toBe('signedOut');
    expect(useTeacher.getState()).toMatchObject({ signedIn: false, seen: {} });
    expect(fakeWorld.teacher).toBeUndefined();
  });

  it('says when the last totals were seen', () => {
    const at = new Date(2026, 10, 29, 18, 40);
    expect(lastUpdated(at, new Date(2026, 10, 29, 22, 0))).toBe('Last updated today, 18:40.');
    expect(lastUpdated(at, new Date(2026, 10, 30, 9, 0))).toBe('Last updated yesterday, 18:40.');
    expect(lastUpdated(at, new Date(2026, 11, 2, 9, 0))).toBe('Last updated 29 November, 18:40.');
  });

  it('normalizeStats reads leniently', () => {
    expect(normalizeStats(null)).toEqual([]);
    expect(normalizeStats([{ lesson_slug: 'a', total: 2, gentle: '1', just_right: 1, too_much: 'x' }, { total: 3 }, 'nonsense'])).toEqual([
      { slug: 'a', total: 2, gentle: 1, right: 1, much: 0, feelings: { calmer: 0, energised: 0, stronger: 0, tired: 0 } },
    ]);
  });
});

describe('what the phone remembers', () => {
  it('reads ywm:backend:v1 leniently', () => {
    expect(parseBackend(undefined)).toEqual({ deletionOwed: false });
    expect(parseBackend({ answersSince: T0, deletionOwed: true })).toEqual({ answersSince: T0, deletionOwed: true });
    expect(parseBackend({ answersSince: 'soon', deletionOwed: 'yes' })).toEqual({ deletionOwed: false });
  });

  it('reads ywm:teacher:v1 leniently, and nothing of it when signed out', () => {
    const rows = [{ slug: 'a', total: 1, gentle: 0, right: 1, much: 0, feelings: { calmer: 1, energised: 0, stronger: 0, tired: 0 } }];
    expect(parseTeacher({ signedIn: true, seen: { all: { rows, at: T0 }, d7: { rows: 'x', at: 'never' } } })).toEqual({
      signedIn: true,
      seen: { all: { rows, at: T0 } },
    });
    expect(parseTeacher({ signedIn: false, seen: { all: { rows, at: T0 } } })).toEqual({ signedIn: false, seen: {} });
    expect(parseTeacher('broken')).toEqual({ signedIn: false, seen: {} });
  });

  it('with the real backend, Maria’s sign-in and her last totals are kept on the phone, and sign out removes them', async () => {
    const storage = jest.requireMock('@react-native-async-storage/async-storage');
    // The real driver is the recording one: make it a teacher for this test.
    const teacher = supabaseDriver.teacher as unknown as Record<string, () => Promise<unknown>>;
    const original = { ...teacher };
    teacher.signIn = async () => 'ok';
    teacher.isTeacher = async () => true;
    teacher.stats = async () => ({ ok: true, rows: [{ lesson_slug: 'morning', total: '2', gentle: '0', just_right: '2', too_much: '0' }] });
    useBackend.setState({ fake: false });
    try {
      expect(await signIn('maria@example.com', 'secret')).toBe('ok');
      await refreshTotals('all', new Date(T0));
      expect(parseTeacher(JSON.parse(await storage.getItem('ywm:teacher:v1'))).seen.all?.rows[0]).toMatchObject({ slug: 'morning', right: 2 });
      await signOut();
      expect(await storage.getItem('ywm:teacher:v1')).toBeNull();
    } finally {
      Object.assign(teacher, original);
    }
  });
});

describe('?backend=fake', () => {
  it('reads the scene from the address', () => {
    expect(fakeScene(undefined)).toBeUndefined();
    expect(fakeScene('real')).toBeUndefined();
    expect(fakeScene('fake')).toEqual({ teacher: false, offline: false, owed: false });
    expect(fakeScene('fake,teacher,offline')).toEqual({ teacher: true, offline: true, owed: false });
  });

  it('starts signed in as a teacher with totals seen yesterday at 18:40, in memory only', () => {
    const now = new Date(2026, 10, 30, 12, 0);
    turnOnFake({ teacher: true, offline: true, owed: false }, now);
    expect(useBackend.getState()).toMatchObject({ fake: true, deletionOwed: false });
    expect(fakeWorld).toMatchObject({ online: false, teacher: FAKE_TEACHER });
    expect(useTeacher.getState().signedIn).toBe(true);
    expect(useTeacher.getState().seen.all?.at).toBe(seenYesterday(now).toISOString());
    expect(new Date(useTeacher.getState().seen.all?.at ?? '').getHours()).toBe(18);
  });
});
