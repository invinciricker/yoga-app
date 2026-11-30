/**
 * The "Notify" Action's decisions, without a network ("Watch out for" 1, docs/phases/phase-10.md):
 * never the same item twice, never at night in the time zone, never two in one day, never a draft,
 * a sample, an item without notify: true or one published more than two days ago; several items make
 * one message; a failed send records nothing; dry-run and test record nothing; the tidy deletes only
 * switched-off addresses, and runs even when there is nothing to announce.
 * The database and Expo's push service are fakes in memory; Expo's real answers are parsed by the
 * expoPush tests with a fake fetch.
 */
import type { Loaded } from '../content/read';
import type { NotifyDb } from './db';
import { supabaseUrlIn } from './db';
import {
  addDays,
  ASLEEP_SENTENCE,
  candidatesOf,
  CREDENTIALS_SENTENCE,
  dayCheck,
  DEFAULT_TIMEZONE,
  messageFor,
  RECEIPT_WAIT_MS,
  TEST_RECEIPT_WAIT_MS,
  zoned,
  zoneOf,
} from './decide';
import { expoPush, type Addressed, type PushApi, type Receipt, type Ticket } from './expo';
import { modeOf, runNotify, type Mode, type RunDeps } from './run';

// ---------------------------------------------------------------- the content
type ItemData = { title: string; published: string; notify?: boolean; draft?: boolean; sample?: boolean };
const item = (slug: string, d: ItemData) => ({
  slug,
  data: { notify: false, draft: false, sample: false, ...d },
});
type Content = Pick<Loaded, 'lessons' | 'journal' | 'site'>;
function contentOf(lessons: ReturnType<typeof item>[], journal: ReturnType<typeof item>[] = []): Content {
  return { lessons, journal, site: { teacherFirstName: 'Maria' } } as unknown as Content;
}

// ---------------------------------------------------------------- a database in memory
type FakeDb = NotifyDb & {
  tokens: Map<string, { enabled: boolean; updated_at: string }>;
  sent: { item_key: string; sent_at: string; recipients: number }[];
  asleep: boolean;
  calls: string[];
};
function fakeDb(now: () => Date): FakeDb {
  const db: FakeDb = {
    tokens: new Map(),
    sent: [],
    asleep: false,
    calls: [],
    deleteSwitchedOff: async () => {
      db.calls.push('deleteSwitchedOff');
      if (db.asleep) throw new Error('no answer');
      let n = 0;
      for (const [t, row] of db.tokens) if (!row.enabled) (db.tokens.delete(t), (n += 1));
      return n;
    },
    countSwitchedOff: async () => {
      if (db.asleep) throw new Error('no answer');
      return [...db.tokens.values()].filter((r) => !r.enabled).length;
    },
    sentKeys: async (keys) => {
      if (db.asleep) throw new Error('no answer');
      return new Set(db.sent.map((r) => r.item_key).filter((k) => keys.includes(k)));
    },
    sentSince: async (since) => {
      if (db.asleep) throw new Error('no answer');
      return db.sent.filter((r) => Date.parse(r.sent_at) >= since.getTime()).map((r) => r.sent_at);
    },
    enabledTokens: async () => {
      if (db.asleep) throw new Error('no answer');
      return [...db.tokens.entries()].filter(([, r]) => r.enabled).map(([t]) => t);
    },
    tokensSince: async (since) => {
      if (db.asleep) throw new Error('no answer');
      return [...db.tokens.entries()].filter(([, r]) => r.enabled && Date.parse(r.updated_at) >= since.getTime()).map(([t]) => t);
    },
    deleteTokens: async (tokens) => {
      db.calls.push(`deleteTokens ${tokens.length}`);
      for (const t of tokens) db.tokens.delete(t);
    },
    record: async (rows) => {
      db.calls.push('record');
      if (db.asleep) throw new Error('no answer');
      for (const r of rows) {
        if (db.sent.some((s) => s.item_key === r.item_key)) throw new Error('duplicate key');
        db.sent.push({ ...r, sent_at: now().toISOString() });
      }
    },
  };
  return db;
}

