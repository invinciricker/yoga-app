/**
 * What is on its way (Phase 12): read back leniently, shown until the content shows it (or for a
 * while, for a change of words), never longer than two hours, and forgotten at sign-out.
 */
import { testContent } from '@/content/testContent';

import { arrived, CHANGE_SHOWN_MS, parsePending, PENDING_AT_MOST_MS, settle, usePosting, type Pending } from './pending';

// The phone's storage, in memory.
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const T0 = new Date('2026-12-07T09:00:00.000Z');
const at = (ms: number) => new Date(T0.getTime() + ms);
const sent = (p: Omit<Pending, 'at'>, ms = 0): Pending => ({ ...p, at: at(ms).toISOString() });

describe('reading back', () => {
  it('keeps what it can read and leaves out the rest', () => {
    const good = sent({ what: 'lesson', how: 'new', slug: 'hip-opener', title: 'Hip opener' });
    expect(parsePending([good, { what: 'video', how: 'new', title: 'x', at: T0.toISOString() }, { what: 'page', how: 'change', title: 1 }, 'nonsense', null])).toEqual([good]);
    expect(parsePending({ not: 'a list' })).toEqual([]);
  });
});

describe('has it arrived?', () => {
  const lesson = testContent.lessons[0]!;
  it('a new post: once the content has it', () => {
    expect(arrived(sent({ what: 'lesson', how: 'new', slug: lesson.slug, title: lesson.title }), testContent)).toBe(true);
    expect(arrived(sent({ what: 'lesson', how: 'new', slug: 'not-yet', title: 'Not yet' }), testContent)).toBe(false);
  });
  it('a post taken away: once the content no longer has it', () => {
    expect(arrived(sent({ what: 'entry', how: 'delete', slug: 'jaw', title: 'Soften the jaw' }), testContent)).toBe(false);
    expect(arrived(sent({ what: 'entry', how: 'delete', slug: 'gone', title: 'Gone' }), testContent)).toBe(true);
  });
  it('a draft published: once it is no longer a draft', () => {
    const box = testContent.breath!.find((b) => b.slug === 'box')!;
    const approve = sent({ what: 'breath', how: 'approve', slug: 'box', title: 'Box' });
    expect(arrived(approve, { ...testContent, breath: [{ ...box, draft: true }] })).toBe(false);
    expect(arrived(approve, { ...testContent, breath: [{ ...box, draft: false }] })).toBe(true);
  });
  it('a change of words: the content cannot tell', () => {
    expect(arrived(sent({ what: 'lesson', how: 'change', slug: lesson.slug, title: lesson.title }), testContent)).toBe(false);
  });
});

describe('what stays on its way', () => {
  const lesson = testContent.lessons[0]!;
  it('a change shows for a quarter of an hour; a new post until it arrives, two hours at most', () => {
    const change = sent({ what: 'lesson', how: 'change', slug: lesson.slug, title: lesson.title });
    const page = sent({ what: 'page', how: 'change', title: 'Maria' });
    const coming = sent({ what: 'lesson', how: 'new', slug: 'not-yet', title: 'Not yet' });
    const here = sent({ what: 'lesson', how: 'new', slug: lesson.slug, title: lesson.title });
    expect(settle([change, page, coming, here], testContent, at(CHANGE_SHOWN_MS - 1))).toEqual([change, page, coming]);
    expect(settle([change, page, coming], testContent, at(CHANGE_SHOWN_MS + 1))).toEqual([coming]);
    expect(settle([coming], testContent, at(PENDING_AT_MOST_MS + 1))).toEqual([]);
  });
});

describe('the store', () => {
  beforeEach(async () => {
    await usePosting.getState().clear();
  });

  it('a newer change to the same post replaces the older one; it is kept on the phone', async () => {
    const first = sent({ what: 'lesson', how: 'new', slug: 'hip-opener', title: 'Hip opener' });
    const other = sent({ what: 'entry', how: 'new', slug: 'jaw-2', title: 'Jaw' }, 1000);
    const again = sent({ what: 'lesson', how: 'change', slug: 'hip-opener', title: 'Hip opener, slower' }, 2000);
    await usePosting.getState().add(first);
    await usePosting.getState().add(other);
    await usePosting.getState().add(again);
    expect(usePosting.getState().pending).toEqual([again, other]);

    // Read again from the phone, as at the next launch.
    usePosting.setState({ pending: [], started: false });
    await usePosting.getState().start();
    expect(usePosting.getState().pending).toEqual([again, other]);
  });

  it('says what the last send did, and forgets everything at sign-out', async () => {
    await usePosting.getState().add(sent({ what: 'lesson', how: 'new', slug: 'hip-opener', title: 'Hip opener' }));
    usePosting.getState().say('new');
    expect(usePosting.getState().done).toBe('new');
    await usePosting.getState().clear();
    expect(usePosting.getState()).toMatchObject({ pending: [], done: undefined });
  });

  it('tidy forgets what has arrived', async () => {
    const lesson = testContent.lessons[0]!;
    await usePosting.getState().add(sent({ what: 'lesson', how: 'new', slug: lesson.slug, title: lesson.title }));
    await usePosting.getState().tidy(testContent, at(1000));
    expect(usePosting.getState().pending).toEqual([]);
  });
});
