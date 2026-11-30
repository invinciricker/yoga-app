/**
 * Maria’s totals ("How lessons felt"): pure, tested in backend.test.ts.
 *
 *   sinceOf        which `since` each chip asks the database for
 *   normalizeStats what rpc('reaction_stats') gave, read leniently: counts may arrive as text
 *                  (Postgres bigint), broken rows are left out
 *   totalsView     what the page shows: one card per lesson the content knows, and the answers
 *                  for slugs it does not know summed into one number (never a raw slug)
 *   lastUpdated    "Last updated yesterday, 18:40.", under the last totals seen when offline
 */
import { dayOf } from '@/content/selectors';
import { feelings, type Feeling } from '@/practice/types';
import { strings } from '@/strings';

export type Range = 'all' | 'd30' | 'd7';
/** The chips, in their order on the page: All first. */
export const ranges: readonly Range[] = ['all', 'd30', 'd7'];
export const rangeDays: Record<Exclude<Range, 'all'>, number> = { d30: 30, d7: 7 };

const DAY_MS = 24 * 60 * 60 * 1000;

/** `null` for all time, else the moment 30 or 7 days ago, as the database takes it. */
export function sinceOf(range: Range, now: Date): string | null {
  if (range === 'all') return null;
  return new Date(now.getTime() - rangeDays[range] * DAY_MS).toISOString();
}

export type LessonTotals = {
  slug: string;
  total: number;
  gentle: number;
  right: number;
  much: number;
  feelings: Record<Feeling, number>;
};

/** A count as the database may send it: 3, "3". Anything else is 0. */
function count(value: unknown): number {
  const n = typeof value === 'string' ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
}

/** The rows of rpc('reaction_stats'), in the database's order (most answers first). */
export function normalizeStats(raw: unknown): LessonTotals[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((row): LessonTotals[] => {
    if (typeof row !== 'object' || row === null) return [];
    const r = row as Record<string, unknown>;
    if (typeof r.lesson_slug !== 'string' || r.lesson_slug === '') return [];
    const totals: LessonTotals = {
      slug: r.lesson_slug,
      total: count(r.total),
      gentle: count(r.gentle),
      right: count(r.just_right),
      much: count(r.too_much),
      feelings: { calmer: count(r.calmer), energised: count(r.energised), stronger: count(r.stronger), tired: count(r.tired) },
    };
    return totals.total > 0 ? [totals] : [];
  });
}

/** Saved rows read back from the phone (ywm:teacher:v1): the same shape, checked again. */
export function parseTotals(raw: unknown): LessonTotals[] {
  if (!Array.isArray(raw)) return [];
  return normalizeStats(
    raw.map((r) =>
      typeof r === 'object' && r !== null
        ? {
            lesson_slug: (r as LessonTotals).slug,
            total: (r as LessonTotals).total,
            gentle: (r as LessonTotals).gentle,
            just_right: (r as LessonTotals).right,
            too_much: (r as LessonTotals).much,
            ...(r as LessonTotals).feelings,
          }
        : r,
    ),
  );
}

export type TotalsView = {
  lessons: { title: string; totals: LessonTotals }[];
  /** All the answers for lessons the content no longer has, in one number. */
  unknownAnswers: number;
};

/** What the page shows. `titleOf` gives a lesson's title, or undefined when the content does not have it. */
export function totalsView(rows: readonly LessonTotals[], titleOf: (slug: string) => string | undefined): TotalsView {
  const lessons: TotalsView['lessons'] = [];
  let unknownAnswers = 0;
  for (const totals of rows) {
    const title = titleOf(totals.slug);
    if (title === undefined) unknownAnswers += totals.total;
    else lessons.push({ title, totals });
  }
  return { lessons, unknownAnswers };
}

/** The feelings that were chosen, with their counts, in the fixed order of the closing screen. */
export function chosenFeelings(totals: LessonTotals): { feeling: Feeling; count: number }[] {
  return feelings.filter((f) => totals.feelings[f] > 0).map((f) => ({ feeling: f, count: totals.feelings[f] }));
}

const pad = (n: number) => String(n).padStart(2, '0');

/** "Last updated today, 08:15." / "…yesterday, 18:40." / "…27 November, 18:40." (local time). */
export function lastUpdated(at: Date, now: Date): string {
  const day = dayOf(at);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const word =
    day === dayOf(now)
      ? strings.teacher.today
      : day === dayOf(yesterday)
        ? strings.teacher.yesterday
        : `${at.getDate()} ${strings.common.months[at.getMonth()]}`;
  return strings.teacher.lastUpdated(word, `${pad(at.getHours())}:${pad(at.getMinutes())}`);
}