// ---------------------------------------------------------------- Expo in memory
type FakePush = PushApi & {
  requests: Addressed[][];
  /** What Expo says of an address: ok, or an error kind in the ticket or in the receipt. */
  fate: Map<string, { ticket?: string; receipt?: string }>;
  down: boolean;
  receiptCalls: string[][];
};
function fakePush(): FakePush {
  const byTicket = new Map<string, string>();
  const push: FakePush = {
    requests: [],
    fate: new Map(),
    down: false,
    receiptCalls: [],
    send: async (messages) => {
      push.requests.push(messages);
      if (push.down) return undefined;
      return messages.map((m): Ticket => {
        const fate = push.fate.get(m.to);
        if (fate?.ticket) return { status: 'error', details: { error: fate.ticket } };
        const id = `ticket-${byTicket.size + 1}`;
        byTicket.set(id, m.to);
        return { status: 'ok', id };
      });
    },
    receipts: async (ids) => {
      push.receiptCalls.push(ids);
      if (push.down) return undefined;
      const out: Record<string, Receipt> = {};
      for (const id of ids) {
        const error = push.fate.get(byTicket.get(id) ?? '')?.receipt;
        out[id] = error ? { status: 'error', details: { error } } : { status: 'ok' };
      }
      return out;
    },
  };
  return push;
}

const token = (n: number) => `ExponentPushToken[phone-${String(n).padStart(4, '0')}]`;

/** Nairobi is UTC+3 all year: 10:00 in Nairobi is 07:00 UTC. */
const nairobi = (day: string, hour: number, minute = 0) => new Date(`${day}T${String(hour - 3).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00.000Z`);

type World = { db: FakeDb; push: FakePush; lines: string[]; slept: number[]; clock: { now: Date }; content: Content | undefined };

function world(now: Date, content: Content | undefined, tokens = 2): World {
  const clock = { now };
  const db = fakeDb(() => clock.now);
  for (let i = 1; i <= tokens; i += 1) db.tokens.set(token(i), { enabled: true, updated_at: '2026-11-01T00:00:00.000Z' });
  return { db, push: fakePush(), lines: [], slept: [], clock, content };
}

function run(w: World, mode: Mode = 'send') {
  const deps: RunDeps = {
    mode,
    zone: DEFAULT_TIMEZONE,
    now: () => w.clock.now,
    content: async () => w.content,
    db: w.db,
    push: w.push,
    sleep: async (ms) => {
      w.slept.push(ms);
    },
    log: (line) => w.lines.push(line),
  };
  return runNotify(deps);
}

const lesson = (slug: string, published: string, more: Partial<ItemData> = {}) => item(slug, { title: `Lesson ${slug}`, published, notify: true, ...more });
const note = (slug: string, published: string, more: Partial<ItemData> = {}) => item(slug, { title: `Note ${slug}`, published, notify: true, ...more });
const sentMessages = (w: World) => w.push.requests.flat();

