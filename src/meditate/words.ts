/**
 * Which sitting to offer, and the words of a sitting (docs/phases/phase-8.md, sections 2 to 5).
 * Pure functions, tested in words.test.ts.
 */
import { SIT_TIMER, type Block, type EvidenceLevel, type Meditation } from '../../shared/content-schema';

import type { DayEntry } from '@/day/record';
import { partOfDay } from '@/lib/greeting';
import { strings } from '@/strings';

/** What Meditate offers: the quiet timer (the app's own), or a guided sitting (content). */
export type SitChoice = { kind: 'timer' } | { kind: 'sitting'; sitting: Meditation };

/** By `order`, then by slug. */
export function sittingsByOrder(sittings: readonly Meditation[]): Meditation[] {
  return [...sittings].sort((a, b) => (a.order !== b.order ? a.order - b.order : a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
}

/**
 * The one thing to offer now (the Meditate tab's suggestion and Today's card): the first sitting
 * by order whose `suggest` holds the part of the day (morning before 12, afternoon to 17, evening
 * after), else the quiet timer. Never nothing: the timer needs no content. Drafts are offered only
 * where the content holds them (the preview app's file).
 */
export function sitNow(sittings: readonly Meditation[], date: Date): SitChoice {
  const part = partOfDay(date);
  const sitting = sittingsByOrder(sittings).find((s) => s.suggest.includes(part));
  return sitting ? { kind: 'sitting', sitting } : { kind: 'timer' };
}

/** Was anything sat on this day? */
export function satOn(entries: readonly DayEntry[], day: string): boolean {
  return entries.some((e) => e.kind === 'sit' && e.day === day);
}

/** The address name of a choice: "timer", or the sitting's slug. */
export function refOf(choice: SitChoice): string {
  return choice.kind === 'timer' ? SIT_TIMER : choice.sitting.slug;
}

/** What a page or the player is about: the timer for `timer`, the sitting of that slug, or nothing (gone). */
export function choiceOf(ref: string | undefined, sittings: readonly Meditation[]): SitChoice | undefined {
  if (ref === SIT_TIMER) return { kind: 'timer' };
  const sitting = sittings.find((s) => s.slug === ref);
  return sitting ? { kind: 'sitting', sitting } : undefined;
}

/** "A quiet timer", or the sitting's title. */
export function titleOf(choice: SitChoice): string {
  return choice.kind === 'timer' ? strings.meditate.timer.title : choice.sitting.title;
}

/** The line on Today's card and the tab's suggestion: the sitting's summary, or the timer's. */
export function summaryOf(choice: SitChoice): string {
  return choice.kind === 'timer' ? strings.meditate.timer.summary : choice.sitting.summary;
}

/** The first words of the player, under "Settle in". */
export function settleLine(choice: SitChoice): string {
  const words = strings.meditate.settleLine;
  if (choice.kind === 'timer') return words.timer;
  return choice.sitting.posture === 'lie' ? words.lie : words.sit;
}

/** The closing screen's line: "5 minutes of sitting", "8 minutes of Kindness". */
export function closingLine(choice: SitChoice, minutes: number): string {
  return choice.kind === 'timer' ? strings.meditate.closingTimer(minutes) : strings.meditate.closingSitting(minutes, choice.sitting.title);
}

/** Plain paragraphs as blocks, so the app's own words look exactly like a sitting's. */
const paragraphs = (texts: readonly string[]): Block[] => texts.map((text) => ({ type: 'paragraph', spans: [{ text }] }));

/** "How to sit": the timer's three paragraphs, or the sitting's `how`. */
export function howOf(choice: SitChoice): Block[] {
  return choice.kind === 'timer' ? paragraphs(strings.meditate.howToSitText) : choice.sitting.how;
}

/** "Why this works": the timer's (the app's own words, promising evidence), or the sitting's. */
export function whyOf(choice: SitChoice): { level?: EvidenceLevel; text: Block[]; sources: readonly string[] } {
  if (choice.kind === 'timer') {
    return { level: 'promising', text: paragraphs(strings.meditate.timerWhy), sources: strings.meditate.timerSources };
  }
  return choice.sitting.why;
}
