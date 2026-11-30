/**
 * The database, as the "Notify" Action uses it, with the secret key (which acts as the service_role:
 * supabase/migrations/20261116000000_init.sql gives it exactly this and nothing more):
 *   push_tokens          read, delete (the switched-off ones, and the dead ones Expo reports)
 *   sent_notifications   read, insert
 * Every failure throws (the run decides what it means). Nothing here prints a token or a key.
 */
import { createClient } from '@supabase/supabase-js';

export type NotifyDb = {
  /** Deletes the switched-off addresses (enabled = false). Answers how many. */
  deleteSwitchedOff: () => Promise<number>;
  /** How many switched-off addresses there are (dry-run: what the tidy would delete). */
  countSwitchedOff: () => Promise<number>;
  /** Which of these item keys were already announced. */
  sentKeys: (keys: string[]) => Promise<Set<string>>;
  /** The moments of the rows recorded since `since` (to know whether today already had one). */
  sentSince: (since: Date) => Promise<string[]>;
  /** Every enabled address. */
  enabledTokens: () => Promise<string[]>;
  /** The enabled addresses registered or switched on since `since` (the test mode). */
  tokensSince: (since: Date) => Promise<string[]>;
  /** Deletes these addresses (dead ones). */
  deleteTokens: (tokens: string[]) => Promise<void>;
  /** One row per announced item, with how many phones Expo accepted. */
  record: (rows: { item_key: string; recipients: number }[]) => Promise<void>;
};

/** PostgREST hands out at most 1,000 rows per request: read in pages of this size. */
const PAGE = 1000;

/** The Supabase address as src/config.ts writes it (read as text, as "Keep Supabase awake" does). */
export function supabaseUrlIn(configText: string): string {
  return /^export const SUPABASE_URL(?:: string)? = '([^']*)';/m.exec(configText)?.[1] ?? '';
}

class DbError extends Error {}

function fail(what: string, error: { message?: string } | null): never {
  throw new DbError(`${what}: ${error?.message ?? 'no answer'}`);
}

export function supabaseDb(url: string, secretKey: string): NotifyDb {
  const db = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });

  /** Every token of a query, page by page. */
  const allTokens = async (since?: Date): Promise<string[]> => {
    const tokens: string[] = [];
    for (let from = 0; ; from += PAGE) {
      let query = db.from('push_tokens').select('token').eq('enabled', true);
      if (since) query = query.gte('updated_at', since.toISOString());
      const { data, error } = await query.order('token').range(from, from + PAGE - 1);
      if (error) fail('reading the addresses', error);
      const page = (data ?? []).map((r: { token: string }) => r.token);
      tokens.push(...page);
      if (page.length < PAGE) return tokens;
    }
  };

  return {
    deleteSwitchedOff: async () => {
      const { error, count } = await db.from('push_tokens').delete({ count: 'exact' }).eq('enabled', false);
      if (error) fail('deleting the switched-off addresses', error);
      return count ?? 0;
    },
    countSwitchedOff: async () => {
      const { error, count } = await db.from('push_tokens').select('token', { count: 'exact', head: true }).eq('enabled', false);
      if (error) fail('counting the switched-off addresses', error);
      return count ?? 0;
    },
    sentKeys: async (keys) => {
      if (keys.length === 0) return new Set();
      const { data, error } = await db.from('sent_notifications').select('item_key').in('item_key', keys);
      if (error) fail('reading what was announced', error);
      return new Set((data ?? []).map((r: { item_key: string }) => r.item_key));
    },
    sentSince: async (since) => {
      const { data, error } = await db.from('sent_notifications').select('sent_at').gte('sent_at', since.toISOString());
      if (error) fail('reading what was announced lately', error);
      return (data ?? []).map((r: { sent_at: string }) => r.sent_at);
    },
    enabledTokens: () => allTokens(),
    tokensSince: (since) => allTokens(since),
    deleteTokens: async (tokens) => {
      for (let i = 0; i < tokens.length; i += PAGE) {
        const { error } = await db.from('push_tokens').delete().in('token', tokens.slice(i, i + PAGE));
        if (error) fail('deleting dead addresses', error);
      }
    },
    record: async (rows) => {
      const { error } = await db.from('sent_notifications').insert(rows);
      if (error) fail('recording what was announced', error);
    },
  };
}
