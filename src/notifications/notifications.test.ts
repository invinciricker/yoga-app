/**
 * The notifications' rules, on the fake phone and the fake backend ("Watch out for" 2 to 5,
 * docs/phases/phase-10.md; 1 is tools/notify/, 6 is docs/TECH.md). The real driver (device.ts) and
 * the real database are replaced by ones that record every call, so a test fails if anything would
 * reach the phone's notifications or Supabase.
 */
import { Platform } from 'react-native';

import { deleteOnline } from '@/backend/deletion';
import { fakeWorld, holdRequests, resetFake } from '@/backend/fake';
import { useBackend } from '@/backend/state';
import { useContent } from '@/content/store';
import { testContent } from '@/content/testContent';
import type { DayEntry } from '@/day/record';
import { useDays } from '@/day/store';
import { usePrefs } from '@/lib/prefs';
import { usePractice } from '@/practice/store';

import { fakeDriver, fakeNotify, fakeToken, resetFakeNotify } from './fake';
import { owedAfterDeletion, syncNews } from './news';
import { replanNudges, TRY_AFTER_MS, TRY_NUDGE_ID, tryNudge } from './nudges';
import { notifyScene, turnOnFakeNotify } from './scene';
import { available, blocked, newsOffered, parseNotify, useNotify } from './store';
import { answerCard, setNews, setNudge, setNudgeTime } from './switches';
import { openAtToday, targetOf } from './open';
import { tapTarget } from './taps';
import { wakeNotifications } from './wake';

// The phone's storage, in memory.
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// The phone's real notifications are never reached from a test: every call is recorded.
jest.mock('./device', () => {
  const calls: string[] = [];
  const record = (name: string, answer: unknown) => () => {
    calls.push(name);
    return answer;
  };
  return {
    calls,
    isNoFirebase: () => false,
    deviceDriver: {
      permission: record('permission', Promise.resolve({ status: 'undetermined', canAskAgain: true })),
      ask: record('ask', Promise.resolve({ status: 'denied', canAskAgain: false })),
      setChannel: record('setChannel', Promise.resolve()),
      deleteChannel: record('deleteChannel', Promise.resolve()),
      scheduled: record('scheduled', Promise.resolve([])),
      schedule: record('schedule', Promise.resolve()),
      cancel: record('cancel', Promise.resolve()),
      pushToken: record('pushToken', Promise.resolve({ ok: false, why: 'offline' })),
      forget: record('forget', Promise.resolve(true)),
      listen: record('listen', () => {}),
      launchTap: record('launchTap', undefined),
      openSettings: record('openSettings', Promise.resolve()),
    },
  };
});
const deviceCalls = (jest.requireMock('./device') as { calls: string[] }).calls;

