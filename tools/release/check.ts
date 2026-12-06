/**
 * The release check: is this branch ready to become a store release? (Phase 11, section 5)
 *
 *   npm run release:check
 *
 * It runs six steps in order and stops at the first one that fails, with one plain sentence that
 * says what to do. The "Android build" workflow runs it before every PRODUCTION build and stops
 * there if it fails; preview builds skip it.
 *
 *   1. npm run check (types, lint, tests, content check, database rules)
 *   2. npm run content:build -- --release, which fails on any "sample: true" (drafts are already
 *      left out of the store app, so it only lists them)
 *   3. publisher and contactEmail are set in content/site.yaml (the privacy page names them)
 *   4. the website, built as the Pages workflow builds it, holds privacy.html, delete-my-data.html
 *      and the player's page, with no {placeholder} left in any of them
 *   5. the production variant (the store app): its version does not start with "0.", it never asks
 *      Expo for updates, and nothing preview-only can be reached (proven by src/lib/previewTools.test.ts,
 *      which loads the app as the store app and tries every door)
 *   6. no TODO(owner) left in app.config.ts or src/config.ts
 *
 * Until Maria's real lessons are in (before Phase 13), it stops at step 2, on the sample content.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { readSite } from '../content/read';
import { leftPlaceholders } from '../site/build';

const ROOT = path.join(__dirname, '..', '..');
const SITE = path.join(ROOT, 'dist-site');

/** The pages a store release needs on the website, from dist-site/. */
export const NEEDED_PAGES = ['privacy.html', 'delete-my-data.html', 'player/iframe_v2.html'];

/** The files where a TODO(owner) must not be left. */
export const OWNER_FILES = ['app.config.ts', 'src/config.ts'];

/** What a step found: nothing (it passed), or the one plain sentence that says what to do. */
export type Outcome = { ok: true } | { ok: false; sentence: string };
export type Step = { name: string; run: () => Promise<Outcome> | Outcome };

const pass: Outcome = { ok: true };
const fail = (sentence: string): Outcome => ({ ok: false, sentence });

/**
 * Runs the steps in order, stops at the first that fails, and says so in plain words.
 * Returns true when every step passed. Pure apart from what the steps do and the lines it writes.
 */
export async function runSteps(steps: Step[], say: (line: string) => void = console.log): Promise<boolean> {
  for (const [index, step] of steps.entries()) {
    const number = `${index + 1}/${steps.length}`;
    say(`\n── Step ${number}: ${step.name}`);
    let outcome: Outcome;
    try {
      outcome = await step.run();
    } catch (error) {
      outcome = fail(`This step could not run: ${error instanceof Error ? error.message : String(error)}`);
    }
    if (!outcome.ok) {
      say(`\n✗ Not ready for the store. Step ${number} failed: ${outcome.sentence}`);
      return false;
    }
    say(`✓ Step ${number} passed.`);
  }
  say('\n✓ Ready for the store: every step passed.');
  return true;
}

/** Step 3: what is missing from site.yaml for the privacy page, in one sentence (or nothing). */
export function siteProblem(site: { publisher?: string; contactEmail?: string } | undefined): string | undefined {
  const missing = [
    site?.publisher?.trim() ? undefined : 'publisher',
    site?.contactEmail?.trim() ? undefined : 'contactEmail',
  ].filter((name): name is string => name !== undefined);
  if (missing.length === 0) return undefined;
  return `content/site.yaml has no ${missing.join(' and no ')}: the privacy page and "Deleting your data" name them, so write them in (docs/CONTENT.md).`;
}

/** Step 4: what is wrong with the built pages, in one sentence (or nothing). `read` gives a page's text, or undefined. */
export function pagesProblem(read: (page: string) => string | undefined): string | undefined {
  const missing = NEEDED_PAGES.filter((page) => read(page) === undefined);
  if (missing.length > 0) {
    return `The website has no ${missing.join(', ')}: Google Play links to these pages, so find out why "npm run build:site" left them out.`;
  }
  for (const page of NEEDED_PAGES) {
    const left = leftPlaceholders(read(page) ?? '');
    if (left.length > 0) {
      return `${page} still shows ${[...new Set(left)].join(', ')} to the reader: fill it in content/site.yaml.`;
    }
  }
  return undefined;
}

/** The parts of the store app's configuration that step 5 reads. */
export type StoreConfig = { version?: string; updates?: { enabled?: boolean }; extra?: { variant?: string } };

