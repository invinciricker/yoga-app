/**
 * Writing content files for Maria's posts (Phase 12): the pure parts, with no network.
 *
 *   markdownFromText   what Maria typed → Markdown that the content check always accepts
 *   slugFromTitle      a new post's permanent folder name
 *   dayIn              today's date where the students live
 *   readFrontmatter / writeFrontmatter   a content file's YAML head and its text
 *   jpegInfo / stripJpeg                 checks a photo and removes its hidden details (GPS…)
 *
 * Runs in Node (the tests) and in Deno (the server function): only js-yaml is imported, the same
 * version the content build reads with (tools/content/read.ts), so what is written here is read
 * back exactly.
 */
import { dump, load } from 'js-yaml';

// ------------------------------------------------------------------ text → Markdown
/**
 * Characters that mean something in Markdown wherever they are. Each one gets a backslash, so it
 * shows as itself: Maria's words are words, never formatting, HTML, a picture or code.
 */
const INLINE_SPECIAL = /[\\`*_[\]<>|&~]/g;

/** One line of a paragraph, made safe. */
function escapeLine(raw: string): string {
  // Leading spaces would make code (4 or more) and tabs are spaces: start every line at the margin.
  let line = raw.replace(/\t/g, ' ').trim();
  line = line.replace(INLINE_SPECIAL, (c) => `\\${c}`);
  // What only means something at the start of a line: a heading (#), a quote (>, done above), a
  // list (-, +, *, "1." or "1)"), a rule or an underline (---, ===).
  line = line.replace(/^([#+=-])/, '\\$1');
  line = line.replace(/^(\d+)([.)])/, '$1\\$2');
  return line;
}

/** A line Maria started as a point of a list: "- ", "• ", "* ", "+ " or "– ". */
const BULLET = /^\s*[-\u2022*+\u2013]\s+/;

/**
 * Maria's text as Markdown the content check accepts, whatever she typed:
 *   - an empty line starts a new paragraph;
 *   - a line break inside a paragraph stays a line break;
 *   - a paragraph whose every line starts with "- " or "• " becomes a list;
 *   - every other character shows as itself (no bold, links, headings, HTML or pictures).
 */
export function markdownFromText(text: string): string {
  const paragraphs = text
    .replace(/\r\n?/g, '\n')
    .replace(/[\u2028\u2029]/g, '\n')
    // Invisible characters a keyboard may slip in (except the joiners inside emoji).
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f\u00ad\u200b\u2060\ufeff]/g, '')
    .split(/\n\s*\n/)
    .map((p) => p.split('\n').filter((l) => l.trim() !== ''))
    .filter((lines) => lines.length > 0);

  return paragraphs
    .map((lines) => {
      if (lines.every((l) => BULLET.test(l))) {
        return lines.map((l) => `- ${escapeLine(l.replace(BULLET, ''))}`).join('\n');
      }
      // A backslash at the end of a line is a line break that stays one.
      return lines.map(escapeLine).join('\\\n');
    })
    .join('\n\n');
}

// ------------------------------------------------------------------ names and dates
/**
 * A new post's folder name, from its title: "Morning flow for stiff backs" → "morning-flow-for-stiff-backs".
 * Accents are dropped, anything else becomes a dash, at most 50 characters (cut between words).
 * `taken` holds the names already used in that folder: a second "morning-flow" is "morning-flow-2".
 */
export function slugFromTitle(title: string, taken: ReadonlySet<string>, fallback = 'post'): string {
  let base = title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (base.length > 50) base = base.slice(0, 51).replace(/-[^-]*$/, '') || base.slice(0, 50);
  base = base.replace(/-+$/g, '');
  if (base === '' || base === 'timer') base = fallback;
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) {
    const next = `${base}-${n}`;
    if (!taken.has(next)) return next;
  }
}

/** Today's date in a time zone, "2026-12-07". The students live in Kenya (docs/V2.md, 30 Nov). */
export function dayIn(timeZone: string, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

// ------------------------------------------------------------------ frontmatter
export type Frontmatter = Record<string, unknown>;

/**
 * A content file read back: its YAML head and its text. Undefined when the file does not start
 * with a head the way docs/CONTENT.md writes it.
 */
export function readFrontmatter(file: string): { data: Frontmatter; body: string } | undefined {
  const match = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)([\s\S]*)$/.exec(file.replace(/^\ufeff/, ''));
  if (!match) return undefined;
  let data: unknown;
  try {
    data = load(match[1] ?? '');
  } catch {
    return undefined;
  }
  if (data === null || data === undefined) data = {};
  if (typeof data !== 'object' || Array.isArray(data)) return undefined;
  return { data: data as Frontmatter, body: (match[2] ?? '').replace(/^\s*\n/, '') };
}

/** A value without its undefined or null fields, at every depth (lists keep their items). */
function prune(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(prune);
  if (value === null || typeof value !== 'object') return value;
  const out: Frontmatter = {};
  for (const [key, inner] of Object.entries(value as Frontmatter)) {
    if (inner === undefined || inner === null) continue;
    out[key] = prune(inner);
  }
  return out;
}

/** A content file from its head and its text. Fields that are undefined or null are left out. */
export function writeFrontmatter(data: Frontmatter, body: string, comment?: string): string {
  const head = dump(prune(data), { lineWidth: -1, noRefs: true });
  const top = comment ? `# ${comment}\n` : '';
  const text = body.trim();
  return `---\n${top}${head}---\n${text === '' ? '' : `\n${text}\n`}`;
}