// …and neither is the real database.
jest.mock('@/backend/supabase', () => {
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
const databaseCalls = (jest.requireMock('@/backend/supabase') as { calls: string[] }).calls;

const T0 = '2026-11-30T09:00:00.000Z';
/** Tuesday 1 December 2026, 09:30 on the phone's clock. */
const MORNING = new Date(2026, 11, 1, 9, 30);
const today = '2026-12-01';
const candle = (day: string): DayEntry => ({ day, kind: 'move', ref: 'wind-down', minutes: 12, at: T0 });
const planned = () => [...fakeNotify.planned.keys()].filter((id) => id.startsWith('nudge-')).sort();
const registrations = () => fakeWorld.log.filter((l) => l.startsWith('register_push_token'));
/** The addresses the fake database holds, as [token, user, enabled]. */
const tokensHeld = () => [...fakeWorld.tokens.entries()].map(([token, row]) => [token, row.user, row.enabled]);

function freshNotify(): void {
  resetFakeNotify();
  useNotify.setState({
    started: true,
    fake: true,
    answered: false,
    nudge: false,
    time: { hour: 19, minute: 0 },
    news: false,
    token: undefined,
    owed: false,
    forget: false,
    permission: undefined,
    noFirebase: false,
    toToday: 0,
    owedCount: 0,
  });
}

beforeEach(() => {
  jest.useFakeTimers({ now: MORNING, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  freshNotify();
  resetFake();
  deviceCalls.length = 0;
  databaseCalls.length = 0;
  useContent.setState({ content: testContent, status: 'ready', started: true, refreshing: false });
  useBackend.setState({ fake: true, started: true, answersSince: T0, deletionOwed: false, deleting: false });
  useDays.setState({ started: true, entries: [], sample: false });
  usePractice.setState({ started: true, sample: false, saved: [], reactions: {} });
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('asking ("Watch out for" 3)', () => {
  it('nothing is asked at launch: the nudge channel is made, nothing else', async () => {
    await wakeNotifications();
    expect(fakeNotify.asked).toBe(0);
    expect([...fakeNotify.channels.keys()]).toEqual(['nudge']);
    expect(fakeNotify.channels.get('nudge')).toBe('Daily nudge');
    expect(fakeNotify.log).not.toContain('token');
    expect(useNotify.getState().permission).toEqual({ status: 'undetermined', canAskAgain: true });
  });

  it('refused: the switch stays off, and the phone counts as blocking (You shows the settings line)', async () => {
    fakeNotify.answer = 'denied';
    expect(await setNudge(true)).toBe('blocked');
    expect(fakeNotify.asked).toBe(1);
    expect(useNotify.getState().nudge).toBe(false);
    expect(blocked(useNotify.getState().permission)).toBe(true);
    expect(planned()).toEqual([]);
  });

  it('the system will no longer ask: no question at all, the switch stays off', async () => {
    fakeNotify.permission = { status: 'denied', canAskAgain: false };
    expect(await setNews(true)).toBe('blocked');
    expect(fakeNotify.asked).toBe(0);
    expect(useNotify.getState().news).toBe(false);
    expect(registrations()).toEqual([]);
  });

  it('Android 12 and earlier: already allowed, no question, it just works', async () => {
    fakeNotify.permission = { status: 'granted', canAskAgain: true };
    expect(await setNudge(true)).toBe('on');
    expect(fakeNotify.asked).toBe(0);
    expect(planned()).toHaveLength(7);
  });

  it('the card: "Not now" is remembered, and asks nothing', async () => {
    expect(await answerCard(false)).toBe('later');
    expect(useNotify.getState()).toMatchObject({ answered: true, nudge: false, news: false });
    expect(fakeNotify.asked).toBe(0);
  });

  it('the card: "Yes, please" asks, then turns on the nudge at 19:00 and news', async () => {
    expect(await answerCard(true)).toBe('done');
    await syncNews(); // the card does not wait for the network
    await replanNudges();
    expect(useNotify.getState()).toMatchObject({ answered: true, nudge: true, news: true });
    expect(planned()[0]).toBe(`nudge-${today}`);
    expect(fakeNotify.planned.get(`nudge-${today}`)?.nudge.at.getHours()).toBe(19);
    expect(tokensHeld()).toEqual([[fakeToken(1), 'anonymous-1', true]]);
  });

  it('the card: "Yes, please" refused by the phone is answered for good, and turns nothing on', async () => {
    fakeNotify.answer = 'denied';
    expect(await answerCard(true)).toBe('blocked');
    expect(useNotify.getState()).toMatchObject({ answered: true, nudge: false, news: false });
  });

  it('either answer is saved on the phone (with the real phone, not the fake)', async () => {
    const storage = jest.requireMock('@react-native-async-storage/async-storage');
    useNotify.setState({ fake: false });
    useNotify.getState().change({ answered: true });
    expect(parseNotify(JSON.parse(await storage.getItem('ywm:notify:v1')))).toMatchObject({ answered: true, nudge: false });
  });
});

describe('the daily nudge ("Watch out for" 2)', () => {
  beforeEach(() => {
    fakeNotify.permission = { status: 'granted', canAskAgain: true };
  });

  it('switched on: seven, one a day at 19:00, on the nudge channel, with the weekday’s words', async () => {
    await setNudge(true);
    expect(planned()).toEqual([
      'nudge-2026-12-01',
      'nudge-2026-12-02',
      'nudge-2026-12-03',
      'nudge-2026-12-04',
      'nudge-2026-12-05',
      'nudge-2026-12-06',
      'nudge-2026-12-07',
    ]);
    const first = fakeNotify.planned.get('nudge-2026-12-01');
    expect(first?.channel).toBe('nudge');
    expect(first?.nudge.title).toBe('Three minutes is enough');
  });

  it('a candle lit before the time cancels today’s', async () => {
    await setNudge(true);
    useDays.setState({ entries: [candle(today)] });
    await replanNudges();
    expect(planned()[0]).toBe('nudge-2026-12-02');
    expect(planned()).toHaveLength(7);
  });

  it('a candle from yesterday leaves today’s in place', async () => {
    useDays.setState({ entries: [candle('2026-11-30')] });
    await setNudge(true);
    expect(planned()[0]).toBe(`nudge-${today}`);
  });

  it('a time already past today starts tomorrow', async () => {
    await setNudge(true);
    await setNudgeTime({ hour: 8, minute: 0 });
    expect(planned()[0]).toBe('nudge-2026-12-02');
    expect(planned()).toHaveLength(7);
  });

  it('changing the time moves all seven', async () => {
    await setNudge(true);
    await setNudgeTime({ hour: 21, minute: 30 });
    const times = [...fakeNotify.planned.values()].map(({ nudge }) => `${nudge.at.getHours()}:${nudge.at.getMinutes()}`);
    expect(times).toEqual(Array(7).fill('21:30'));
  });

  it('Delete my data plans them again: the candle is gone, today’s nudge comes back', async () => {
    useDays.setState({ entries: [candle(today)] });
    await setNudge(true);
    expect(planned()[0]).toBe('nudge-2026-12-02');
    await useDays.getState().clear();
    await replanNudges();
    expect(planned()[0]).toBe(`nudge-${today}`);
    expect(useNotify.getState().nudge).toBe(true); // the settings stay
  });

  it('the switch off cancels them all, and leaves the gallery’s test nudge alone', async () => {
    await setNudge(true);
    expect(await tryNudge(MORNING)).toEqual(new Date(MORNING.getTime() + TRY_AFTER_MS));
    await setNudge(false);
    expect(planned()).toEqual([]);
    expect([...fakeNotify.planned.keys()]).toEqual([TRY_NUDGE_ID]);
  });

  it('nothing is planned while sample progress shows (its candles are not the person’s)', async () => {
    useDays.setState({ sample: true, entries: [candle(today)] });
    await setNudge(true);
    expect(planned()).toEqual([]);
    useDays.setState({ sample: false, entries: [] });
    await replanNudges();
    expect(planned()).toHaveLength(7);
  });

  it('the gallery’s test nudge comes in a minute with today’s words, whatever the candles', async () => {
    useDays.setState({ entries: [candle(today)] });
    const at = await tryNudge(MORNING);
    expect(at).toEqual(new Date(MORNING.getTime() + 60_000));
    expect(fakeNotify.planned.get(TRY_NUDGE_ID)?.nudge.title).toBe('Three minutes is enough');
  });

  it('the gallery’s test nudge asks first, and says so when the phone blocks it', async () => {
    fakeNotify.permission = { status: 'denied', canAskAgain: false };
    expect(await tryNudge(MORNING)).toBe('blocked');
    expect(fakeNotify.planned.size).toBe(0);
  });
});

describe('registering ("Watch out for" 4)', () => {
  beforeEach(() => {
    fakeNotify.permission = { status: 'granted', canAskAgain: true };
  });

  it('switched on: the maria channel, the token, then the address under a new anonymous identity', async () => {
    expect(await setNews(true)).toBe('on');
    expect(fakeNotify.channels.get('maria')).toBe('New from Maria');
    expect(fakeWorld.log).toEqual(['signInAnonymously', 'register_push_token on']);
    expect(tokensHeld()).toEqual([[fakeToken(1), 'anonymous-1', true]]);
    expect(useNotify.getState()).toMatchObject({ news: true, token: fakeToken(1), owed: false });
  });

  it('owed when offline, and sent at the next return to the foreground', async () => {
    fakeWorld.online = false;
    expect(await setNews(true)).toBe('on');
    expect(useNotify.getState()).toMatchObject({ news: true, owed: true });
    expect(tokensHeld()).toEqual([]);
    fakeWorld.online = true;
    await wakeNotifications();
    expect(tokensHeld()).toEqual([[fakeToken(1), 'anonymous-1', true]]);
    expect(useNotify.getState().owed).toBe(false);
  });

  it('a token that cannot be had for want of a connection is owed, never "not in this build"', async () => {
    fakeNotify.online = false;
    expect(await setNews(true)).toBe('on');
    expect(useNotify.getState()).toMatchObject({ news: true, owed: true, noFirebase: false });
    expect(useNotify.getState().token).toBeUndefined();
    fakeNotify.online = true;
    await wakeNotifications();
    expect(tokensHeld()).toEqual([[fakeToken(1), 'anonymous-1', true]]);
  });

  it('never while a deletion is owed; sent once the deletion is done', async () => {
    useBackend.setState({ deletionOwed: true });
    await setNews(true);
    expect(registrations()).toEqual([]);
    expect(useNotify.getState().owed).toBe(true);
    useBackend.setState({ deletionOwed: false });
    await syncNews();
    expect(registrations()).toEqual(['register_push_token on']);
  });

  it('a new token is registered again', async () => {
    await setNews(true);
    fakeNotify.token = fakeToken(42); // Firebase made a new one
    await wakeNotifications();
    expect(registrations()).toEqual(['register_push_token on', 'register_push_token on']);
    expect(fakeWorld.tokens.get(fakeToken(42))).toEqual({ user: 'anonymous-1', enabled: true });
    expect(useNotify.getState().token).toBe(fakeToken(42));
  });

  it('an unchanged token is not sent again at each return', async () => {
    await setNews(true);
    await wakeNotifications();
    await wakeNotifications();
    expect(registrations()).toEqual(['register_push_token on']);
  });

  it('switched off: p_enabled false, the maria channel removed, and Firebase forgets this phone', async () => {
    await setNews(true);
    await setNews(false);
    expect(fakeWorld.log.slice(-1)).toEqual(['register_push_token off']);
    expect(fakeWorld.tokens.get(fakeToken(1))).toEqual({ user: 'anonymous-1', enabled: false });
    expect(fakeNotify.channels.has('maria')).toBe(false);
    expect(fakeNotify.log.slice(-2)).toEqual(['delete channel maria', 'forget']);
    expect(fakeNotify.token).toBeUndefined();
    expect(useNotify.getState()).toMatchObject({ news: false, owed: false, forget: false });
    // Nothing is sent again at the next return.
    await wakeNotifications();
    expect(registrations()).toEqual(['register_push_token on', 'register_push_token off']);
  });

  it('switched off while offline: the channel goes at once; the database and Firebase are told later', async () => {
    await setNews(true);
    fakeWorld.online = false;
    fakeNotify.online = false;
    await setNews(false);
    expect(fakeNotify.channels.has('maria')).toBe(false);
    expect(useNotify.getState()).toMatchObject({ news: false, owed: true, forget: true });
    fakeWorld.online = true;
    fakeNotify.online = true;
    await wakeNotifications();
    expect(fakeWorld.tokens.get(fakeToken(1))?.enabled).toBe(false);
    expect(useNotify.getState()).toMatchObject({ owed: false, forget: false });
  });

  it('switched on again after off: a new address, registered', async () => {
    await setNews(true);
    await setNews(false);
    await setNews(true);
    expect(useNotify.getState().token).toBe(fakeToken(2));
    expect(fakeWorld.tokens.get(fakeToken(2))).toEqual({ user: 'anonymous-1', enabled: true });
  });

  it('switched off with no identity on the phone: nothing online to switch off, none made', async () => {
    useNotify.setState({ news: true, token: fakeToken(7) });
    await setNews(false);
    expect(fakeWorld.anonymousSignIns).toBe(0);
    expect(registrations()).toEqual([]);
    expect(useNotify.getState().owed).toBe(false);
  });

  it('after Delete my data: registered again under a new identity, the switch still on', async () => {
    await setNews(true);
    expect(tokensHeld()).toEqual([[fakeToken(1), 'anonymous-1', true]]);
    // The Delete page: the phone first, then online, then news again.
    await usePractice.getState().clear();
    owedAfterDeletion();
    await deleteOnline();
    await syncNews();
    expect(fakeWorld.log.slice(-4)).toEqual(['delete_my_data', 'student signOut', 'signInAnonymously', 'register_push_token on']);
    expect(tokensHeld()).toEqual([[fakeToken(1), 'anonymous-2', true]]);
    expect(useNotify.getState()).toMatchObject({ news: true, owed: false });
  });

  it('Delete my data with news off owes nothing', async () => {
    owedAfterDeletion();
    expect(useNotify.getState().owed).toBe(false);
  });

  it('a registration that becomes owed while one is on its way is not lost', async () => {
    await setNews(true);
    fakeNotify.token = fakeToken(9); // a new token: one registration to send
    const release = holdRequests();
    const first = syncNews();
    for (let i = 0; i < 100 && fakeWorld.waiting === 0; i += 1) await Promise.resolve();
    expect(fakeWorld.waiting).toBe(1); // the registration is on its way
    owedAfterDeletion(); // Delete my data meanwhile: owed again
    release();
    await first;
    expect(useNotify.getState().owed).toBe(true);
    await syncNews();
    expect(useNotify.getState().owed).toBe(false);
    expect(registrations()).toEqual(['register_push_token on', 'register_push_token on', 'register_push_token on']);
  });

  it('refused by the database: let go (never retried)', async () => {
    fakeNotify.token = 'too-short'; // the database refuses addresses under 20 characters
    await setNews(true);
    expect(fakeWorld.log.slice(-1)).toEqual(['register_push_token on']);
    expect(useNotify.getState().owed).toBe(false);
    await wakeNotifications();
    expect(registrations()).toEqual(['register_push_token on']);
  });

  it('a build without Firebase: the switch stays off, "Not in this build yet."; the nudge still works', async () => {
    fakeNotify.firebase = false;
    expect(await setNews(true)).toBe('noFirebase');
    expect(useNotify.getState()).toMatchObject({ news: false, noFirebase: true });
    expect(fakeNotify.channels.has('maria')).toBe(false);
    expect(registrations()).toEqual([]);
    expect(await setNudge(true)).toBe('on');
    expect(planned()).toHaveLength(7);
  });

  it('news is offered only with the backend set up, and never on the web', () => {
    expect(newsOffered()).toBe(true);
    jest.replaceProperty(Platform, 'OS', 'web');
    expect(available(false)).toBe(false);
    expect(newsOffered(false)).toBe(false);
    expect(available(true)).toBe(true); // the fake, for the pictures
  });

  it('the web never asks for a token, nor the real phone, nor the real database', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    useNotify.setState({ fake: false, news: true, nudge: true, owed: true });
    useBackend.setState({ fake: false });
    await wakeNotifications();
    await syncNews();
    await replanNudges();
    expect(deviceCalls.filter((c) => c === 'pushToken' || c === 'ask')).toEqual([]);
    expect(databaseCalls).toEqual([]);
  });
});

describe('tapping ("Watch out for" 5)', () => {
  it('where each address leads', () => {
    const c = testContent;
    expect(tapTarget({ kind: 'nudge' }, c)).toEqual({ to: 'today' });
    expect(tapTarget({ url: '/' }, c)).toEqual({ to: 'home' });
    expect(tapTarget({ url: '/lesson/morning' }, c)).toEqual({ to: 'lesson', slug: 'morning' });
    expect(tapTarget({ url: '/notes/slow' }, c)).toEqual({ to: 'note', slug: 'slow' });
    expect(tapTarget({ url: '/lesson/not-there' }, c)).toEqual({ to: 'unknown', kind: 'lesson', slug: 'not-there' });
    expect(tapTarget({ url: '/notes/not-there' }, c)).toEqual({ to: 'unknown', kind: 'note', slug: 'not-there' });
  });

  it('a web address, another app’s address, or anything odd opens Home', () => {
    const c = testContent;
    for (const url of [
      'https://example.com/lesson/morning',
      'otherapp://lesson/morning',
      'yogawithmaria://lesson/morning',
      '/lesson/morning/../../me/delete',
      '/lesson/Morning',
      '/lesson/morning?x=1',
      '/me/delete',
      '/journal/slow',
      '',
      42,
      undefined,
    ]) {
      expect(tapTarget({ url }, c)).toEqual({ to: 'home' });
    }
    expect(tapTarget(undefined, c)).toEqual({ to: 'home' });
  });

  it('an unknown slug opens Home, after one look for newer content', async () => {
    const refresh = jest.fn(async () => {});
    useContent.setState({ refresh });
    expect(await targetOf({ url: '/lesson/not-there' })).toEqual({ to: 'home' });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('a tap that launched the app still arrives at the lesson, once the new content has come', async () => {
    fakeNotify.launch = { id: 'news', data: { url: '/lesson/brand-new' }, remote: true };
    const tap = fakeDriver.launchTap();
    expect(fakeDriver.launchTap()).toBeUndefined(); // once
    const newer = { ...testContent, lessons: [...testContent.lessons, { ...testContent.lessons[0], slug: 'brand-new' }] };
    useContent.setState({
      refresh: async () => {
        useContent.setState({ content: newer });
      },
    });
    expect(await targetOf(tap?.data)).toEqual({ to: 'lesson', slug: 'brand-new' });
  });

  it('a download already on its way is waited for, not started twice', async () => {
    const refresh = jest.fn(async () => {});
    useContent.setState({ refreshing: true, refresh });
    const answer = targetOf({ url: '/notes/fresh' });
    const newer = { ...testContent, journal: [...testContent.journal, { ...testContent.journal[0], slug: 'fresh' }] };
    useContent.setState({ content: newer, refreshing: false });
    expect(await answer).toEqual({ to: 'note', slug: 'fresh' });
    expect(refresh).not.toHaveBeenCalled();
  });

  it('a nudge opens Home at Today, without the billboard first', () => {
    usePrefs.setState({ billboardDay: '2026-11-30' });
    openAtToday(MORNING);
    expect(usePrefs.getState().billboardDay).toBe(today);
    expect(useNotify.getState().toToday).toBe(1);
  });
});

describe('what the phone remembers, and ?notify=…', () => {
  it('reads ywm:notify:v1 leniently', () => {
    expect(parseNotify(undefined)).toEqual({ answered: false, nudge: false, time: { hour: 19, minute: 0 }, news: false, owed: false, forget: false });
    expect(parseNotify({ answered: true, nudge: true, time: { hour: 7, minute: 30 }, news: true, token: fakeToken(1), owed: true, forget: false })).toEqual({
      answered: true,
      nudge: true,
      time: { hour: 7, minute: 30 },
      news: true,
      token: fakeToken(1),
      owed: true,
      forget: false,
    });
    expect(parseNotify({ nudge: 'yes', time: { hour: 25, minute: 0 }, token: 'short' })).toEqual({
      answered: false,
      nudge: false,
      time: { hour: 19, minute: 0 },
      news: false,
      owed: false,
      forget: false,
    });
  });

  it('reads the scene from the address', () => {
    expect(notifyScene(undefined)).toBeUndefined();
    expect(notifyScene('nonsense')).toBeUndefined();
    expect(notifyScene('granted')).toEqual({ answer: 'granted', blocked: false, firebase: true, online: true, on: false });
    expect(notifyScene('refused')).toMatchObject({ answer: 'denied' });
    expect(notifyScene('blocked,on')).toMatchObject({ blocked: true, on: true });
    expect(notifyScene('nofirebase')).toMatchObject({ firebase: false });
  });

  it('"on" draws both switches on and allowed; "blocked" the settings line', () => {
    turnOnFakeNotify({ answer: 'granted', blocked: false, firebase: true, online: true, on: true });
    expect(useNotify.getState()).toMatchObject({ fake: true, answered: true, nudge: true, news: true });
    expect(blocked(useNotify.getState().permission)).toBe(false);
    turnOnFakeNotify({ answer: 'granted', blocked: true, firebase: true, online: true, on: false });
    expect(blocked(useNotify.getState().permission)).toBe(true);
  });
});
