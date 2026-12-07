/**
 * The repository in memory, for the tests of the server function (Phase 12): the same promises as
 * the real one (supabase/functions/teacher-post/lib/repo.ts), on a copy of a content/ folder.
 *
 *   memoryRepo(files)   starts from these files (path from the repository's root → bytes)
 *   loadContent(dir)    reads a content/ folder from disk into such a map
 *   writeContent(...)   writes the map back to a folder, to run the real content check on it
 */
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import type { Change, Repo, Snapshot } from '../../supabase/functions/teacher-post/lib/repo';

export type MemoryRepo = Repo & {
  files: Map<string, Uint8Array>;
  /** The commits made, oldest first. */
  commits: { message: string; changes: Change[] }[];
  /** Called between a snapshot and its commit: a test moves main there. */
  beforeCommit?: () => void;
  /** Moves main without changing a file (as if someone else had committed). */
  move: () => void;
  /** What countSince answers. */
  today: number;
};

export function memoryRepo(start: Map<string, Uint8Array>): MemoryRepo {
  let head = 0;
  const repo: MemoryRepo = {
    files: new Map(start),
    commits: [],
    today: 0,
    move: () => {
      head += 1;
    },
    snapshot: async (): Promise<Snapshot> => {
      const frozen = new Map(repo.files);
      return {
        commit: `c${head}`,
        tree: `t${head}`,
        files: new Set([...frozen.keys()].filter((p) => p.startsWith('content/'))),
        read: async (p) => {
          const bytes = frozen.get(p);
          return bytes === undefined ? undefined : new TextDecoder().decode(bytes);
        },
      };
    },
    commit: async (base, message, changes) => {
      repo.beforeCommit?.();
      if (base.commit !== `c${head}`) return { ok: false, why: 'moved' };
      for (const change of changes) {
        if ('remove' in change) {
          if (!repo.files.has(change.path)) throw new Error(`removing a file that is not there: ${change.path}`);
          repo.files.delete(change.path);
        } else if ('text' in change) repo.files.set(change.path, new TextEncoder().encode(change.text));
        else repo.files.set(change.path, change.bytes);
      }
      repo.commits.push({ message, changes });
      head += 1;
      return { ok: true, commit: `c${head}` };
    },
    countSince: async () => repo.today,
  };
  return repo;
}

/** Every file of a content/ folder on disk, by its path from the repository's root ("content/…"). */
export async function loadContent(dir: string): Promise<Map<string, Uint8Array>> {
  const out = new Map<string, Uint8Array>();
  async function walk(at: string, shown: string): Promise<void> {
    for (const entry of await readdir(at, { withFileTypes: true })) {
      const full = path.join(at, entry.name);
      const name = `${shown}/${entry.name}`;
      if (entry.isDirectory()) await walk(full, name);
      else out.set(name, new Uint8Array(await readFile(full)));
    }
  }
  await walk(dir, 'content');
  return out;
}

/** Writes the content/ files of a map into a folder (which becomes the content/ folder). */
export async function writeContent(files: Map<string, Uint8Array>, dir: string): Promise<void> {
  for (const [name, bytes] of files) {
    if (!name.startsWith('content/')) continue;
    const full = path.join(dir, name.slice('content/'.length));
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, bytes);
  }
}
