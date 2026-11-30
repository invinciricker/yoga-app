/**
 * Sending the answers to "How did that feel?" (an outbox). The answer is kept on the phone first
 * (src/practice/), then sent here when it can be. The screen never waits for this, and nothing here
 * ever shows an error.
 *
 * When: 3 seconds after an answer is chosen on the closing screen (a feeling chosen meanwhile
 * travels with it; each new choice starts the 3 seconds again), when that screen closes, and each
 * time the app comes to the foreground, launch included (Life.tsx).
 *
 * What: the person's OWN answers (never the sample ones) not yet sent, whose lesson is in the
 * content, and given since `answersSince` (state.ts). One by one, as an upsert of
 * { lesson_slug, difficulty, feeling } on (user_id, lesson_slug); the database fills user_id from
 * the session. `feeling: null` is sent explicitly, or a feeling taken back would stay there.
 *
 * Nothing at all while: answers are not sent (no backend, the web preview), sample progress shows,
 * or a deletion is owed. One round at a time; a call during a round asks for one more round after
 * it, so an answer changed while a send was on its way is sent again afterwards.
 */
import { useContent } from '@/content/store';
import { usePractice } from '@/practice/store';
import type { Reaction } from '@/practice/types';

import { driver } from './driver';
import { ensureStudent } from './identity';
import { sendsAnswers, useBackend } from './state';

/** How long the closing screen waits after a choice, so a feeling chosen next travels with it. */
export const SEND_AFTER_MS = 3000;

/** The answers waiting to be sent, oldest first. Pure. */
export function pendingAnswers(
  reactions: Readonly<Record<string, Reaction>>,
  lessonSlugs: ReadonlySet<string>,
  answersSince: string,
): { slug: string; reaction: Reaction }[] {
  const since = Date.parse(answersSince);
  return Object.entries(reactions)
    .filter(([slug, r]) => !r.sent && lessonSlugs.has(slug) && Date.parse(r.at) >= since)
    .sort(([, a], [, b]) => Date.parse(a.at) - Date.parse(b.at))
    .map(([slug, reaction]) => ({ slug, reaction }));
}

/** Is sending paused right now? (No backend, the web, sample progress, a deletion owed, not read yet.) */
function paused(): boolean {
  const backend = useBackend.getState();
  const practice = usePractice.getState();
  return !sendsAnswers() || !backend.started || !backend.answersSince || backend.deletionOwed || !practice.started || practice.sample;
}

/** One round. Answers false when it stopped for want of a connection (the rest waits for next time). */
async function round(): Promise<boolean> {
  if (paused()) return true;
  const since = useBackend.getState().answersSince ?? '';
  const slugs = new Set(useContent.getState().content.lessons.map((l) => l.slug));
  const pending = pendingAnswers(usePractice.getState().reactions, slugs, since);
  if (pending.length === 0) return true;

  // The first answer to send makes the anonymous identity (never before).
  if ((await ensureStudent()) !== 'ok') return false;

  for (const { slug } of pending) {
    if (paused()) return true; // "Delete my data", or sample progress, while this round ran
    // The answer as it is now: changed meanwhile, its newest words go; cleared, nothing goes.
    const reaction = usePractice.getState().reactions[slug];
    if (!reaction || reaction.sent) continue;
    const outcome = await driver().student.upsertReaction({
      lesson_slug: slug,
      difficulty: reaction.difficulty,
      feeling: reaction.feeling ?? null,
    });
    if (outcome === 'offline') return false;
    // Sent, or refused by the database's rules (never retried, so nothing loops). Marked only if
    // it did not change while on its way: otherwise the new words go in the next round.
    usePractice.getState().markSent(slug, reaction);
  }
  return true;
}

let running: Promise<void> | null = null;
let again = false;

/** Sends what is waiting. Safe to call at any time and as often as wanted. */
export function sendPending(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      let reached = true;
      do {
        again = false;
        reached = await round();
      } while (again && reached);
    } catch {
      // Never an error on screen: what was not sent waits for next time.
    } finally {
      running = null;
      again = false;
    }
  })();
  return running;
}

/** Waits for a round on its way, if any (deletion.ts: a send on its way lands before a deletion). */
export async function sendSettled(): Promise<void> {
  while (running) await running;
}

let timer: ReturnType<typeof setTimeout> | undefined;

/** The closing screen, after a choice: send in 3 seconds (a new choice starts the 3 seconds again). */
export function sendSoon(): void {
  if (timer !== undefined) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = undefined;
    void sendPending();
  }, SEND_AFTER_MS);
}

/** The closing screen closes: send now what was waiting for the 3 seconds. */
export function sendNow(): void {
  if (timer !== undefined) {
    clearTimeout(timer);
    timer = undefined;
  }
  void sendPending();
}
