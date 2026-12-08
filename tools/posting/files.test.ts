/**
 * The pure parts of Maria's posting (Phase 12): her text as Markdown, the names of new posts, the
 * date, the YAML head of a file, and the photo checks. The Markdown is read back with the content
 * build's own reader (tools/content/markdown.ts): whatever she types, the check never refuses it.
 */
import sharp from 'sharp';

import {
  base64FromBytes,
  bytesFromBase64,
  dayIn,
  jpegInfo,
  markdownFromText,
  readFrontmatter,
  slugFromTitle,
  stripJpeg,
  writeFrontmatter,
} from '../../supabase/functions/teacher-post/lib/files';
import { markdownToBlocks } from '../content/markdown';

/** The words of the blocks, as the app would show them. */
function wordsOf(markdown: string): { problems: unknown[]; text: string } {
  const { blocks, problems } = markdownToBlocks(markdown);
  const text = blocks
    .map((b) => {
      if (b.type === 'paragraph' || b.type === 'quote') return b.spans.map((s) => s.text).join('');
      if (b.type === 'list') return b.items.map((i) => `* ${i.map((s) => s.text).join('')}`).join('\n');
      if (b.type === 'heading') return `# ${b.text}`;
      return `[${b.type}]`;
    })
    .join('\n\n');
  return { problems, text };
}

describe('markdownFromText', () => {
  const tricky = [
    'Plain words.',
    '# Not a heading\n## Not either',
    '> not a quote',
    '1. not a list\n2) nor this',
    '---\n***\n___',
    'Underlined?\n===',
    'Some `code` and ```fences```\n~~~\ncode\n~~~',
    '    indented code\n\tand a tab',
    '<b>bold</b> <script>alert(1)</script> <!-- comment -->',
    '![a picture](photo.jpg) and [a link](https://example.com) and <https://example.com>',
    '| a | b |\n|---|---|\n| 1 | 2 |',
    '*stars* _underscores_ **strong** __strong__ ~strike~',
    'Ampersands & entities: &amp; &copy; &#169;',
    'Back\\slash at the end \\',
    '[ref]: https://example.com',
    'Emoji 🧘‍♀️✨ and accents: Ünïcødé, Kiswahili: asante sana',
  ];

  it.each(tricky)('is always accepted and shows the words as typed: %j', (input) => {
    const { problems, text } = wordsOf(markdownFromText(input));
    expect(problems).toEqual([]);
    // Every visible character survives (line breaks aside).
    const visible = (s: string) => s.replace(/\s+/g, '');
    expect(visible(text)).toBe(visible(input.replace(/^[\t ]+/gm, '')));
  });

  it('keeps paragraphs and line breaks', () => {
    const md = markdownFromText('First line\nsecond line\n\n\nNew paragraph');
    const { blocks } = markdownToBlocks(md);
    expect(blocks).toEqual([
      { type: 'paragraph', spans: [{ text: 'First line\nsecond line' }] },
      { type: 'paragraph', spans: [{ text: 'New paragraph' }] },
    ]);
  });

  it('turns a paragraph of dashes or dots into a list', () => {
    const { blocks, problems } = markdownToBlocks(markdownFromText('Bring:\n\n- a mat\n• a *cushion*\n– water'));
    expect(problems).toEqual([]);
    expect(blocks[1]).toEqual({
      type: 'list',
      ordered: false,
      items: [[{ text: 'a mat' }], [{ text: 'a *cushion*' }], [{ text: 'water' }]],
    });
  });

  it('leaves out empty text and invisible characters', () => {
    expect(markdownFromText('  \n\n \t ')).toBe('');
    expect(markdownFromText('a​b﻿')).toBe('ab');
  });
});

describe('slugFromTitle', () => {
  it('makes a folder name from the title', () => {
    expect(slugFromTitle('Morning flow for stiff backs', new Set())).toBe('morning-flow-for-stiff-backs');
    expect(slugFromTitle('  Yoga à la plage — été !  ', new Set())).toBe('yoga-a-la-plage-ete');
    expect(slugFromTitle("Maria's 10-minute reset", new Set())).toBe('maria-s-10-minute-reset');
  });
  it('never reuses a name, and never takes "timer"', () => {
    expect(slugFromTitle('Morning flow', new Set(['morning-flow']))).toBe('morning-flow-2');
    expect(slugFromTitle('Morning flow', new Set(['morning-flow', 'morning-flow-2']))).toBe('morning-flow-3');
    expect(slugFromTitle('Timer', new Set(), 'sitting')).toBe('sitting');
  });
  it('has a name even for a title with no latin letters', () => {
    expect(slugFromTitle('🧘‍♀️🌙', new Set(), 'lesson')).toBe('lesson');
    expect(slugFromTitle('🧘‍♀️🌙', new Set(['lesson']), 'lesson')).toBe('lesson-2');
  });
  it('stays short, cut between words', () => {
    const slug = slugFromTitle('A very long title that goes on and on about the hips and the back and more', new Set());
    expect(slug.length).toBeLessThanOrEqual(50);
    expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(slug).toBe('a-very-long-title-that-goes-on-and-on-about-the');
  });
});

