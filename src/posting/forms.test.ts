/**
 * The teacher's forms (Phase 12): what a form starts as, what it finds to fix, and the request it
 * sends, which must always pass the server's contract (supabase/functions/teacher-post/lib/contract.ts).
 */
import type { Block } from '../../shared/content-schema';

import { testContent } from '@/content/testContent';

import { postRequest } from '../../supabase/functions/teacher-post/lib/contract.ts';

import {
  cleanAt,
  cleanClock,
  cleanInstagram,
  cleanPhone,
  cleanUrl,
  entryFormFrom,
  entryProblems,
  entryRequest,
  lessonFormFrom,
  lessonProblems,
  lessonRequest,
  newEntryForm,
  newLessonForm,
  pageFormFrom,
  pageProblems,
  pageRequest,
  propsFrom,
  textFromBlocks,
  type LessonForm,
} from './forms';

const picture = { variants: [{ w: 800, path: 'media/a-800.webp' }], w: 800, h: 600, blurhash: 'LKO2?U%2Tw=w', alt: 'A mat by a window' };

/** A new lesson with everything a lesson needs. */
const filledLesson = (more: Partial<LessonForm> = {}): LessonForm => ({
  ...newLessonForm(),
  title: '  Hip opener ',
  summary: 'Twenty slow minutes for tight hips.',
  level: 'gentle',
  minutes: '20',
  focus: ['hips'],
  ...more,
});

describe('the text of a post', () => {
  it('reads the blocks back as plain words: headings, paragraphs and lists, no pictures', () => {
    const blocks: Block[] = [
      { type: 'heading', level: 2, text: 'Before you start' },
      { type: 'paragraph', spans: [{ text: 'Find a ' }, { text: 'quiet', bold: true }, { text: ' corner.' }] },
      { type: 'list', ordered: false, items: [[{ text: 'Mat' }], [{ text: 'Blanket' }]] },
      { type: 'image', image: picture },
      { type: 'quote', spans: [{ text: 'Slow is a speed too.' }] },
    ];
    expect(textFromBlocks(blocks)).toBe('Before you start\n\nFind a quiet corner.\n\n- Mat\n- Blanket\n\nSlow is a speed too.');
  });
});

describe('small cleanings of what is typed', () => {
  it('phone numbers lose their spaces and dashes, and keep their country code', () => {
    expect(cleanPhone(' +254 712-345 678 ')).toBe('+254712345678');
    expect(cleanPhone('0712 345678')).toBe('0712 345678'); // no country code: left for the check to point out
  });
  it('an Instagram name loses its @ and its address', () => {
    expect(cleanInstagram('@maria.yoga')).toBe('maria.yoga');
    expect(cleanInstagram('https://www.instagram.com/maria.yoga/?hl=en')).toBe('maria.yoga');
  });
  it('a website gets its https', () => {
    expect(cleanUrl('www.example.com')).toBe('https://www.example.com');
    expect(cleanUrl('http://example.com')).toBe('http://example.com');
    expect(cleanUrl('not a site')).toBe('not a site');
  });
  it('a class time takes its two digits and its colon', () => {
    expect(cleanClock('6:30')).toBe('06:30');
    expect(cleanClock('18.30')).toBe('18:30');
    expect(cleanClock('18h30')).toBe('18:30');
    expect(cleanClock(' 7 ')).toBe('7'); // not a time: left for the check
  });
  it('a time in the video takes colons', () => {
    expect(cleanAt(' 3.45 ')).toBe('3:45');
    expect(cleanAt('1,02,30')).toBe('1:02:30');
  });
  it('what people need is separated by commas or lines', () => {
    expect(propsFrom('Mat,  blanket,\ntwo blocks, ')).toEqual(['Mat', 'blanket', 'two blocks']);
    expect(propsFrom('  ')).toEqual([]);
  });
});

