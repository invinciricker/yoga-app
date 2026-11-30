/**
 * Expo's push service, as the "Notify" Action uses it: send messages (100 per request) and fetch
 * their receipts (1,000 ids per request). https://docs.expo.dev/push-notifications/sending-notifications/
 *
 * With EXPO_TOKEN, every request carries "Authorization: Bearer <token>", which Expo requires once
 * the owner turns on its enhanced push security (docs/OWNER-SETUP.md, Before Phase 10, step 7).
 * Nothing here ever prints a token or a key: errors are reported by kind only.
 */
import type { Message } from './decide';

const SEND_URL = 'https://exp.host/--/api/v2/push/send';
const RECEIPTS_URL = 'https://exp.host/--/api/v2/push/getReceipts';
/** How long one request may take. */
const TIMEOUT_MS = 30_000;

/** One message with its address. */
export type Addressed = Message & { to: string };

/** What Expo answers for each message, in the same order. */
export type Ticket = { status: 'ok'; id: string } | { status: 'error'; details?: { error?: string } };

/** What Expo answers for each ticket id, later. */
export type Receipt = { status: 'ok' } | { status: 'error'; details?: { error?: string } };

export type PushApi = {
  /** The tickets, or undefined when the request itself failed (no answer, an error status). */
  send: (messages: Addressed[]) => Promise<Ticket[] | undefined>;
  /** The receipts by ticket id (ids not ready yet are missing), or undefined when the request failed. */
  receipts: (ids: string[]) => Promise<Record<string, Receipt> | undefined>;
};

export function expoPush(expoToken?: string, fetcher: typeof fetch = fetch): PushApi {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...(expoToken ? { Authorization: `Bearer ${expoToken}` } : null),
  };
  const post = async (url: string, body: unknown): Promise<unknown> => {
    try {
      const response = await fetcher(url, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!response.ok) return undefined;
      return (await response.json()) as unknown;
    } catch {
      return undefined;
    }
  };
  return {
    send: async (messages) => {
      const answer = (await post(SEND_URL, messages)) as { data?: unknown } | undefined;
      const data = answer?.data;
      if (!Array.isArray(data) || data.length !== messages.length) return undefined;
      return data.map((t): Ticket => {
        const ticket = (t ?? {}) as { status?: unknown; id?: unknown; details?: { error?: unknown } };
        if (ticket.status === 'ok' && typeof ticket.id === 'string') return { status: 'ok', id: ticket.id };
        const error = typeof ticket.details?.error === 'string' ? ticket.details.error : undefined;
        return { status: 'error', details: { error } };
      });
    },
    receipts: async (ids) => {
      const answer = (await post(RECEIPTS_URL, { ids })) as { data?: unknown } | undefined;
      const data = answer?.data;
      if (typeof data !== 'object' || data === null) return undefined;
      const out: Record<string, Receipt> = {};
      for (const [id, r] of Object.entries(data as Record<string, { status?: unknown; details?: { error?: unknown } }>)) {
        if (r?.status === 'ok') out[id] = { status: 'ok' };
        else out[id] = { status: 'error', details: { error: typeof r?.details?.error === 'string' ? r.details.error : undefined } };
      }
      return out;
    },
  };
}
