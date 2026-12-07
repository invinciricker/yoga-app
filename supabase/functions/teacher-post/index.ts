/**
 * "teacher-post": the small server function Maria's phone sends her posts to (Phase 12).
 * It runs on Supabase (Edge Functions, free plan), and is put there by the "Teacher posting"
 * workflow (.github/workflows/teacher-posting.yml) whenever this folder changes on main.
 *
 *   1. Only a teacher: the request must carry a teacher's sign-in (rpc('is_teacher') asked with it).
 *   2. lib/handle.ts checks the request and makes one commit on main through GitHub's API, with a
 *      key kept only in this function's secrets (GITHUB_CONTENT_TOKEN: a fine-grained token that can
 *      only write this repository's contents).
 *   3. The usual "Pages" workflow publishes it a few minutes later; "Notify" announces it if asked.
 *
 * Nothing about students passes through here, and nothing is stored: the repository is the record.
 * The answer is always JSON shaped as `postResult` (lib/contract.ts).
 */
import { handle } from './lib/handle.ts';
import { githubRepo } from './lib/repo.ts';

/** Deno's own globals, typed here so this file also type-checks with the app's TypeScript. */
type DenoLike = {
  serve: (handler: (request: Request) => Response | Promise<Response>) => unknown;
  env: { get: (name: string) => string | undefined };
};
const deno = (globalThis as unknown as { Deno: DenoLike }).Deno;

/** Public by design (the same values as src/config.ts): used only to ask rpc('is_teacher'). */
const PUBLIC_URL = 'https://dcmtloxhhlfddjigaemt.supabase.co';
const PUBLIC_KEY = 'sb_publishable_Bn5x-m0ZbtC7sIL0896hEQ_K440rZBp';

/** Where the content lives. Permanent, like the app's content address (src/config.ts). */
const REPOSITORY = { owner: 'invinciricker', repo: 'yoga-app', branch: 'main' } as const;

// The web preview (GitHub Pages) may post too: allow the browser to call this function.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function answer(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

/** The project's publishable key: Supabase gives the function its keys as JSON. */
function publishableKey(): string {
  try {
    const keys = JSON.parse(deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}') as Record<string, unknown>;
    if (typeof keys.default === 'string' && keys.default.startsWith('sb_publishable_')) return keys.default;
  } catch {
    // not set, or not JSON: the public value below
  }
  return PUBLIC_KEY;
}

/** Asks the database, with the caller's own sign-in, whether the caller is a teacher. */
async function isTeacher(authorization: string | null): Promise<boolean | 'offline'> {
  if (!authorization || !/^Bearer\s+\S+$/.test(authorization)) return false;
  const url = deno.env.get('SUPABASE_URL') ?? PUBLIC_URL;
  try {
    const response = await fetch(`${url}/rest/v1/rpc/is_teacher`, {
      method: 'POST',
      headers: { apikey: publishableKey(), Authorization: authorization, 'Content-Type': 'application/json' },
      body: '{}',
    });
    if (response.status === 401 || response.status === 403) return false;
    if (!response.ok) return 'offline';
    return (await response.json()) === true;
  } catch {
    return 'offline';
  }
}

deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (request.method !== 'POST') return answer({ ok: false, problem: 'invalid' }, 405);

  const teacher = await isTeacher(request.headers.get('Authorization'));
  if (teacher === 'offline') return answer({ ok: false, problem: 'github' }, 503);
  if (!teacher) return answer({ ok: false, problem: 'teachersOnly' }, 403);

  const token = deno.env.get('GITHUB_CONTENT_TOKEN');
  if (!token) return answer({ ok: false, problem: 'notSetUp' }, 503);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return answer({ ok: false, problem: 'invalid' }, 400);
  }

  const result = await handle(body, {
    repo: githubRepo({ token, ...REPOSITORY, apiUrl: deno.env.get('GITHUB_API_URL') || undefined }),
    timeZone: deno.env.get('NOTIFY_TIMEZONE') || 'Africa/Nairobi',
  });
  // The log says what happened, never what was posted or who posted it.
  const action = typeof body === 'object' && body !== null ? String((body as Record<string, unknown>).action) : '?';
  console.log(result.ok ? `${action}: done` : `${action}: ${result.problem}${result.field ? ` (${result.field})` : ''}`);
  const status = result.ok ? 200 : result.problem === 'notSetUp' || result.problem === 'github' || result.problem === 'busy' ? 503 : 400;
  return answer(result, status);
});
