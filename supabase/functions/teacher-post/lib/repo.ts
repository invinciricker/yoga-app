/**
 * The repository as the server function sees it (Phase 12): a snapshot of content/ on the main
 * branch, and one commit on top of it. The real one talks to GitHub's API (githubRepo below); the
 * tests use one in memory (tools/posting/memoryRepo.ts) with the same promises.
 *
 * Every change is ONE commit straight on main, made from a snapshot: if main moved in between
 * (another post, a merge), the commit is refused as "moved" and the whole change is made again
 * from a new snapshot, so nothing anyone else wrote is ever overwritten.
 */
import { base64FromBytes } from './files.ts';

/** content/ at one commit of main. */
export type Snapshot = {
  /** The commit of main this was read from. */
  commit: string;
  /** Its root tree. */
  tree: string;
  /** Every file under content/, by its path from the repository's root ("content/lessons/x/lesson.md"). */
  files: ReadonlySet<string>;
  /** A file's text (UTF-8), or undefined when there is no such file. */
  read: (path: string) => Promise<string | undefined>;
};

/** One file written (text or bytes) or taken away. */
export type Change = { path: string; text: string } | { path: string; bytes: Uint8Array } | { path: string; remove: true };

export type CommitOutcome = { ok: true; commit: string } | { ok: false; why: 'moved' };

export type Repo = {
  snapshot: () => Promise<Snapshot>;
  commit: (base: Snapshot, message: string, changes: Change[]) => Promise<CommitOutcome>;
  /** How many commits whose first line ends with `mark` reached main since `since`. */
  countSince: (since: Date, mark: string) => Promise<number>;
};

/** GitHub refused or could not be reached. `key`: the token is wrong, expired or lacks a right. */
export class RepoError extends Error {
  constructor(readonly why: 'key' | 'offline' | 'server', detail: string) {
    super(`${why}: ${detail}`);
  }
}

type Fetch = typeof fetch;

export type GithubOptions = {
  token: string;
  owner: string;
  repo: string;
  branch: string;
  fetch?: Fetch;
  /** How long one request may take. */
  timeoutMs?: number;
  /** GitHub's API (another address only for a local test). */
  apiUrl?: string;
};

type TreeEntry = { path: string; type: string; sha: string; mode: string };

/** The repository on GitHub, through its REST API (git data: refs, trees, blobs, commits). */
export function githubRepo({ token, owner, repo, branch, fetch: doFetch = fetch, timeoutMs = 20_000, apiUrl = 'https://api.github.com' }: GithubOptions): Repo {
  const base = `${apiUrl}/repos/${owner}/${repo}`;

  /** One request. 404 and 409/422 come back to the caller; anything else wrong throws. */
  async function api(method: string, path: string, body?: unknown): Promise<{ status: number; json: unknown }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response: Response;
    try {
      response = await doFetch(`${base}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'yoga-app-teacher-post',
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (error) {
      throw new RepoError('offline', `${method} ${path}: ${String(error)}`);
    } finally {
      clearTimeout(timer);
    }
    let json: unknown = undefined;
    try {
      json = await response.json();
    } catch {
      json = undefined;
    }
    if (response.status === 401 || response.status === 403) throw new RepoError('key', `${method} ${path}: ${response.status}`);
    if (response.ok || response.status === 404 || response.status === 409 || response.status === 422) {
      return { status: response.status, json };
    }
    throw new RepoError('server', `${method} ${path}: ${response.status}`);
  }

  const field = (json: unknown, ...keys: string[]): unknown => {
    let at: unknown = json;
    for (const key of keys) at = at && typeof at === 'object' ? (at as Record<string, unknown>)[key] : undefined;
    return at;
  };
  const text = (json: unknown, ...keys: string[]): string => {
    const value = field(json, ...keys);
    if (typeof value !== 'string') throw new RepoError('server', `GitHub's answer has no ${keys.join('.')}`);
    return value;
  };

  return {
    async snapshot() {
      const ref = await api('GET', `/git/ref/heads/${branch}`);
      const commit = text(ref.json, 'object', 'sha');
      const tree = text((await api('GET', `/git/commits/${commit}`)).json, 'tree', 'sha');
      // Only content/ is read, in one request: the root tree, then content/ with everything under it.
      const root = (await api('GET', `/git/trees/${tree}`)).json;
      const entries = (field(root, 'tree') as TreeEntry[] | undefined) ?? [];
      const content = entries.find((e) => e.path === 'content' && e.type === 'tree');
      const blobs = new Map<string, string>();
      if (content) {
        const all = await api('GET', `/git/trees/${content.sha}?recursive=1`);
        if (field(all.json, 'truncated') === true) throw new RepoError('server', 'content/ is too big to list in one request');
        for (const e of (field(all.json, 'tree') as TreeEntry[] | undefined) ?? []) {
          if (e.type === 'blob') blobs.set(`content/${e.path}`, e.sha);
        }
      }
      return {
        commit,
        tree,
        files: new Set(blobs.keys()),
        read: async (path) => {
          const sha = blobs.get(path);
          if (!sha) return undefined;
          const blob = await api('GET', `/git/blobs/${sha}`);
          const data = text(blob.json, 'content').replace(/\s+/g, '');
          const binary = atob(data);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
          return new TextDecoder().decode(bytes);
        },
      };
    },

    async commit(snapshot, message, changes) {
      const tree: { path: string; mode: '100644'; type: 'blob'; sha?: string | null; content?: string }[] = [];
      for (const change of changes) {
        if ('remove' in change) {
          tree.push({ path: change.path, mode: '100644', type: 'blob', sha: null });
        } else if ('text' in change) {
          tree.push({ path: change.path, mode: '100644', type: 'blob', content: change.text });
        } else {
          const blob = await api('POST', '/git/blobs', { content: base64FromBytes(change.bytes), encoding: 'base64' });
          tree.push({ path: change.path, mode: '100644', type: 'blob', sha: text(blob.json, 'sha') });
        }
      }
      const madeTree = await api('POST', '/git/trees', { base_tree: snapshot.tree, tree });
      if (madeTree.status !== 201) throw new RepoError('server', `the new tree was refused (${madeTree.status})`);
      const made = await api('POST', '/git/commits', { message, tree: text(madeTree.json, 'sha'), parents: [snapshot.commit] });
      if (made.status !== 201) throw new RepoError('server', `the commit was refused (${made.status})`);
      const commit = text(made.json, 'sha');
      // Not forced: if main moved since the snapshot, GitHub says so and nothing changes.
      const moved = await api('PATCH', `/git/refs/heads/${branch}`, { sha: commit, force: false });
      if (moved.status === 422 || moved.status === 409) return { ok: false, why: 'moved' };
      if (moved.status !== 200) throw new RepoError('server', `main could not be moved (${moved.status})`);
      return { ok: true, commit };
    },

    async countSince(since, mark) {
      const list = await api('GET', `/commits?sha=${branch}&since=${encodeURIComponent(since.toISOString())}&per_page=100`);
      if (!Array.isArray(list.json)) return 0;
      return list.json.filter((c) => {
        const message = field(c, 'commit', 'message');
        return typeof message === 'string' && (message.split('\n')[0] ?? '').endsWith(mark);
      }).length;
    },
  };
}