describe('the decisions, pure', () => {
  it('candidates: notify, not a draft, not a sample, published today or the two days before; keys and addresses', () => {
    const today = '2026-12-03';
    const c = contentOf(
      [
        lesson('today', '2026-12-03'),
        lesson('two-days-ago', '2026-12-01'),
        lesson('three-days-ago', '2026-11-30'),
        lesson('tomorrow', '2026-12-04'),
        lesson('draft', '2026-12-03', { draft: true }),
        lesson('sample', '2026-12-03', { sample: true }),
        lesson('quiet', '2026-12-03', { notify: false }),
      ],
      [note('a-note', '2026-12-02'), note('quiet-note', '2026-12-02', { notify: false })],
    );
    expect(candidatesOf(c, today)).toEqual([
      { key: 'lesson/two-days-ago', url: '/lesson/two-days-ago', title: 'Lesson two-days-ago', published: '2026-12-01' },
      { key: 'journal/a-note', url: '/notes/a-note', title: 'Note a-note', published: '2026-12-02' },
      { key: 'lesson/today', url: '/lesson/today', title: 'Lesson today', published: '2026-12-03' },
    ]);
  });

  it('one item: its title and its address; several: one message, Home', () => {
    const one = messageFor([{ key: 'lesson/a', url: '/lesson/a', title: 'Hip openers', published: '2026-12-01' }], 'Maria');
    expect(one).toEqual({ title: 'New from Maria', body: 'Hip openers', data: { url: '/lesson/a' }, channelId: 'maria', ttl: 172800 });
    const several = messageFor(
      [
        { key: 'lesson/a', url: '/lesson/a', title: 'A', published: '2026-12-01' },
        { key: 'journal/b', url: '/notes/b', title: 'B', published: '2026-12-01' },
      ],
      'Maria',
    );
    expect(several).toMatchObject({ title: 'New from Maria', body: '2 new things to explore', data: { url: '/' }, channelId: 'maria' });
  });

  it('the day and the hour in the zone; between 08:00 and 21:00 only', () => {
    expect(zoned(new Date('2026-12-01T21:30:00Z'), 'Africa/Nairobi')).toEqual({ day: '2026-12-02', hour: 0 });
    expect(dayCheck(nairobi('2026-12-01', 7, 59), DEFAULT_TIMEZONE, [])).toEqual({ ok: false, why: 'night' });
    expect(dayCheck(nairobi('2026-12-01', 8), DEFAULT_TIMEZONE, [])).toEqual({ ok: true });
    expect(dayCheck(nairobi('2026-12-01', 20, 59), DEFAULT_TIMEZONE, [])).toEqual({ ok: true });
    expect(dayCheck(nairobi('2026-12-01', 21), DEFAULT_TIMEZONE, [])).toEqual({ ok: false, why: 'night' });
  });

  it('once a day, by the calendar of the zone (not of UTC)', () => {
    // 22:30 UTC on 30 November is 01:30 on 1 December in Nairobi: the same day as 10:00 on 1 December.
    expect(dayCheck(nairobi('2026-12-01', 10), DEFAULT_TIMEZONE, ['2026-11-30T22:30:00.000Z'])).toEqual({ ok: false, why: 'sentToday' });
    expect(dayCheck(nairobi('2026-12-01', 10), DEFAULT_TIMEZONE, ['2026-11-30T20:30:00.000Z'])).toEqual({ ok: true });
  });

  it('the zone: NOTIFY_TIMEZONE when it is a real one, else Nairobi; the mode: send unless asked', () => {
    expect(zoneOf(undefined)).toBe('Africa/Nairobi');
    expect(zoneOf('')).toBe('Africa/Nairobi');
    expect(zoneOf('Europe/Paris')).toBe('Europe/Paris');
    expect(zoneOf('Mars/Olympus')).toBe('Africa/Nairobi');
    expect(modeOf(undefined)).toBe('send');
    expect(modeOf('dry-run')).toBe('dry-run');
    expect(modeOf('test')).toBe('test');
    expect(modeOf('everything')).toBe('send');
    expect(addDays('2026-03-01', -2)).toBe('2026-02-27');
  });

  it('reads the Supabase address from src/config.ts as text', () => {
    expect(supabaseUrlIn("export const SUPABASE_URL: string = 'https://abc.supabase.co';\n")).toBe('https://abc.supabase.co');
    expect(supabaseUrlIn("export const SUPABASE_URL = '';")).toBe('');
    expect(supabaseUrlIn('nothing here')).toBe('');
  });
});

