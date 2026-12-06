/**
 * Nothing preview-only can be reached in the store app (Phase 11, section 5). The release check
 * (npm run release:check) runs this file. The preview's tools are: the design gallery, sample
 * progress (?demo=streak and the gallery's switch), the fake backend (?backend=fake,…), the fake
 * phone (?notify=…), a forced theme (?scheme=), a player frozen at a moment (&show=) and a journal
 * page opened directly (&page=, &round=).
 *
 * The proof: the app is loaded as the store app (the production variant on an Android phone), and
 * every door is tried. Each must stay shut. A source scan then checks that every file that reads one
 * of those addresses goes through the same rule, so a new door cannot be added without one.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import { previewToolsFor } from './previewTools';

const root = join(__dirname, '..', '..');

// The phone's storage, in memory (the stores read it when they start).
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

describe('previewToolsFor: the rule', () => {
  it('opens the tools in the preview app and the web preview only', () => {
    expect(previewToolsFor('preview', 'android')).toBe(true);
    expect(previewToolsFor('preview', 'ios')).toBe(true);
    expect(previewToolsFor('preview', 'web')).toBe(true);
    expect(previewToolsFor('production', 'web')).toBe(true); // the web export is a mirror, never the store
    expect(previewToolsFor('production', 'android')).toBe(false);
    expect(previewToolsFor('production', 'ios')).toBe(false);
  });
});

type StoreApp = {
  previewTools: boolean;
  backendFake: boolean;
  notifyFake: boolean;
  canShowSample: boolean;
  turnOnFake: (scene: { teacher: boolean; offline: boolean; owed: boolean }) => void;
  turnOnFakeNotify: (scene: { answer: 'granted' | 'denied'; blocked: boolean; firebase: boolean; online: boolean; on: boolean }) => void;
  setSampleProgress: (on: boolean) => void;
  useBackend: { getState: () => { fake: boolean } };
  useNotify: { getState: () => { fake: boolean; nudge: boolean; news: boolean } };
  useDays: { getState: () => { sample: boolean; entries: unknown[] } };
  usePractice: { getState: () => { sample?: unknown } & Record<string, unknown> };
  useTeacher: { getState: () => { signedIn: boolean } };
  previewOnly: (props: { children: unknown }) => { type: unknown; props: { href?: string } };
  Redirect: unknown;
};

/**
 * Loads the app's modules as the store app: the production variant, on an Android phone. A fresh set
 * of modules is needed for that, which only require() can load.
 */
/* eslint-disable @typescript-eslint/no-require-imports */
function loadStoreApp(): StoreApp {
  let app: StoreApp | undefined;
  jest.isolateModules(() => {
    jest.doMock('expo-constants', () => ({
      __esModule: true,
      default: { expoConfig: { extra: { variant: 'production' } } },
    }));
    // The router, reduced to what these modules use: no address holds a preview tool here.
    const Redirect = function Redirect() {
      return null;
    };
    jest.doMock('expo-router', () => ({
      __esModule: true,
      Redirect,
      useGlobalSearchParams: () => ({ demo: 'streak', backend: 'fake,teacher', notify: 'on', scheme: 'light' }),
      useLocalSearchParams: () => ({}),
      useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
      usePathname: () => '/gallery',
      useFocusEffect: () => {},
      Link: () => null,
      Stack: () => null,
    }));
    // The real database is never reached from a test.
    jest.doMock('@/backend/supabase', () => ({ supabaseDriver: {} }));
    const rn = require('react-native') as typeof import('react-native');
    rn.Platform.OS = 'android';

    const state = require('@/backend/state') as typeof import('@/backend/state');
    const scene = require('@/backend/scene') as typeof import('@/backend/scene');
    const teacher = require('@/backend/teacher') as typeof import('@/backend/teacher');
    const notifyStore = require('@/notifications/store') as typeof import('@/notifications/store');
    const notifyScene = require('@/notifications/scene') as typeof import('@/notifications/scene');
    const demo = require('@/practice/demo') as typeof import('@/practice/demo');
    const days = require('@/day/store') as typeof import('@/day/store');
    const practice = require('@/practice/store') as typeof import('@/practice/store');
    const tools = require('./previewTools') as typeof import('./previewTools');
    const only = require('./PreviewOnly') as typeof import('./PreviewOnly');
    app = {
      previewTools: tools.previewTools,
      backendFake: state.canUseFake,
      notifyFake: notifyStore.canUseFake,
      canShowSample: demo.canShowSample,
      turnOnFake: scene.turnOnFake,
      turnOnFakeNotify: notifyScene.turnOnFakeNotify,
      setSampleProgress: demo.setSampleProgress,
      useBackend: state.useBackend,
      useNotify: notifyStore.useNotify,
      useDays: days.useDays,
      usePractice: practice.usePractice as unknown as StoreApp['usePractice'],
      useTeacher: teacher.useTeacher,
      previewOnly: only.PreviewOnly as unknown as StoreApp['previewOnly'],
      Redirect,
    };
  });
  if (!app) throw new Error('The store app could not be loaded.');
  return app;
}
/* eslint-enable @typescript-eslint/no-require-imports */