describe('a lesson', () => {
  it('a new form has everything to fill, and sends nothing', () => {
    const problems = lessonProblems(newLessonForm());
    expect(Object.keys(problems).sort()).toEqual(['focus', 'level', 'minutes', 'summary', 'title']);
    expect(lessonRequest(newLessonForm())).toBeUndefined();
  });

  it('a filled new lesson: the request the server takes, cleaned, asking to tell students', () => {
    const request = lessonRequest(
      filledLesson({
        link: 'https://youtu.be/dQw4w9WgXcQ?si=abc',
        props: 'Mat, blanket',
        flow: [
          { at: '0.00', name: 'Arrive', note: '' },
          { at: '', name: '', note: '' }, // an empty row is left out
          { at: '3:45', name: 'Low lunge', note: 'Each side' },
        ],
        note: '  Go slowly.  ',
        text: 'Find a quiet corner.',
      }),
    );
    expect(request).toEqual({
      action: 'lesson',
      fields: {
        title: 'Hip opener',
        summary: 'Twenty slow minutes for tight hips.',
        level: 'gentle',
        minutes: 20,
        focus: ['hips'],
        youtube: 'dQw4w9WgXcQ',
        props: ['Mat', 'blanket'],
        flow: [
          { at: '0:00', name: 'Arrive', note: null },
          { at: '3:45', name: 'Low lunge', note: 'Each side' },
        ],
        note: 'Go slowly.',
        notify: true,
      },
      text: 'Find a quiet corner.',
      photo: { do: 'none' },
    });
    expect(postRequest.safeParse(request).success).toBe(true);
  });

  it('points at each field that needs a look, by its place in the flow', () => {
    const problems = lessonProblems(
      filledLesson({
        minutes: '0',
        focus: [],
        link: 'https://example.com/video',
        props: 'One, two, three, four, five, six, seven',
        flow: [
          { at: '', name: '', note: '' },
          { at: 'soon', name: '', note: 'A note without a pose' },
        ],
      }),
    );
    expect(problems).toEqual({
      minutes: { why: 'minutes' },
      focus: { why: 'focus' },
      link: { why: 'youtube' },
      props: { why: 'props' },
      'flow.1.name': { why: 'required' },
      'flow.1.at': { why: 'time' },
    });
  });

  it('a photo needs its description', () => {
    const jpeg = '/9j/4AAQSkZJRgABAQAAAQABAAD'; // the start of a JPEG, as base64
    const form = filledLesson({ photo: { state: 'picked', uri: 'file:///a.jpg', jpeg, width: 1600, height: 900, alt: ' ' } });
    expect(lessonProblems(form)).toEqual({ photoAlt: { why: 'alt' } });
    const request = lessonRequest({ ...form, photo: { ...form.photo, alt: 'Maria on her mat' } as LessonForm['photo'] });
    expect(request && 'photo' in request ? request.photo : undefined).toEqual({ do: 'new', jpeg, alt: 'Maria on her mat' });
  });

  it('a lesson changed: its name, no announcement, and its text only when the text changed', () => {
    const lesson = testContent.lessons[0]!;
    const form = lessonFormFrom({ ...lesson, cover: picture });
    expect(form.slug).toBe(lesson.slug);
    expect(form.notify).toBe(false);
    expect(form.photo).toEqual({ state: 'kept', image: picture, alt: picture.alt, altBefore: picture.alt });

    const same = lessonRequest({ ...form, title: 'A new title' });
    expect(same).toMatchObject({ action: 'lesson', slug: lesson.slug, photo: { do: 'keep' } });
    expect(same && 'text' in same).toBe(false);
    expect(same && 'fields' in same && 'notify' in same.fields).toBe(false);

    const changed = lessonRequest({ ...form, text: `${form.text}\n\nOne more line.`, photo: { ...form.photo, alt: 'A new description' } as LessonForm['photo'] });
    expect(changed).toMatchObject({ text: `${form.text}\n\nOne more line.`, photo: { do: 'keep', alt: 'A new description' } });
    expect(postRequest.safeParse(changed).success).toBe(true);
  });
});