describe('dayIn', () => {
  it('gives the date in the time zone', () => {
    // 22:30 in Paris on 6 Dec is already 7 Dec in Nairobi (00:30).
    const late = new Date('2026-12-06T21:30:00Z');
    expect(dayIn('Africa/Nairobi', late)).toBe('2026-12-07');
    expect(dayIn('Europe/Paris', late)).toBe('2026-12-06');
  });
});

describe('frontmatter', () => {
  it('writes what the content reader reads back, dates and times as text', () => {
    const file = writeFrontmatter(
      { title: 'Yes: no', published: '2026-12-07', start: '18:30', at: '1:30', n: undefined, x: null, list: ['a'], obj: { a: 1, b: null } },
      'Body text',
    );
    expect(file).toMatch(/^---\n[\s\S]*\n---\n\nBody text\n$/);
    expect(readFrontmatter(file)).toEqual({
      data: { title: 'Yes: no', published: '2026-12-07', start: '18:30', at: '1:30', list: ['a'], obj: { a: 1 } },
      body: 'Body text\n',
    });
  });
  it('reads a file written by hand, comments and all', () => {
    const parsed = readFrontmatter('---\nsample: true   # example\ntitle: A\n---\n\nText\n');
    expect(parsed?.data).toEqual({ sample: true, title: 'A' });
    expect(parsed?.body).toBe('Text\n');
  });
  it('says so when a file has no head', () => {
    expect(readFrontmatter('Just text')).toBeUndefined();
    expect(readFrontmatter('---\ntitle: [unclosed\n---\n')).toBeUndefined();
    expect(readFrontmatter('---\n- a list\n---\n')).toBeUndefined();
  });
});

describe('photos', () => {
  async function phonePhoto(width: number, height: number): Promise<Uint8Array> {
    const jpeg = await sharp({ create: { width, height, channels: 3, background: '#a86' } })
      .jpeg({ quality: 80 })
      .withExif({ IFD0: { Make: 'PhoneMaker', Model: 'Phone 9' }, IFD3: { GPSLatitudeRef: 'S', GPSLongitudeRef: 'E' } })
      .toBuffer();
    return new Uint8Array(jpeg);
  }

  it('reads the size of a JPEG', async () => {
    expect(jpegInfo(await phonePhoto(1600, 900))).toEqual({ width: 1600, height: 900 });
    expect(jpegInfo(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBeUndefined();
  });

  it('removes the hidden details and keeps the picture', async () => {
    const photo = await phonePhoto(800, 600);
    const has = (bytes: Uint8Array, word: string) => Buffer.from(bytes).includes(Buffer.from(word));
    expect(has(photo, 'Exif')).toBe(true);
    expect(has(photo, 'PhoneMaker')).toBe(true);
    const clean = stripJpeg(photo)!;
    expect(has(clean, 'Exif')).toBe(false);
    expect(has(clean, 'PhoneMaker')).toBe(false);
    const meta = await sharp(Buffer.from(clean)).metadata();
    expect(meta.exif).toBeUndefined();
    expect([meta.width, meta.height]).toEqual([800, 600]);
  });

  it('refuses what it cannot read to the end', async () => {
    const photo = await phonePhoto(100, 100);
    expect(stripJpeg(photo.subarray(0, 40))).toBeUndefined();
    expect(stripJpeg(new Uint8Array([1, 2, 3, 4, 5]))).toBeUndefined();
  });

  it('turns base64 into bytes and back', () => {
    const bytes = new Uint8Array([0, 1, 2, 250, 255]);
    expect(bytesFromBase64(base64FromBytes(bytes))).toEqual(bytes);
    expect(bytesFromBase64(`data:image/jpeg;base64,${base64FromBytes(bytes)}`)).toEqual(bytes);
    expect(bytesFromBase64('not base64!')).toBeUndefined();
  });
});
