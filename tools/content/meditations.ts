/**
 * Guided sittings in the content check and the content build (docs/phases/phase-8.md, section 1).
 *
 *   content/meditations/<slug>/meditation.yaml
 *
 * Each file is read and checked (shared/content-schema.ts, meditationSource, whose rules of the
 * time are sittingProblems). Its Markdown (`how`, `why.text`) becomes blocks, and each line's
 * "1:30" becomes whole seconds (90). Once every file is read, two more rules that no single file
 * can see: no folder may be called `timer` (the app's own timer in the record of the day), and at
 * most eight sittings published at once (docs/V2.md, "Limits that keep it calm", 2). Every problem
 * is one plain sentence that names the line by its number, because that is what the owner counts.
 */
import { load as loadYaml } from 'js-yaml';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import type { z } from 'zod';

import {
  MAX_PUBLISHED_MEDITATIONS,
  meditationSource,
  secondsOfSitTime,
  SIT_TIMER,
  slugPattern,
  type Block,
  type EvidenceLevel,
  type PartOfDayName,
  type Posture,
} from '../../shared/content-schema';
import { textBlocks } from './journals';
import { describeIssue, type Problem } from './problems';

type Source = z.infer<typeof meditationSource>;

/** A sitting as content.json holds it (the shape the app's reader, `meditation`, takes in). */
export type BuiltMeditation = {
  slug: string;
  title: string;
  summary: string;
  goodFor: string;
  order: number;
  suggest?: PartOfDayName[];
  draft?: true;
  minutes: number;
  posture: Posture;
  how: Block[];
  lines: { at: number; text: string }[];
  why: { level: EvidenceLevel; text: Block[]; sources: string[] };
};

/** One guided sitting, as written and as built. */
export type MeditationItem = {
  slug: string;
  /** The file as printed in messages: content/meditations/<slug>/meditation.yaml */
  shown: string;
  data: Source;
  built: BuiltMeditation;
};

const FILE = 'meditation.yaml';
const exists = (file: string) => stat(file).then(() => true, () => false);

/** The sentence for one zod issue in a sitting: "In line 2: …" for a line, the plain sentence otherwise. */
function sittingSentence(issue: z.core.$ZodIssue, data: unknown): string {
  const [first, index, ...rest] = issue.path;
  if (first === 'lines' && typeof index === 'number') {
    return `In line ${index + 1}: ${describeIssue(issue, data, rest, 'add it')}`;
  }
  return describeIssue(issue, data, issue.path, 'add it to the file');
}

/** The sitting as content.json holds it: its slug, its defaults filled in, its times in seconds, its Markdown as blocks. */
function build(slug: string, data: Source, problems: string[]): BuiltMeditation {
  const what = "a sitting's text";
  return {
    slug,
    title: data.title,
    summary: data.summary,
    goodFor: data.goodFor,
    order: data.order,
    ...(data.suggest ? { suggest: data.suggest } : {}),
    ...(data.draft ? { draft: true as const } : {}),
    // sittingProblems has already refused minutes and times that are not right.
    minutes: data.minutes as number,
    posture: data.posture ?? 'sit',
    how: textBlocks(data.how, 'In "how"', problems, what),
    lines: data.lines.map((line) => ({ at: secondsOfSitTime(line.at) ?? 0, text: line.text })),
    why: { level: data.why.level, text: textBlocks(data.why.text, 'In "text" in "why"', problems, what), sources: data.why.sources },
  };
}

/**
 * Reads every folder of content/meditations/. Problems are added to `problems`; a sitting with a
 * problem is left out of the result.
 */
export async function readMeditations(contentDir: string, shownRoot: string, problems: Problem[]): Promise<MeditationItem[]> {
  const base = path.join(contentDir, 'meditations');
  if (!(await exists(base))) return [];
  const items: MeditationItem[] = [];
  // Every sitting whose lines could be read, published or not: the limit of eight counts them all,
  // even one with a problem of its own, so that fixing that problem never brings a second surprise.
  let published = 0;
  const folders = (await readdir(base, { withFileTypes: true })).sort((a, b) => (a.name < b.name ? -1 : 1));
  for (const folder of folders) {
    if (!folder.isDirectory()) continue;
    const shownDir = `${shownRoot}/meditations/${folder.name}`;
    if (!slugPattern.test(folder.name)) {
      problems.push({
        file: shownDir,
        message: 'The name of this folder may only have lowercase letters, digits and single dashes, like body-scan: rename it.',
      });
      continue;
    }
    if (folder.name === SIT_TIMER) {
      problems.push({
        file: shownDir,
        message: `The name "${SIT_TIMER}" belongs to the app's own quiet timer: give this sitting another name.`,
      });
      continue;
    }
    const file = path.join(base, folder.name, FILE);
    const shown = `${shownDir}/${FILE}`;
    if (!(await exists(file))) {
      problems.push({ file: shownDir, message: `This folder has no ${FILE}: add it, or delete the folder.` });
      continue;
    }

    let raw: unknown;
    try {
      raw = loadYaml(await readFile(file, 'utf8')) ?? {};
    } catch (error) {
      const e = error as { reason?: string; mark?: { line?: number } };
      problems.push({
        file: shown,
        line: e.mark?.line === undefined ? undefined : e.mark.line + 1,
        message: `The lines cannot be read (${e.reason ?? 'a typing mistake'}): check the colons, the quotes and the spaces at the start of the lines.`,
      });
      continue;
    }
    const isDraft = typeof raw === 'object' && raw !== null && (raw as Record<string, unknown>).draft === true;
    if (!isDraft) published += 1;

    const checked = meditationSource.safeParse(raw);
    if (!checked.success) {
      for (const issue of checked.error.issues) problems.push({ file: shown, message: sittingSentence(issue, raw) });
      continue;
    }
    const found: string[] = [];
    const built = build(folder.name, checked.data, found);
    if (found.length > 0) {
      for (const message of found) problems.push({ file: shown, message });
      continue;
    }
    items.push({ slug: folder.name, shown, data: checked.data, built });
  }

  if (published > MAX_PUBLISHED_MEDITATIONS) {
    problems.push({
      file: `${shownRoot}/meditations`,
      message: `${published} guided sittings are published: ${MAX_PUBLISHED_MEDITATIONS} at most, so that choosing stays easy. Add "draft: true" to one, or delete one.`,
    });
  }
  return items;
}