describe('a run ("Watch out for" 1)', () => {
  const TODAY = '2026-12-01';

  it('sends one message to every enabled address, records the item at once, then reads the receipts 15 minutes later', async () => {
    const w = world(nairobi(TODAY, 10), contentOf([lesson('hips', TODAY)]));
    w.db.tokens.set(token(9), { enabled: false, updated_at: '2026-11-30T00:00:00.000Z' });
    expect(await run(w)).toBe('green');
    expect(sentMessages(w).map((m) => m.to)).toEqual([token(1), token(2)]);
    expect(sentMessages(w)[0]).toMatchObject({ title: 'New from Maria', body: 'Lesson hips', data: { url: '/lesson/hips' }, channelId: 'maria', ttl: 172800 });
    expect(w.db.sent).toEqual([{ item_key: 'lesson/hips', recipients: 2, sent_at: nairobi(TODAY, 10).toISOString() }]);
    expect(w.slept).toEqual([RECEIPT_WAIT_MS]);
    expect(w.push.receiptCalls).toEqual([['ticket-1', 'ticket-2']]);
  });

  it('never the same item twice', async () => {
    const w = world(nairobi(TODAY, 10), contentOf([lesson('hips', TODAY)]));
    await run(w);
    w.clock.now = nairobi('2026-12-02', 10); // the next day: the item is still within its two days
    expect(await run(w)).toBe('green');
    expect(w.push.requests).toHaveLength(1);
    expect(w.lines).toContain('Every candidate was already announced.');
  });

  it('never at night in the time zone: nothing sent, nothing recorded; a later run sends', async () => {
    const w = world(nairobi(TODAY, 21, 30), contentOf([lesson('hips', TODAY)]));
    expect(await run(w)).toBe('green');
    expect(w.push.requests).toEqual([]);
    expect(w.db.sent).toEqual([]);
    w.clock.now = nairobi('2026-12-02', 8);
    await run(w);
    expect(w.db.sent.map((r) => r.item_key)).toEqual(['lesson/hips']);
  });

  it('never two in one day: a second item the same day waits for the next day', async () => {
    const w = world(nairobi(TODAY, 9), contentOf([lesson('hips', TODAY)]));
    await run(w);
    w.content = contentOf([lesson('hips', TODAY), lesson('legs', TODAY)]);
    w.clock.now = nairobi(TODAY, 15);
    expect(await run(w)).toBe('green');
    expect(w.push.requests).toHaveLength(1);
    w.clock.now = nairobi('2026-12-02', 8);
    await run(w);
    expect(w.push.requests).toHaveLength(2);
    expect(sentMessages(w).at(-1)).toMatchObject({ body: 'Lesson legs', data: { url: '/lesson/legs' } });
  });

  it('never a draft, a sample, an item without notify: true, or one published more than two days ago', async () => {
    const w = world(
      nairobi(TODAY, 10),
      contentOf([
        lesson('draft', TODAY, { draft: true }),
        lesson('sample', TODAY, { sample: true }),
        lesson('quiet', TODAY, { notify: false }),
        lesson('old', '2026-11-28'),
      ]),
    );
    expect(await run(w)).toBe('green');
    expect(w.push.requests).toEqual([]);
    expect(w.db.sent).toEqual([]);
  });

  it('several items make one message, to Home, and each is recorded', async () => {
    const w = world(nairobi(TODAY, 10), contentOf([lesson('hips', TODAY), lesson('legs', '2026-11-30')], [note('slow', TODAY)]));
    await run(w);
    expect(w.push.requests).toHaveLength(1);
    expect(sentMessages(w)[0]).toMatchObject({ body: '3 new things to explore', data: { url: '/' } });
    expect(w.db.sent.map((r) => r.item_key).sort()).toEqual(['journal/slow', 'lesson/hips', 'lesson/legs']);
  });

  it('a failed send records nothing and ends red, so the next run tries again', async () => {
    const w = world(nairobi(TODAY, 10), contentOf([lesson('hips', TODAY)]));
    w.push.down = true;
    expect(await run(w)).toBe('red');
    expect(w.db.sent).toEqual([]);
    w.push.down = false;
    w.clock.now = nairobi(TODAY, 11);
    expect(await run(w)).toBe('green');
    expect(w.db.sent.map((r) => r.item_key)).toEqual(['lesson/hips']);
  });

  it('dry-run records nothing, deletes nothing and sends nothing, and says to how many phones', async () => {
    const w = world(nairobi(TODAY, 10), contentOf([lesson('hips', TODAY)]), 3);
    w.db.tokens.set(token(9), { enabled: false, updated_at: '2026-11-30T00:00:00.000Z' });
    expect(await run(w, 'dry-run')).toBe('green');
    expect(w.push.requests).toEqual([]);
    expect(w.db.sent).toEqual([]);
    expect(w.db.calls).toEqual([]);
    expect(w.db.tokens.size).toBe(4);
    expect(w.lines.join('\n')).toContain('to 3 phones');
    expect(w.lines.join('\n')).toContain('the tidy would delete 1 switched-off address');
  });

  it('test: only the phones switched on in the last 30 minutes, the test words, nothing recorded, receipts after one minute', async () => {
    const w = world(nairobi(TODAY, 23), contentOf([lesson('hips', TODAY)]), 2); // even at night
    w.db.tokens.set(token(5), { enabled: true, updated_at: new Date(nairobi(TODAY, 23).getTime() - 10 * 60 * 1000).toISOString() });
    expect(await run(w, 'test')).toBe('green');
    expect(sentMessages(w)).toEqual([
      {
        to: token(5),
        title: 'New from Maria',
        body: 'This is a test. News from Maria will look like this.',
        data: { url: '/' },
        channelId: 'maria',
        ttl: 172800,
      },
    ]);
    expect(w.db.sent).toEqual([]);
    expect(w.slept).toEqual([TEST_RECEIPT_WAIT_MS]);
    expect(w.lines.join('\n')).toContain('Receipts: 1 handed to Google for delivery');
  });

  it('test with no phone switched on lately says what to do', async () => {
    const w = world(nairobi(TODAY, 10), contentOf([]));
    expect(await run(w, 'test')).toBe('green');
    expect(w.push.requests).toEqual([]);
    expect(w.lines).toContain(
      "::warning::No phone switched 'New from Maria' on in the last 30 minutes. Switch it off and on in You, then run this again.",
    );
  });

  it('the tidy deletes only switched-off addresses, and runs even when there is nothing to announce', async () => {
    const w = world(nairobi(TODAY, 10), contentOf([]), 2);
    w.db.tokens.set(token(8), { enabled: false, updated_at: '2026-11-30T00:00:00.000Z' });
    w.db.tokens.set(token(9), { enabled: false, updated_at: '2026-11-30T00:00:00.000Z' });
    expect(await run(w)).toBe('green');
    expect([...w.db.tokens.keys()]).toEqual([token(1), token(2)]);
    expect(w.lines[0]).toBe('Tidy: 2 switched-off addresses deleted.');
    // The test mode tidies too.
    w.db.tokens.set(token(7), { enabled: false, updated_at: '2026-11-30T00:00:00.000Z' });
    await run(w, 'test');
    expect(w.db.tokens.has(token(7))).toBe(false);
  });

  it('100 addresses per request', async () => {
    const w = world(nairobi(TODAY, 10), contentOf([lesson('hips', TODAY)]), 250);
    await run(w);
    expect(w.push.requests.map((r) => r.length)).toEqual([100, 100, 50]);
    expect(w.db.sent[0].recipients).toBe(250);
  });

  it('addresses Expo calls DeviceNotRegistered, in a ticket or a receipt, are deleted', async () => {
    const w = world(nairobi(TODAY, 10), contentOf([lesson('hips', TODAY)]), 3);
    w.push.fate.set(token(1), { ticket: 'DeviceNotRegistered' });
    w.push.fate.set(token(2), { receipt: 'DeviceNotRegistered' });
    expect(await run(w)).toBe('green');
    expect([...w.db.tokens.keys()]).toEqual([token(3)]);
    expect(w.db.sent[0].recipients).toBe(2);
  });

  it('a wrong FCM key on expo.dev ends red with its sentence', async () => {
    const w = world(nairobi(TODAY, 10), contentOf([lesson('hips', TODAY)]), 1);
    w.push.fate.set(token(1), { receipt: 'InvalidCredentials' });
    expect(await run(w)).toBe('red');
    expect(w.lines).toContain(`::error::${CREDENTIALS_SENTENCE}`);
    // In a ticket already: nothing recorded, so it goes again once the key is fixed.
    const v = world(nairobi(TODAY, 10), contentOf([lesson('hips', TODAY)]), 1);
    v.push.fate.set(token(1), { ticket: 'MismatchSenderId' });
    expect(await run(v)).toBe('red');
    expect(v.db.sent).toEqual([]);
  });

  it('no phone with news on: nothing sent, nothing recorded, green', async () => {
    const w = world(nairobi(TODAY, 10), contentOf([lesson('hips', TODAY)]), 0);
    expect(await run(w)).toBe('green');
    expect(w.push.requests).toEqual([]);
    expect(w.db.sent).toEqual([]);
  });

  it('Supabase asleep: red when there is something to send (the keepalive’s sentence), green when there is not', async () => {
    const w = world(nairobi(TODAY, 10), contentOf([lesson('hips', TODAY)]));
    w.db.asleep = true;
    expect(await run(w)).toBe('red');
    expect(w.lines).toContain(`::error::${ASLEEP_SENTENCE}`);
    expect(w.push.requests).toEqual([]);
    const v = world(nairobi(TODAY, 10), contentOf([]));
    v.db.asleep = true;
    expect(await run(v)).toBe('green');
  });

  it('content with problems: red, nothing sent', async () => {
    const w = world(nairobi(TODAY, 10), undefined);
    expect(await run(w)).toBe('red');
    expect(w.push.requests).toEqual([]);
  });

  it('the logs never hold an address', async () => {
    const w = world(nairobi(TODAY, 10), contentOf([lesson('hips', TODAY)]), 3);
    w.push.fate.set(token(1), { ticket: 'DeviceNotRegistered' });
    w.push.fate.set(token(2), { receipt: 'MessageRateExceeded' });
    await run(w);
    await run(w, 'test');
    expect(w.lines.join('\n')).not.toMatch(/ExponentPushToken|phone-000/);
  });
});

