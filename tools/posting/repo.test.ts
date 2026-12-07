/**
 * The real repository client (supabase/functions/teacher-post/lib/repo.ts) against a pretend
 * GitHub: the requests it makes, in order, and what it does with GitHub's answers.
 */
import { githubRepo, RepoError } from '../../supabase/functions/teacher-post/lib/repo';

type Call = { method: string; path: string; body?: unknown };

/** A pretend GitHub that answers each path with what the test says. */
function pretendGithub(answers: Record<string, { status?: number; json: unknown } | ((body: unknown) => { status?: number; json: unknown })>) {
  const calls: Call[] = [];
  const fetch = (async (url: string, init: RequestInit) => {
    const path = url.replace('https://api.github.com/repos/o/r', '');
    const method = init.method ?? 'GET';
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, path, body });
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer secret-token');
    const found = answers[`${method} ${path}`];
    if (!found) return new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 });
    const answer = typeof found === 'function' ? found(body) : found;
    return new Response(JSON.stringify(answer.json), { status: answer.status ?? 200 });
  }) as unknown as typeof globalThis.fetch;
  return { calls, repo: githubRepo({ token: 'secret-token', owner: 'o', repo: 'r', branch: 'main', fetch }) };
}

const base64 = (text: string) => Buffer.from(text, 'utf8').toString('base64');

const snapshotAnswers = {
  'GET /git/ref/heads/main': { json: { object: { sha: 'C1' } } },
  'GET /git/commits/C1': { json: { tree: { sha: 'T1' } } },
  'GET /git/trees/T1': { json: { tree: [{ path: 'content', type: 'tree', sha: 'TC' }, { path: 'app', type: 'tree', sha: 'TA' }] } },
  'GET /git/trees/TC?recursive=1': {
    json: {
      truncated: false,
      tree: [
        { path: 'lessons', type: 'tree', sha: 'x' },
        { path: 'lessons/a/lesson.md', type: 'blob', sha: 'B1' },
        { path: 'site.yaml', type: 'blob', sha: 'B2' },
      ],
    },
  },
  'GET /git/blobs/B1': { json: { content: `${base64('---\ntitle: Ünï\n---\n').slice(0, 8)}\n${base64('---\ntitle: Ünï\n---\n').slice(8)}`, encoding: 'base64' } },
};

describe('githubRepo', () => {
  it('reads content/ in four requests, and a file when asked', async () => {
    const { calls, repo } = pretendGithub(snapshotAnswers);
    const snap = await repo.snapshot();
    expect(snap.commit).toBe('C1');
    expect(snap.tree).toBe('T1');
    expect([...snap.files]).toEqual(['content/lessons/a/lesson.md', 'content/site.yaml']);
    expect(calls).toHaveLength(4);
    expect(await snap.read('content/lessons/a/lesson.md')).toBe('---\ntitle: Ünï\n---\n');
    expect(await snap.read('content/nothing.md')).toBeUndefined();
  });

  it('commits text, bytes and removals on top of the snapshot, never forced', async () => {
    const { calls, repo } = pretendGithub({
      ...snapshotAnswers,
      'POST /git/blobs': { status: 201, json: { sha: 'BLOB' } },
      'POST /git/trees': { status: 201, json: { sha: 'T2' } },
      'POST /git/commits': { status: 201, json: { sha: 'C2' } },
      'PATCH /git/refs/heads/main': { json: { object: { sha: 'C2' } } },
    });
    const snap = await repo.snapshot();
    const done = await repo.commit(snap, 'content: new lesson "A" (from the app)', [
      { path: 'content/lessons/b/lesson.md', text: '---\ntitle: B\n---\n' },
      { path: 'content/lessons/b/cover.jpg', bytes: new Uint8Array([255, 216, 255]) },
      { path: 'content/lessons/a/lesson.md', remove: true },
    ]);
    expect(done).toEqual({ ok: true, commit: 'C2' });
    const after = calls.slice(4);
    expect(after.map((c) => `${c.method} ${c.path}`)).toEqual(['POST /git/blobs', 'POST /git/trees', 'POST /git/commits', 'PATCH /git/refs/heads/main']);
    expect(after[0]!.body).toEqual({ content: '/9j/', encoding: 'base64' });
    expect(after[1]!.body).toEqual({
      base_tree: 'T1',
      tree: [
        { path: 'content/lessons/b/lesson.md', mode: '100644', type: 'blob', content: '---\ntitle: B\n---\n' },
        { path: 'content/lessons/b/cover.jpg', mode: '100644', type: 'blob', sha: 'BLOB' },
        { path: 'content/lessons/a/lesson.md', mode: '100644', type: 'blob', sha: null },
      ],
    });
    expect(after[2]!.body).toEqual({ message: 'content: new lesson "A" (from the app)', tree: 'T2', parents: ['C1'] });
    expect(after[3]!.body).toEqual({ sha: 'C2', force: false });
  });

  it('says "moved" when main moved since the snapshot', async () => {
    const { repo } = pretendGithub({
      ...snapshotAnswers,
      'POST /git/trees': { status: 201, json: { sha: 'T2' } },
      'POST /git/commits': { status: 201, json: { sha: 'C2' } },
      'PATCH /git/refs/heads/main': { status: 422, json: { message: 'Update is not a fast forward' } },
    });
    expect(await repo.commit(await repo.snapshot(), 'm', [{ path: 'content/x', text: 'x' }])).toEqual({ ok: false, why: 'moved' });
  });

  it('counts the commits the app made', async () => {
    const { calls, repo } = pretendGithub({
      'GET /commits?sha=main&since=2026-12-06T09%3A00%3A00.000Z&per_page=100': {
        json: [
          { commit: { message: 'content: new tip "A" (from the app)' } },
          { commit: { message: 'content: lesson "B" changed (from the app)\n\nmore' } },
          { commit: { message: 'Merge pull request #22' } },
        ],
      },
    });
    expect(await repo.countSince(new Date('2026-12-06T09:00:00Z'), '(from the app)')).toBe(2);
    expect(calls).toHaveLength(1);
  });

  it('throws a key problem on 401 and 403, a server problem on 500', async () => {
    const { repo: refused } = pretendGithub({ 'GET /git/ref/heads/main': { status: 401, json: {} } });
    await expect(refused.snapshot()).rejects.toMatchObject({ why: 'key' });
    const { repo: broken } = pretendGithub({ 'GET /git/ref/heads/main': { status: 500, json: {} } });
    await expect(broken.snapshot()).rejects.toBeInstanceOf(RepoError);
    await expect(broken.snapshot()).rejects.toMatchObject({ why: 'server' });
  });
});
