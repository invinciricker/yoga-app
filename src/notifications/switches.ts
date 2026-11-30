/**
 * Today's card and the two switches of You → Notifications (Phase 10).
 */
import { newsOff, newsOn } from './news';
import { replanNudges } from './nudges';
import { askPermission } from './permission';
import type { NudgeTime } from './plan';
import { newsOffered, useNotify } from './store';

export type CardAnswer = 'done' | 'blocked' | 'later';

/**
 * Today's card. Either answer is remembered for good. "Yes, please": the permission, then the
 * nudge at its time (19:00 at first), and news from the teacher when it can be offered.
 */
export async function answerCard(yes: boolean): Promise<CardAnswer> {
  useNotify.getState().change({ answered: true });
  if (!yes) return 'later';
  if ((await askPermission()) !== 'granted') return 'blocked';
  useNotify.getState().change({ nudge: true });
  void replanNudges();
  // News needs the network: the card does not wait for it.
  if (newsOffered()) void newsOn();
  return 'done';
}

/** You → Daily nudge. Refused by the phone: the switch stays off ("blocked"). */
export async function setNudge(on: boolean): Promise<'on' | 'off' | 'blocked'> {
  if (on && (await askPermission()) !== 'granted') return 'blocked';
  useNotify.getState().change({ nudge: on });
  await replanNudges();
  return on ? 'on' : 'off';
}

/** You → Time: all seven move. */
export async function setNudgeTime(time: NudgeTime): Promise<void> {
  useNotify.getState().change({ time });
  await replanNudges();
}

/** You → New from {teacher}. Refused: stays off ("blocked"); no Firebase in this build: "noFirebase". */
export async function setNews(on: boolean): Promise<'on' | 'off' | 'blocked' | 'noFirebase'> {
  if (!on) {
    await newsOff();
    return 'off';
  }
  if ((await askPermission()) !== 'granted') return 'blocked';
  return newsOn();
}