describe('expoPush, Expo’s answers parsed', () => {
  const answer = (body: unknown, ok = true) => (async () => ({ ok, json: async () => body })) as unknown as typeof fetch;

  it('sends with Authorization only when EXPO_TOKEN exists', async () => {
    const seen: (Record<string, string> | undefined)[] = [];
    const fetcher = (async (_url: string, init?: { headers?: Record<string, string>; body?: string }) => {
      seen.push(init?.headers);
      return { ok: true, json: async () => ({ data: JSON.parse(init?.body ?? '[]').map(() => ({ status: 'ok', id: 'x' })) }) };
    }) as unknown as typeof fetch;
    const message = { to: token(1), title: 't', body: 'b', data: { url: '/' }, channelId: 'maria', ttl: 1 };
    await expoPush('robot-token', fetcher).send([message]);
    await expoPush(undefined, fetcher).send([message]);
    expect(seen[0]?.Authorization).toBe('Bearer robot-token');
    expect(seen[1]?.Authorization).toBeUndefined();
  });

  it('reads tickets and receipts; an error status or a short answer is a failed request', async () => {
    const message = { to: token(1), title: 't', body: 'b', data: { url: '/' }, channelId: 'maria', ttl: 1 };
    expect(await expoPush(undefined, answer({ data: [{ status: 'ok', id: 'a' }] })).send([message])).toEqual([{ status: 'ok', id: 'a' }]);
    expect(
      await expoPush(undefined, answer({ data: [{ status: 'error', message: 'x', details: { error: 'DeviceNotRegistered' } }] })).send([message]),
    ).toEqual([{ status: 'error', details: { error: 'DeviceNotRegistered' } }]);
    expect(await expoPush(undefined, answer({ errors: [{ code: 'x' }] }, false)).send([message])).toBeUndefined();
    expect(await expoPush(undefined, answer({ data: [] })).send([message])).toBeUndefined();
    expect(
      await expoPush(undefined, answer({ data: { a: { status: 'ok' }, b: { status: 'error', details: { error: 'InvalidCredentials' } } } })).receipts(['a', 'b']),
    ).toEqual({ a: { status: 'ok' }, b: { status: 'error', details: { error: 'InvalidCredentials' } } });
    const offline = (async () => {
      throw new Error('no network');
    }) as unknown as typeof fetch;
    expect(await expoPush(undefined, offline).receipts(['a'])).toBeUndefined();
  });
});