describe('the store app (production variant, Android)', () => {
  const app = loadStoreApp();

  it('has no preview tools at all', () => {
    expect(app.previewTools).toBe(false);
    expect(app.backendFake).toBe(false);
    expect(app.notifyFake).toBe(false);
    expect(app.canShowSample).toBe(false);
  });

  it('never switches to the fake backend (?backend=fake,teacher)', () => {
    app.turnOnFake({ teacher: true, offline: false, owed: true });
    expect(app.useBackend.getState().fake).toBe(false);
    expect(app.useTeacher.getState().signedIn).toBe(false);
  });

  it('never switches to the fake phone (?notify=on)', () => {
    app.turnOnFakeNotify({ answer: 'granted', blocked: false, firebase: true, online: true, on: true });
    const notify = app.useNotify.getState();
    expect(notify.fake).toBe(false);
    expect(notify.nudge).toBe(false);
    expect(notify.news).toBe(false);
  });

  it('never shows sample progress (?demo=streak, the gallery switch)', () => {
    const before = JSON.stringify(app.usePractice.getState());
    app.setSampleProgress(true);
    expect(app.useDays.getState().sample).toBe(false);
    expect(app.useDays.getState().entries).toEqual([]);
    expect(JSON.stringify(app.usePractice.getState())).toBe(before);
  });

  it('sends anyone who reaches a preview-only page (the design gallery) to Home', () => {
    // PreviewOnly uses no hook, so it can be called as a plain function here.
    const shown = app.previewOnly({ children: 'the gallery' });
    expect(shown.type).toBe(app.Redirect);
    expect(shown.props.href).toBe('/');
  });
});

/** Every .ts and .tsx file under a folder, tests left out. */
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe('every door goes through the same rule (a source scan)', () => {
  const files = [...sources(join(root, 'app')), ...sources(join(root, 'src'))];
  const gates = /\b(previewTools|canUseFake|canShowSample|canForce)\b/;

  it('reads a preview-only address only behind the rule', () => {
    // The addresses of the preview tools, as the code reads them.
    const reads = /params\.(demo|backend|notify|scheme|show|page|round)\b|\.get\('(demo|backend|notify|scheme)'\)/;
    const readers = files.filter((file) => reads.test(readFileSync(file, 'utf8')));
    expect(readers.length).toBeGreaterThanOrEqual(6); // the scan still finds them
    const ungated = readers.filter((file) => !gates.test(readFileSync(file, 'utf8'))).map((file) => relative(root, file));
    expect(ungated).toEqual([]);
  });

  it('defines each gate from the one rule', () => {
    const defined = (file: string, name: string) =>
      new RegExp(`const ${name}(: boolean)? = previewTools;`).test(readFileSync(join(root, file), 'utf8'));
    expect(defined('src/backend/state.ts', 'canUseFake')).toBe(true);
    expect(defined('src/notifications/store.ts', 'canUseFake')).toBe(true);
    expect(defined('src/practice/demo.ts', 'canShowSample')).toBe(true);
    expect(defined('src/theme/ThemeProvider.tsx', 'canForce')).toBe(true);
  });

  it('wraps the whole design gallery in PreviewOnly', () => {
    const gallery = readFileSync(join(root, 'app', 'gallery.tsx'), 'utf8');
    expect(gallery).toMatch(/export default function GalleryScreen\(\) \{[^}]*return \(\s*<PreviewOnly>\s*<Gallery \/>\s*<\/PreviewOnly>\s*\);\s*\}/);
  });

  it('shows the gallery link only with the preview tools', () => {
    const you = readFileSync(join(root, 'app', 'me', 'index.tsx'), 'utf8');
    expect(you).toMatch(/\{previewTools \? \(\s*<Button[^\n]*routes\.gallery/);
    const linkers = files.filter((file) => readFileSync(file, 'utf8').includes('routes.gallery')).map((file) => relative(root, file));
    expect(linkers).toEqual(['app/me/index.tsx']);
  });
});
