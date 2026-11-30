/**
 * The guards of Phase 9 ("Watch out for" 5, docs/phases/phase-9.md):
 *   - src/config.ts holds only the two PUBLIC values of Supabase, never a secret key or an
 *     old-style "eyJ…" token (both would give anyone full power over the database);
 *   - only src/backend/ talks to Supabase, so no other file can send anything by accident.
 *     One exception, outside the app: tools/notify/, the "Notify" GitHub Action of Phase 10, which
 *     runs on GitHub with the secret key and never ships inside the app.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const root = join(__dirname, '..', '..');
const configFile = join(root, 'src', 'config.ts');
const backendDir = join(root, 'src', 'backend');
const notifyAction = join(root, 'tools', 'notify');

/** What must never be in the app's settings: a secret key, or a JSON Web Token (the old keys). */
function secretsIn(text: string): string[] {
  const found: string[] = [];
  if (/sb_secret_[A-Za-z0-9_-]{8,}/.test(text)) found.push('a secret key (sb_secret_…)');
  if (/eyJ[A-Za-z0-9_-]{8,}/.test(text)) found.push('a token starting with eyJ (an old anon or service_role key)');
  return found;
}

/** The values written in src/config.ts, read as text (the test must not depend on running it). */
function value(text: string, name: string): string | undefined {
  return new RegExp(`export const ${name}(?:: string)? = '([^']*)'`).exec(text)?.[1];
}

describe('src/config.ts holds only public values', () => {
  const text = readFileSync(configFile, 'utf8');

  it('has no secret key and no eyJ token', () => {
    expect(secretsIn(text)).toEqual([]);
  });

  it('would catch one', () => {
    expect(secretsIn("export const SUPABASE_PUBLISHABLE_KEY = 'sb_secret_0123456789abcdef';")).toHaveLength(1);
    expect(secretsIn("const key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiJ9.x';")).toHaveLength(1);
    expect(secretsIn("export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_abc';")).toEqual([]);
  });

  it('gives both values or neither, each in its expected shape', () => {
    const url = value(text, 'SUPABASE_URL');
    const key = value(text, 'SUPABASE_PUBLISHABLE_KEY');
    expect(url).toBeDefined();
    expect(key).toBeDefined();
    expect(url === '').toBe(key === '');
    if (url) expect(url).toMatch(/^https:\/\/[a-z]{20}\.supabase\.co$/);
    if (key) expect(key).toMatch(/^sb_publishable_[A-Za-z0-9_-]+$/);
  });
});

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return path === backendDir || path === notifyAction || entry.name === '__fixtures__' ? [] : sourceFiles(path);
    return /\.(ts|tsx|js|mjs|cjs)$/.test(entry.name) ? [path] : [];
  });
}

/** True when a file brings in a Supabase library in any way (import, require, import()). */
function usesSupabase(text: string): boolean {
  return /(from|require\(|import\()\s*['"]@supabase\//.test(text) || /import\s+['"]@supabase\//.test(text);
}

describe('only src/backend/ talks to Supabase', () => {
  const files = ['app', 'src', 'tools'].flatMap((dir) => sourceFiles(join(root, dir)));

  it('finds the files to check', () => {
    expect(files.length).toBeGreaterThan(50);
  });

  it('no file outside src/backend imports @supabase/…', () => {
    const offenders = files
      .filter((file) => usesSupabase(readFileSync(file, 'utf8')))
      .map((file) => relative(root, file).split(sep).join('/'));
    expect(offenders).toEqual([]);
  });

  it('would catch an offender', () => {
    expect(usesSupabase("import { createClient } from '@supabase/supabase-js';")).toBe(true);
    expect(usesSupabase("const s = require('@supabase/supabase-js');")).toBe(true);
    expect(usesSupabase("const s = await import('@supabase/postgrest-js');")).toBe(true);
    expect(usesSupabase("import { sendPending } from '@/backend';")).toBe(false);
  });
});
