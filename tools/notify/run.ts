/**
 * "Notify": tells the people who switched on "New from {teacher}" that she shared a new lesson or
 * note (docs/phases/phase-10.md, section 3). Run by .github/workflows/notify.yml:
 *
 *   npx tsx tools/notify/run.ts          MODE=send (the automatic runs), dry-run or test
 *
 * Its secrets come from the environment: SUPABASE_SECRET_KEY (the service_role), and EXPO_TOKEN when
 * the owner turned on Expo's enhanced push security. The time zone: NOTIFY_TIMEZONE, else Nairobi.
 * The Supabase address is read from src/config.ts. Without the secret key or the address: a notice,
 * and green. Logs hold counts and the keys of items, never an address and never a key.
 *
 *   0. tidy       every run but dry-run: delete the switched-off addresses, whatever comes next
 *   1–5.          decide.ts: candidates, the zone, already announced, by day and once a day, the message
 *   6. send       to every enabled address, 100 at a time; delete those Expo calls DeviceNotRegistered
 *   7. record     at once, one row per item with how many Expo accepted; every request failed:
 *                 record nothing and end red, so the next run tries again
 *   8. receipts   15 minutes later; dead addresses deleted; InvalidCredentials or MismatchSenderId:
 *                 red, with the sentence about the FCM key
 * dry-run says what it would do and to how many phones, and changes nothing. test sends a test
 * message to the addresses switched on in the last 30 minutes, records nothing, waits one minute and
 * prints what the receipts say.
 */
import { appendFileSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { readContent, type Loaded } from '../content/read';
import { supabaseDb, supabaseUrlIn, type NotifyDb } from './db';
import {
  ASLEEP_SENTENCE,
  batches,
  candidatesOf,
  CREDENTIAL_ERRORS,
  CREDENTIALS_SENTENCE,
  dayCheck,
  messageFor,
  RECEIPT_BATCH,
  RECEIPT_WAIT_MS,
  SEND_BATCH,
  TEST_RECEIPT_WAIT_MS,
  TEST_WINDOW_MS,
  testMessage,
  zoned,
  zoneOf,
  type Message,
} from './decide';
import { expoPush, type PushApi } from './expo';

export type Mode = 'dry-run' | 'send' | 'test';
export type Outcome = 'green' | 'red';

export type RunDeps = {
  mode: Mode;
  zone: string;
  now: () => Date;
  /** The content, read with the content build's own reader. */
  content: () => Promise<Pick<Loaded, 'lessons' | 'journal' | 'site'> | undefined>;
  db: NotifyDb;
  push: PushApi;
  sleep: (ms: number) => Promise<void>;
  /** A line of the log. Lines starting with ::notice::, ::warning:: or ::error:: are GitHub's annotations. */
  log: (line: string) => void;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

type Sent = {
  /** Requests Expo answered. */
  answered: number;
  requests: number;
  /** Messages Expo accepted (tickets "ok"). */
  ok: number;
  /** Ticket id → the address it went to, for the receipts. */
  byTicket: Map<string, string>;
  /** Addresses Expo called DeviceNotRegistered. */
  dead: string[];
  /** Error kinds of the tickets, counted. */
  errors: Map<string, number>;
};

async function sendAll(d: RunDeps, tokens: string[], message: Message): Promise<Sent> {
  const sent: Sent = { answered: 0, requests: 0, ok: 0, byTicket: new Map(), dead: [], errors: new Map() };
  for (const batch of batches(tokens, SEND_BATCH)) {
    sent.requests += 1;
    const tickets = await d.push.send(batch.map((to) => ({ to, ...message })));
    if (!tickets) continue;
    sent.answered += 1;
    tickets.forEach((ticket, i) => {
      if (ticket.status === 'ok') {
        sent.ok += 1;
        sent.byTicket.set(ticket.id, batch[i]);
        return;
      }
      const kind = ticket.details?.error ?? 'Unknown';
      sent.errors.set(kind, (sent.errors.get(kind) ?? 0) + 1);
      if (kind === 'DeviceNotRegistered') sent.dead.push(batch[i]);
    });
  }
  return sent;
}

/** The receipts, 1,000 ids at a time: dead addresses, error kinds, and how many were delivered. */
async function receiptsOf(d: RunDeps, byTicket: Map<string, string>): Promise<{ delivered: number; dead: string[]; errors: Map<string, number>; missing: number }> {
  const out = { delivered: 0, dead: [] as string[], errors: new Map<string, number>(), missing: 0 };
  for (const ids of batches([...byTicket.keys()], RECEIPT_BATCH)) {
    const receipts = await d.push.receipts(ids);
    if (!receipts) {
      out.missing += ids.length;
      continue;
    }
    for (const id of ids) {
      const receipt = receipts[id];
      if (!receipt) out.missing += 1;
      else if (receipt.status === 'ok') out.delivered += 1;
      else {
        const kind = receipt.details?.error ?? 'Unknown';
        out.errors.set(kind, (out.errors.get(kind) ?? 0) + 1);
        const token = byTicket.get(id);
        if (kind === 'DeviceNotRegistered' && token) out.dead.push(token);
      }
    }
  }
  return out;
}

const kinds = (errors: Map<string, number>) => [...errors.entries()].map(([k, n]) => `${k} ${n}`).join(', ');
const hasCredentialError = (errors: Map<string, number>) => [...errors.keys()].some((k) => CREDENTIAL_ERRORS.has(k));

async function deleteDead(d: RunDeps, dead: string[], when: string): Promise<void> {
  if (dead.length === 0) return;
  try {
    await d.db.deleteTokens(dead);
    d.log(`${when}: ${plural(dead.length, 'address', 'addresses')} no longer working, deleted.`);
  } catch {
    d.log(`::warning::${when}: ${plural(dead.length, 'address', 'addresses')} no longer working could not be deleted now; Expo will report them again.`);
  }
}

/** The test mode: only the phones switched on in the last 30 minutes; nothing recorded. */
async function testRun(d: RunDeps, teacher: string): Promise<Outcome> {
  let tokens: string[];
  try {
    tokens = await d.db.tokensSince(new Date(d.now().getTime() - TEST_WINDOW_MS));
  } catch {
    d.log(`::error::${ASLEEP_SENTENCE}`);
    return 'red';
  }
  if (tokens.length === 0) {
    d.log(`::warning::No phone switched 'New from ${teacher}' on in the last 30 minutes. Switch it off and on in You, then run this again.`);
    return 'green';
  }
  const sent = await sendAll(d, tokens, testMessage(teacher));
  if (sent.answered === 0) {
    d.log('::error::Expo’s push service did not answer. Run this again in a few minutes.');
    return 'red';
  }
  d.log(`Test sent to ${plural(tokens.length, 'phone', 'phones')}: Expo accepted ${sent.ok}.${sent.errors.size ? ` Errors: ${kinds(sent.errors)}.` : ''}`);
  await deleteDead(d, sent.dead, 'Test');
  if (hasCredentialError(sent.errors)) {
    d.log(`::error::${CREDENTIALS_SENTENCE}`);
    return 'red';
  }
  d.log('Waiting one minute for the receipts…');
  await d.sleep(TEST_RECEIPT_WAIT_MS);
  const r = await receiptsOf(d, sent.byTicket);
  d.log(`Receipts: ${r.delivered} handed to Google for delivery${r.errors.size ? `, errors: ${kinds(r.errors)}` : ''}${r.missing ? `, ${r.missing} not ready yet` : ''}.`);
  await deleteDead(d, r.dead, 'Receipts');
  if (hasCredentialError(r.errors)) {
    d.log(`::error::${CREDENTIALS_SENTENCE}`);
    return 'red';
  }
  return 'green';
}

export async function runNotify(d: RunDeps): Promise<Outcome> {
  // 0. Tidy first: the privacy page promises switched-off addresses go within a day.
  if (d.mode === 'dry-run') {
    try {
      d.log(`Dry run: the tidy would delete ${plural(await d.db.countSwitchedOff(), 'switched-off address', 'switched-off addresses')}.`);
    } catch {
      d.log('Dry run: the database did not answer the count of switched-off addresses.');
    }
  } else {
    try {
      d.log(`Tidy: ${plural(await d.db.deleteSwitchedOff(), 'switched-off address', 'switched-off addresses')} deleted.`);
    } catch {
      d.log('::warning::Tidy: the database did not answer. The switched-off addresses wait for the next run (every hour).');
    }
  }

  const content = await d.content();
  if (!content) {
    d.log('::error::The content has problems (npm run content:check says which): nothing can be decided.');
    return 'red';
  }
  const teacher = content.site.teacherFirstName;
  if (d.mode === 'test') return testRun(d, teacher);

  // 1–2. Candidates, by the calendar of the zone.
  const now = d.now();
  const today = zoned(now, d.zone).day;
  const candidates = candidatesOf(content, today);
  if (candidates.length === 0) {
    d.log(`Nothing to announce: no lesson or note with notify: true published between ${today} and the two days before (${d.zone}).`);
    return 'green';
  }
  d.log(`Candidates: ${candidates.map((c) => c.key).join(', ')}.`);

  // 3. Already announced.
  let fresh: typeof candidates;
  let recent: string[];
  try {
    const sent = await d.db.sentKeys(candidates.map((c) => c.key));
    fresh = candidates.filter((c) => !sent.has(c.key));
    recent = await d.db.sentSince(new Date(now.getTime() - 3 * DAY_MS));
  } catch {
    d.log(`::error::${ASLEEP_SENTENCE}`);
    return 'red';
  }
  if (fresh.length === 0) {
    d.log('Every candidate was already announced.');
    return 'green';
  }

  // 4. By day in the zone, and once a day.
  const check = dayCheck(now, d.zone, recent);
  if (!check.ok) {
    const { hour } = zoned(now, d.zone);
    d.log(
      check.why === 'night'
        ? `It is ${String(hour).padStart(2, '0')}:00 in ${d.zone}: news goes out between 08:00 and 21:00. A later run sends ${fresh.map((c) => c.key).join(', ')}.`
        : `Something was already announced today in ${d.zone}: tomorrow’s first run sends ${fresh.map((c) => c.key).join(', ')}.`,
    );
    return 'green';
  }

  // 5. One message for everybody.
  const message = messageFor(fresh, teacher);
  let tokens: string[];
  try {
    tokens = await d.db.enabledTokens();
  } catch {
    d.log(`::error::${ASLEEP_SENTENCE}`);
    return 'red';
  }
  if (tokens.length === 0) {
    d.log(`No phone has 'New from ${teacher}' switched on: nothing sent, nothing recorded (it may go out later, within its two days).`);
    return 'green';
  }
  if (d.mode === 'dry-run') {
    d.log(
      `Dry run: would send “${message.title}” · “${message.body}” (${message.data.url}) to ${plural(tokens.length, 'phone', 'phones')}, and record ${fresh.map((c) => c.key).join(', ')}. Nothing was changed.`,
    );
    return 'green';
  }

  // 6. Send.
  const sent = await sendAll(d, tokens, message);
  if (sent.answered === 0) {
    d.log('::error::Expo’s push service did not answer: nothing was recorded, and the next run tries again.');
    return 'red';
  }
  if (hasCredentialError(sent.errors)) {
    d.log(`::error::${CREDENTIALS_SENTENCE} Nothing was recorded, so the next run tries again.`);
    return 'red';
  }

  // 7. Record at once, so nothing is ever announced twice. Tried three times: Supabase just answered.
  const rows = fresh.map((c) => ({ item_key: c.key, recipients: sent.ok }));
  let recorded = false;
  for (let attempt = 0; attempt < 3 && !recorded; attempt += 1) {
    try {
      await d.db.record(rows);
      recorded = true;
    } catch {
      if (attempt < 2) await d.sleep(5000);
    }
  }
  d.log(
    `Sent “${message.body}” to ${plural(tokens.length, 'phone', 'phones')}: Expo accepted ${sent.ok}` +
      `${sent.requests > sent.answered ? ` (${sent.requests - sent.answered} of ${sent.requests} requests got no answer)` : ''}` +
      `${sent.errors.size ? `; errors: ${kinds(sent.errors)}` : ''}.`,
  );
  if (!recorded) {
    d.log(`::error::Sent, but the database did not record it. To keep it from going twice, add these rows by hand in the Supabase SQL editor: ${rows.map((r) => r.item_key).join(', ')}.`);
    return 'red';
  }
  d.log(`Recorded: ${rows.map((r) => r.item_key).join(', ')}.`);
  await deleteDead(d, sent.dead, 'Tickets');

  // 8. Receipts, 15 minutes later.
  d.log('Waiting 15 minutes for the receipts (Expo’s advice)…');
  await d.sleep(RECEIPT_WAIT_MS);
  const r = await receiptsOf(d, sent.byTicket);
  d.log(`Receipts: ${r.delivered} handed to Google for delivery${r.errors.size ? `, errors: ${kinds(r.errors)}` : ''}${r.missing ? `, ${r.missing} not ready` : ''}.`);
  await deleteDead(d, r.dead, 'Receipts');
  if (hasCredentialError(r.errors)) {
    d.log(`::error::${CREDENTIALS_SENTENCE}`);
    return 'red';
  }
  return 'green';
}

/** The mode asked for (MODE), "send" when absent or unknown. */
export function modeOf(value: string | undefined): Mode {
  return value === 'dry-run' || value === 'test' ? value : 'send';
}

async function main(): Promise<boolean> {
  const root = path.join(__dirname, '..', '..');
  const url = supabaseUrlIn(readFileSync(path.join(root, 'src', 'config.ts'), 'utf8'));
  const secret = process.env.SUPABASE_SECRET_KEY ?? '';
  if (!url || !secret) {
    console.log(`::notice::Skipped: ${!url ? 'Supabase is not set up in src/config.ts' : 'the SUPABASE_SECRET_KEY secret is not set yet (docs/OWNER-SETUP.md, Before Phase 10)'}. Nothing was sent.`);
    return true;
  }
  const lines: string[] = [];
  const outcome = await runNotify({
    mode: modeOf(process.env.MODE),
    zone: zoneOf(process.env.NOTIFY_TIMEZONE),
    now: () => new Date(),
    content: async () => {
      const read = await readContent(path.join(root, 'content'));
      for (const p of read.problems) console.log(`${p.file}: ${p.message}`);
      return read.loaded;
    },
    db: supabaseDb(url, secret),
    push: expoPush(process.env.EXPO_TOKEN || undefined),
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    log: (line) => {
      console.log(line);
      lines.push(line.replace(/^::(notice|warning|error)::/, ''));
    },
  });
  // The run's Summary page, in plain sentences.
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.map((l) => `- ${l}\n`).join(''));
  return outcome === 'green';
}

// Only when this file is the one being run (not when a test imports it).
if (require.main === module) {
  main().then(
    (ok) => process.exit(ok ? 0 : 1),
    (error) => {
      // Never the key: only the kind of failure.
      console.error(`::error::The notify run stopped: ${error instanceof Error ? error.message : 'unknown error'}`);
      process.exit(1);
    },
  );
}
