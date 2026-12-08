/**
 * Sending a post (Phase 12), on the fake backend: a teacher's post is accepted and remembered as on
 * its way; no connection sends nothing and remembers nothing; "teachers only" signs this phone out.
 * The real driver is replaced, so a test fails if anything would reach the real server.
 */
import { FAKE_PASSWORD, FAKE_TEACHER, fakeWorld, resetFake } from '@/backend/fake';
import { useBackend } from '@/backend/state';
import { signIn, useTeacher } from '@/backend/teacher';
import { useContent } from '@/content/store';
import { testContent } from '@/content/testContent';

import type { PostRequest } from '../../supabase/functions/teacher-post/lib/contract.ts';

import { usePosting } from './pending';
import { send } from './send';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
// The real server is never reached from a test.
jest.mock('@/backend/supabase', () => ({
  supabaseDriver: new Proxy({}, { get: () => { throw new Error('the real backend was asked'); } }),
}));

const lesson: PostRequest = {
  action: 'lesson',
  fields: { title: 'Hip opener', summary: 'Twenty slow minutes.', level: 'gentle', minutes: 20, focus: ['hips'], youtube: null, props: [], flow: [], note: null, notify: true },
  text: 'Find a quiet corner.',
  photo: { do: 'none' },
};
const note = { what: 'lesson', how: 'new', title: 'Hip opener' } as const;
const NOW = new Date('2026-12-07T09:00:00.000Z');

beforeEach(async () => {
  resetFake();
  useContent.setState({ content: testContent, status: 'ready', started: true });
  useBackend.setState({ fake: true, started: true, deletionOwed: false, deleting: false });
  useTeacher.setState({ started: true, signedIn: false, seen: {} });
  await usePosting.getState().clear();
});

it('a teacher’s post is accepted, with its new name, and shown as on its way', async () => {
  expect(await signIn(FAKE_TEACHER, FAKE_PASSWORD)).toBe('ok');
  const outcome = await send(lesson, note, NOW);
  expect(outcome).toEqual({ ok: true, slug: 'hip-opener', commit: 'fake-1' });
  expect(fakeWorld.posts).toEqual([lesson]);
  expect(usePosting.getState().pending).toEqual([{ what: 'lesson', how: 'new', title: 'Hip opener', slug: 'hip-opener', at: NOW.toISOString() }]);
});

it('no connection: nothing is sent and nothing is on its way', async () => {
  expect(await signIn(FAKE_TEACHER, FAKE_PASSWORD)).toBe('ok');
  fakeWorld.online = false;
  expect(await send(lesson, note, NOW)).toBe('offline');
  expect(fakeWorld.posts).toEqual([]);
  expect(usePosting.getState().pending).toEqual([]);
});

it('"teachers only": nothing is posted, and this phone signs out of the teacher account', async () => {
  expect(await signIn(FAKE_TEACHER, FAKE_PASSWORD)).toBe('ok');
  fakeWorld.teachers.delete(FAKE_TEACHER); // the owner took the account off the list
  expect(await send(lesson, note, NOW)).toEqual({ ok: false, problem: 'teachersOnly' });
  expect(fakeWorld.posts).toEqual([]);
  expect(useTeacher.getState().signedIn).toBe(false);
});
