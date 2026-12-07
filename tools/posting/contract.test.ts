/**
 * The posting contract (supabase/functions/teacher-post/lib/contract.ts) must say what the content
 * format says (shared/content-schema.ts): the same lists, and limits no looser than the schema's.
 */
import { benefitIcons, focusAreas, levels, lessonSource, journalSource, studioSource, weekdays } from '../../shared/content-schema';
import { BENEFIT_ICONS, FOCUS, LEVELS, LIMITS, WEEKDAYS, postRequest, postResult, youtubeId } from '../../supabase/functions/teacher-post/lib/contract';

describe('the contract and the content format', () => {
  it('use the same lists', () => {
    expect([...LEVELS]).toEqual([...levels]);
    expect([...FOCUS]).toEqual([...focusAreas]);
    expect([...WEEKDAYS]).toEqual([...weekdays]);
    expect([...BENEFIT_ICONS]).toEqual([...benefitIcons]);
  });

  it('never allow longer than the format', () => {
    const lesson = lessonSource.safeParse({
      title: 'x'.repeat(LIMITS.title), summary: 'x'.repeat(LIMITS.summary), published: '2026-12-07', level: 'gentle',
      minutes: LIMITS.minutes, focus: FOCUS.slice(0, LIMITS.focus), props: Array(LIMITS.props).fill('x'.repeat(LIMITS.prop)),
      flow: Array(LIMITS.flow).fill({ name: 'x'.repeat(LIMITS.flowName), note: 'x'.repeat(LIMITS.flowNote) }),
      note: 'x'.repeat(LIMITS.note), cover: 'cover.jpg', coverAlt: 'x'.repeat(LIMITS.alt),
    });
    expect(lesson.success).toBe(true);
    expect(lessonSource.safeParse({ title: 'x'.repeat(LIMITS.title + 1), summary: 's', published: '2026-12-07', level: 'gentle', minutes: 1, focus: ['hips'] }).success).toBe(false);
    expect(journalSource.safeParse({ kind: 'tip', title: 't', summary: 's', published: '2026-12-07', quote: 'x'.repeat(LIMITS.quote) }).success).toBe(true);
    expect(
      studioSource.safeParse({
        name: 'x'.repeat(LIMITS.name), tagline: 'x'.repeat(LIMITS.tagline), pricing: 'x'.repeat(LIMITS.pricing),
        benefits: Array(LIMITS.benefits).fill({ icon: 'sun', title: 'x'.repeat(LIMITS.benefitTitle), text: 'x'.repeat(LIMITS.benefitText) }),
        classes: Array(LIMITS.classes).fill({ day: 'mon', start: '18:30', name: 'x'.repeat(LIMITS.className), level: 'x'.repeat(LIMITS.classLevel) }),
        location: { name: 'x'.repeat(LIMITS.placeName), address: 'x'.repeat(LIMITS.address) },
      }).success,
    ).toBe(true);
  });
});

describe('youtubeId', () => {
  it.each([
    ['dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['https://youtu.be/dQw4w9WgXcQ?si=AbCdEf123', 'dQw4w9WgXcQ'],
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s', 'dQw4w9WgXcQ'],
    ['https://m.youtube.com/watch?feature=share&v=dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['youtube.com/shorts/dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['https://www.youtube.com/live/dQw4w9WgXcQ?si=x', 'dQw4w9WgXcQ'],
    ['https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['  https://youtu.be/dQw4w9WgXcQ  ', 'dQw4w9WgXcQ'],
  ])('finds the video in %s', (link, id) => {
    expect(youtubeId(link)).toBe(id);
  });

  it.each(['', 'hello', 'https://vimeo.com/123456', 'https://youtube.com/watch?v=short', 'https://www.youtube.com/@maria.yoga', 'https://youtu.be/'])(
    'finds none in %j',
    (link) => {
      expect(youtubeId(link)).toBeUndefined();
    },
  );
});

describe('requests and answers', () => {
  it('reads an unknown problem as a GitHub problem (a newer server, an older app)', () => {
    expect(postResult.parse({ ok: false, problem: 'somethingNew' })).toEqual({ ok: false, problem: 'github' });
  });
  it('refuses an action it does not know', () => {
    expect(postRequest.safeParse({ action: 'series' }).success).toBe(false);
  });
});
