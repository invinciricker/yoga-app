/**
 * The scene of the fake backend, from ?backend=fake,… in the address (Life.tsx). Kept apart from
 * Life.tsx so the tests can use it without the router.
 */
import { useContent } from '@/content/store';

import { FAKE_TEACHER, fakeWorld, inventedRows, resetFake, statsOf } from './fake';
import { canUseFake, useBackend } from './state';
import { useTeacher } from './teacher';
import { normalizeStats } from './totals';

export type FakeScene = { teacher: boolean; offline: boolean; owed: boolean };

/** Reads ?backend=… : undefined unless it starts with "fake". Pure. */
export function fakeScene(value: string | undefined): FakeScene | undefined {
  const words = (value ?? '').split(',').map((w) => w.trim());
  if (words[0] !== 'fake') return undefined;
  return { teacher: words.includes('teacher'), offline: words.includes('offline'), owed: words.includes('owed') };
}

/** The time the fake's "last totals seen" carry: yesterday at 18:40. */
export function seenYesterday(now: Date): Date {
  const at = new Date(now);
  at.setDate(at.getDate() - 1);
  at.setHours(18, 40, 0, 0);
  return at;
}

/** Switches to the fake backend, in memory, with the scene asked for. Never in the public app. */
export function turnOnFake(scene: FakeScene, now = new Date()): void {
  if (!canUseFake) return;
  resetFake();
  fakeWorld.online = !scene.offline;
  if (scene.teacher) fakeWorld.teacher = FAKE_TEACHER;
  if (scene.owed) fakeWorld.student = 'anonymous-0';
  useBackend.setState({ fake: true, answersSince: now.toISOString(), deletionOwed: scene.owed });
  const slugs = useContent.getState().content.lessons.map((l) => l.slug);
  const rows = normalizeStats(statsOf(inventedRows(slugs, now), null));
  useTeacher.setState({
    signedIn: scene.teacher,
    seen: scene.teacher ? { all: { rows, at: seenYesterday(now).toISOString() } } : {},
  });
}