/** Step 5, its first part: what is wrong with the store app's configuration, in one sentence (or nothing). */
export function configProblem(config: StoreConfig): string | undefined {
  if (config.extra?.variant !== 'production') {
    return 'app.config.ts did not give the production variant with APP_VARIANT=production, so the store app cannot be checked.';
  }
  if (!config.version || config.version.startsWith('0.')) {
    return `The store app's version is "${config.version ?? ''}": a store release needs 1.0.0 or later, set in app.config.ts.`;
  }
  if (config.updates?.enabled !== false) {
    return 'The store app would ask Expo for updates: updates.enabled must be false for the production variant in app.config.ts.';
  }
  return undefined;
}

/** Step 6: the lines that still hold TODO(owner), as "file:line". */
export function ownerTodos(files: { name: string; text: string }[]): string[] {
  return files.flatMap(({ name, text }) =>
    text.split('\n').flatMap((line, index) => (line.includes('TODO(owner)') ? [`${name}:${index + 1}`] : [])),
  );
}

/** Runs a command in the repository, its output shown as it comes. True if it ended well. */
function shell(command: string, args: string[], env: Record<string, string> = {}): boolean {
  const run = spawnSync(command, args, {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...process.env, ...env },
    shell: process.platform === 'win32',
  });
  return run.status === 0;
}

const npm = (...args: string[]) => shell('npm', args);

/** Reads a file of the built website, or undefined if it is not there. */
function builtPage(page: string): string | undefined {
  const file = path.join(SITE, page);
  return existsSync(file) ? readFileSync(file, 'utf8') : undefined;
}

/** The store app's configuration, as Expo (and so EAS) reads it with APP_VARIANT=production. */
function storeConfig(): StoreConfig {
  const run = spawnSync('npx', ['expo', 'config', '--type', 'public', '--json'], {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, APP_VARIANT: 'production' },
    shell: process.platform === 'win32',
  });
  if (run.status !== 0) throw new Error(`"expo config" failed: ${(run.stderr || run.stdout).trim().split('\n').pop()}`);
  return JSON.parse(run.stdout) as StoreConfig;
}

export const STEPS: Step[] = [
  {
    name: 'npm run check',
    run: () =>
      npm('run', 'check') ? pass : fail('The usual checks are red: the lines above say which one and where. Fix it first.'),
  },
  {
    name: 'the content, built for the store (npm run content:build -- --release)',
    run: () =>
      npm('run', 'content:build', '--', '--release')
        ? pass
        : fail(
            'The content is not ready for the store: the lines above list what to change (sample text to replace with Maria\'s own words, see docs/ADDING-CONTENT.md).',
          ),
  },
  {
    name: 'who publishes, in content/site.yaml',
    run: async () => {
      const { site, problems } = await readSite(path.join(ROOT, 'content'));
      if (problems.length > 0) return fail(`content/site.yaml cannot be read: ${problems[0]?.message ?? 'see npm run content:check'}.`);
      const problem = siteProblem(site);
      return problem ? fail(problem) : pass;
    },
  },
  {
    name: 'the website: privacy, deleting your data, the player',
    run: () => {
      // Built the way the Pages workflow builds it: the content (made by step 2), the web preview, the site.
      if (!npm('run', 'build:web')) return fail('The web preview did not build: the lines above say why.');
      if (!npm('run', 'build:site')) return fail('The website did not build: the lines above say why.');
      const problem = pagesProblem(builtPage);
      return problem ? fail(problem) : pass;
    },
  },
  {
    name: 'the store app, the production variant',
    run: () => {
      const problem = configProblem(storeConfig());
      if (problem) return fail(problem);
      // Nothing preview-only can be reached: the test loads the app as the store app and tries every door.
      const proven = shell('npx', ['jest', 'src/lib/previewTools.test.ts', '--verbose']);
      return proven
        ? pass
        : fail('A preview-only tool (the gallery, ?demo, ?backend=fake or ?notify=…) can be reached in the store app: src/lib/previewTools.test.ts says which.');
    },
  },
  {
    name: 'nothing left for the owner, no TODO(owner)',
    run: () => {
      const left = ownerTodos(OWNER_FILES.map((name) => ({ name, text: readFileSync(path.join(ROOT, name), 'utf8') })));
      return left.length === 0 ? pass : fail(`A TODO(owner) is still there (${left.join(', ')}): the owner's value must be written in first.`);
    },
  },
];

// Only when this file is the one being run (not when a test imports it).
if (require.main === module) {
  runSteps(STEPS).then(
    (ok) => process.exit(ok ? 0 : 1),
    (error) => {
      console.error(error);
      process.exit(1);
    },
  );
}
