/**
 * The release check's own rules (tools/release/check.ts). The steps that run other commands are
 * tried for real by "npm run release:check"; here, the runner and the judgements, with no command.
 */
import { configProblem, NEEDED_PAGES, ownerTodos, pagesProblem, runSteps, siteProblem, STEPS, type Step } from './check';

describe('runSteps', () => {
  it('runs every step in order and says when all passed', async () => {
    const ran: string[] = [];
    const lines: string[] = [];
    const steps: Step[] = ['a', 'b', 'c'].map((name) => ({ name, run: () => (ran.push(name), { ok: true }) }));
    expect(await runSteps(steps, (line) => lines.push(line))).toBe(true);
    expect(ran).toEqual(['a', 'b', 'c']);
    expect(lines.at(-1)).toContain('Ready for the store');
  });

  it('stops at the first failure, with its one sentence', async () => {
    const ran: string[] = [];
    const lines: string[] = [];
    const steps: Step[] = [
      { name: 'first', run: () => (ran.push('first'), { ok: true }) },
      { name: 'second', run: () => (ran.push('second'), { ok: false, sentence: 'Do this.' }) },
      { name: 'third', run: () => (ran.push('third'), { ok: true }) },
    ];
    expect(await runSteps(steps, (line) => lines.push(line))).toBe(false);
    expect(ran).toEqual(['first', 'second']);
    expect(lines.at(-1)).toBe('\n✗ Not ready for the store. Step 2/3 failed: Do this.');
  });

  it('turns a step that throws into a failure', async () => {
    const lines: string[] = [];
    const steps: Step[] = [{ name: 'broken', run: () => Promise.reject(new Error('no network')) }];
    expect(await runSteps(steps, (line) => lines.push(line))).toBe(false);
    expect(lines.at(-1)).toContain('This step could not run: no network');
  });
});

describe('the steps', () => {
  it('are the six of the brief, in its order', () => {
    expect(STEPS.map((step) => step.name)).toEqual([
      'npm run check',
      'the content, built for the store (npm run content:build -- --release)',
      'who publishes, in content/site.yaml',
      'the website: privacy, deleting your data, the player',
      'the store app, the production variant',
      'nothing left for the owner, no TODO(owner)',
    ]);
  });
});

describe('siteProblem', () => {
  it('passes when both are written', () => {
    expect(siteProblem({ publisher: 'A Name', contactEmail: 'a@example.com' })).toBeUndefined();
  });

  it('names what is missing or blank', () => {
    expect(siteProblem({ publisher: '  ', contactEmail: 'a@example.com' })).toContain('no publisher');
    expect(siteProblem({ publisher: 'A Name' })).toContain('no contactEmail');
    expect(siteProblem(undefined)).toContain('no publisher and no contactEmail');
  });
});

describe('pagesProblem', () => {
  const page = '<html><style>p { margin: 0; }</style><p>Erick, a@example.com</p></html>';

  it('passes when every page is there, filled', () => {
    expect(pagesProblem(() => page)).toBeUndefined();
  });

  it('names a missing page', () => {
    const problem = pagesProblem((name) => (name === 'delete-my-data.html' ? undefined : page));
    expect(problem).toContain('delete-my-data.html');
  });

  it('names a placeholder left in a page', () => {
    const problem = pagesProblem((name) => (name === 'privacy.html' ? '<p>{publisher} and {publisher}</p>' : page));
    expect(problem).toBe('privacy.html still shows {publisher} to the reader: fill it in content/site.yaml.');
  });

  it('needs the three pages Google Play and the app use', () => {
    expect(NEEDED_PAGES).toEqual(['privacy.html', 'delete-my-data.html', 'player/iframe_v2.html']);
  });
});

describe('configProblem', () => {
  const store = { version: '1.0.0', updates: { enabled: false }, extra: { variant: 'production' } };

  it('passes the store app as it should be', () => {
    expect(configProblem(store)).toBeUndefined();
  });

  it('refuses a version that starts with 0.', () => {
    expect(configProblem({ ...store, version: '0.3.0' })).toContain('"0.3.0"');
    expect(configProblem({ ...store, version: undefined })).toContain('1.0.0 or later');
  });

  it('refuses updates from Expo', () => {
    expect(configProblem({ ...store, updates: { enabled: true } })).toContain('updates.enabled must be false');
    expect(configProblem({ ...store, updates: {} })).toContain('updates.enabled must be false');
  });

  it('refuses a configuration that is not the production variant', () => {
    expect(configProblem({ ...store, extra: { variant: 'preview' } })).toContain('production variant');
  });
});

describe('ownerTodos', () => {
  it('finds each TODO(owner) with its file and line', () => {
    const files = [
      { name: 'app.config.ts', text: 'a\n// TODO(owner): the account\nb' },
      { name: 'src/config.ts', text: 'nothing here' },
    ];
    expect(ownerTodos(files)).toEqual(['app.config.ts:2']);
  });

  it('finds none in clean files', () => {
    expect(ownerTodos([{ name: 'app.config.ts', text: 'const x = 1; // TODO: later' }])).toEqual([]);
  });
});
