/**
 * The guard of Phase 10 (docs/phases/phase-10.md, section 1): src/notifications/ is the only folder
 * that imports expo-notifications, so nothing else can ask, plan or register by accident. Inside it,
 * only device.ts does (its web twin never does).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const root = join(__dirname, '..', '..');
const here = join(root, 'src', 'notifications');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__fixtures__' ? [] : sourceFiles(path);
    return /\.(ts|tsx|js|mjs|cjs)$/.test(entry.name) ? [path] : [];
  });
}

/** True when a file brings in expo-notifications in any way (import, require, import()). */
function usesNotifications(text: string): boolean {
  return /(from|require\(|import\()\s*['"]expo-notifications['"/]/.test(text) || /import\s+['"]expo-notifications['"/]/.test(text);
}

const shown = (file: string) => relative(root, file).split(sep).join('/');

describe('only src/notifications/ imports expo-notifications', () => {
  const files = ['app', 'src', 'tools'].flatMap((dir) => sourceFiles(join(root, dir)));

  it('finds the files to check', () => {
    expect(files.length).toBeGreaterThan(50);
  });

  it('no file outside it does', () => {
    const offenders = files.filter((f) => !f.startsWith(here + sep) && usesNotifications(readFileSync(f, 'utf8'))).map(shown);
    expect(offenders).toEqual([]);
  });

  it('inside it, only device.ts (never its web twin, never a test)', () => {
    const users = files.filter((f) => f.startsWith(here + sep) && !f.endsWith('.test.ts') && usesNotifications(readFileSync(f, 'utf8'))).map(shown);
    expect(users).toEqual(['src/notifications/device.ts']);
  });

  it('would catch an offender', () => {
    expect(usesNotifications("import * as Notifications from 'expo-notifications';")).toBe(true);
    expect(usesNotifications("const n = require('expo-notifications');")).toBe(true);
    expect(usesNotifications("const n = await import('expo-notifications');")).toBe(true);
    expect(usesNotifications("import { tryNudge } from '@/notifications';")).toBe(false);
  });
});