describe('a tip or a note', () => {
  it('a new note tells students by default, a new tip does not; both need their text', () => {
    expect(newEntryForm('note').notify).toBe(true);
    expect(newEntryForm('tip').notify).toBe(false);
    expect(Object.keys(entryProblems(newEntryForm())).sort()).toEqual(['summary', 'text', 'title']);
  });

  it('a new tip: the request the server takes', () => {
    const request = entryRequest({ ...newEntryForm('tip'), title: 'Soften the jaw', summary: 'Check your jaw.', text: 'Let the teeth part.', quote: '' });
    expect(request).toEqual({
      action: 'entry',
      fields: { kind: 'tip', title: 'Soften the jaw', summary: 'Check your jaw.', quote: null, notify: false },
      text: 'Let the teeth part.',
      photo: { do: 'none' },
    });
    expect(postRequest.safeParse(request).success).toBe(true);
  });

  it('a note changed keeps its name and its sentence for Home', () => {
    const entry = testContent.journal.find((e) => e.slug === 'slow')!;
    const form = entryFormFrom(entry);
    expect(form).toMatchObject({ slug: 'slow', kind: 'note', quote: 'Slow is a speed too.', notify: false });
    // Its text is empty in the test content, so the form asks for one before it can be sent.
    expect(entryProblems(form)).toEqual({ text: { why: 'required' } });
    const request = entryRequest({ ...form, text: 'Nothing to prove.' });
    expect(request).toMatchObject({ action: 'entry', slug: 'slow', fields: { kind: 'note', quote: 'Slow is a speed too.' } });
    expect(postRequest.safeParse(request).success).toBe(true);
  });
});

describe('her page', () => {
  const studio = {
    ...testContent.studio,
    tagline: 'Hatha yoga · Nairobi',
    benefits: [{ icon: 'moon', title: 'Sleep', text: 'Deeper sleep.' }, { icon: 'unknown', title: 'Calm', text: 'A calmer mind.' }],
    classes: [{ day: 'tue' as const, start: '18:30', end: '19:45', name: 'Gentle Hatha', level: 'All levels' }],
    location: { name: 'The studio', address: 'Ngong Road, Nairobi' },
    contact: { whatsapp: '+254712345678' },
  };

  it('fills the form from the page, a picture it does not know becoming the leaf', () => {
    const form = pageFormFrom(studio, 'Maria');
    expect(form).toMatchObject({ name: 'Maria', tagline: 'Hatha yoga · Nairobi', placeName: 'The studio', whatsapp: '+254712345678' });
    expect(form.benefits.map((b) => b.icon)).toEqual(['moon', 'leaf']);
    expect(form.classes).toEqual([{ day: 'tue', start: '18:30', end: '19:45', name: 'Gentle Hatha', level: 'All levels' }]);
  });

  it('the request the server takes, with times, numbers, names and links cleaned', () => {
    const form = pageFormFrom(studio, 'Maria');
    const request = pageRequest({
      ...form,
      classes: [{ day: 'sat', start: '9.00', end: '', name: 'Morning flow', level: '' }],
      mapsUrl: 'maps.app.goo.gl/abc',
      phone: '+254 712 345 678',
      instagram: '@maria.yoga',
      website: 'www.example.com',
    });
    expect(request).toMatchObject({
      action: 'page',
      fields: {
        classes: [{ day: 'sat', start: '09:00', end: null, name: 'Morning flow', level: null }],
        location: { name: 'The studio', address: 'Ngong Road, Nairobi', mapsUrl: 'https://maps.app.goo.gl/abc' },
        contact: { whatsapp: '+254712345678', phone: '+254712345678', instagram: 'maria.yoga', email: null, website: 'https://www.example.com' },
      },
      photo: { do: 'none' },
    });
    // The words about her were not touched: they are not sent.
    expect(request && 'text' in request).toBe(false);
    expect(postRequest.safeParse(request).success).toBe(true);
  });

  it('points at what needs a look', () => {
    const form = pageFormFrom(studio, 'Maria');
    const problems = pageProblems({
      ...form,
      name: ' ',
      classes: [{ day: 'mon', start: '25:00', end: 'later', name: '', level: '' }],
      placeName: '',
      whatsapp: '0712345678',
      email: 'maria@',
    });
    expect(problems).toEqual({
      name: { why: 'required' },
      'classes.0.start': { why: 'clock' },
      'classes.0.end': { why: 'clock' },
      'classes.0.name': { why: 'required' },
      placeName: { why: 'required' },
      whatsapp: { why: 'phone' },
      email: { why: 'email' },
    });
  });

  it('no place at all is fine: it is sent as none', () => {
    const form = pageFormFrom({ ...studio, location: undefined }, 'Maria');
    expect(pageProblems(form)).toEqual({});
    expect(pageRequest(form)).toMatchObject({ fields: { location: null } });
  });
});