// ------------------------------------------------------------------ photos
/** base64 → bytes, in Node and in Deno alike. Undefined when it is not base64. */
export function bytesFromBase64(data: string): Uint8Array | undefined {
  const clean = data.replace(/^data:[^,]*,/, '').replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean) || clean.length % 4 !== 0) return undefined;
  try {
    const binary = atob(clean);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  } catch {
    return undefined;
  }
}

/** bytes → base64. */
export function base64FromBytes(bytes: Uint8Array): string {
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) binary += String.fromCharCode(...bytes.subarray(i, i + step));
  return btoa(binary);
}

/** The width and height written in a JPEG, or undefined when the bytes are not a JPEG. */
export function jpegInfo(bytes: Uint8Array): { width: number; height: number } | undefined {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return undefined;
  let i = 2;
  while (i + 4 <= bytes.length) {
    if (bytes[i] !== 0xff) return undefined;
    const marker = bytes[i + 1] ?? 0;
    if (marker === 0xff) {
      i += 1; // padding
      continue;
    }
    if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      i += 2;
      continue;
    }
    const length = ((bytes[i + 2] ?? 0) << 8) | (bytes[i + 3] ?? 0);
    if (length < 2) return undefined;
    // Start of frame (baseline, extended, progressive, lossless…), not DHT (C4), JPG (C8) or DAC (CC).
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      if (i + 9 > bytes.length) return undefined;
      const height = ((bytes[i + 5] ?? 0) << 8) | (bytes[i + 6] ?? 0);
      const width = ((bytes[i + 7] ?? 0) << 8) | (bytes[i + 8] ?? 0);
      return width > 0 && height > 0 ? { width, height } : undefined;
    }
    if (marker === 0xda || marker === 0xd9) return undefined; // image data before any frame size
    i += 2 + length;
  }
  return undefined;
}

/**
 * The same JPEG without its hidden details: the EXIF block (a phone writes the GPS position, the
 * time and the phone's model there), XMP, comments and other application blocks. Only the JFIF
 * header (APP0) and the Adobe colour marker (APP14) stay. The picture itself is untouched.
 * The repository is public: a photo's position must never be published (docs/CONTENT.md).
 * Undefined when the file cannot be read to its picture data: such a photo is refused.
 */
export function stripJpeg(bytes: Uint8Array): Uint8Array | undefined {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return undefined;
  const keep: Uint8Array[] = [bytes.subarray(0, 2)];
  let i = 2;
  let scan = false; // reached the picture data
  while (i + 4 <= bytes.length) {
    if (bytes[i] !== 0xff) return undefined;
    const marker = bytes[i + 1] ?? 0;
    if (marker === 0xda) {
      keep.push(bytes.subarray(i)); // the picture data, to the end
      scan = true;
      break;
    }
    const length = ((bytes[i + 2] ?? 0) << 8) | (bytes[i + 3] ?? 0);
    const end = i + 2 + length;
    if (length < 2 || end > bytes.length) return undefined;
    const app = marker >= 0xe1 && marker <= 0xef && marker !== 0xee; // APP1–APP15 except APP14
    const comment = marker === 0xfe;
    if (!app && !comment) keep.push(bytes.subarray(i, end));
    i = end;
  }
  if (!scan) return undefined; // never reached the picture: not a photo we can publish
  const total = keep.reduce((n, part) => n + part.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const part of keep) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}
