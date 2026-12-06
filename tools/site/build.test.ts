/**
 * The small website: privacy.html is made from the same text as the app's privacy page,
 * delete-my-data.html from docs/legal/delete-my-data.md (Phase 11), no placeholder ever reaches a
 * person, and no page of the site loads anything from another site (fonts included).
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { readSite } from '../content/read';
import { DELETE_FILE, makeLegalPage } from '../legal/build';
import { blocksToHtml, deleteDataPage, escapeHtml, leftPlaceholders, privacyPage } from './build';

const ROOT = path.join(__dirname, '..', '..');

/** Everything a page LOADS (stylesheets, scripts, pictures, fonts), not the links a reader may follow. */
function loadedAddresses(html: string): string[] {
  const tags = html.match(/<(link|script|img|iframe|source)\b[^>]*>/gi) ?? [];
  const css = html.match(/url\(([^)]+)\)/gi) ?? [];
  return [...tags, ...css].filter((tag) => /(https?:)?\/\//i.test(tag));
}

describe('privacy.html', () => {
  const site = { appName: 'Yoga with Maria', teacherFirstName: 'Maria' };

  it('fills the names, and says "(not set yet)" for what is missing', () => {
    const html = privacyPage(site);
    expect(html).toContain('<h1>Privacy</h1>');
    expect(html).toContain('Yoga with Maria is a free app');
    expect(html).toContain('published by (not set yet)');
    expect(html).not.toMatch(/\{(appName|teacher|contactEmail|publisher|updated)\}/);
  });

  it('uses the publisher and the address once they are in site.yaml', () => {
    const html = privacyPage({ ...site, publisher: 'Maria Example', contactEmail: 'hello@example.com' });
    expect(html).toContain('published by Maria Example');
    expect(html).toContain('Questions: hello@example.com');
  });

  it('loads nothing from another site', () => {
    expect(loadedAddresses(privacyPage(site))).toEqual([]);
  });
});

describe('delete-my-data.html', () => {
  const site = { appName: 'Yoga with Maria', teacherFirstName: 'Maria', publisher: 'Maria Example', contactEmail: 'hello@example.com' };

  it('is "Deleting your data", with the names filled in and the date written out', async () => {
    const page = await makeLegalPage(DELETE_FILE);
    const html = deleteDataPage(page, site);
    expect(html).toContain('<h1>Deleting your data</h1>');
    expect(html).toContain('<title>Deleting your data · Yoga with Maria</title>');
    expect(html).toContain('Open Yoga with Maria, then <strong>You → Delete my data → Delete</strong>.');
    expect(html).toContain('Write to hello@example.com. Yoga with Maria is published by Maria Example.');
    expect(html).toMatch(/Last updated: \d{1,2} [A-Z][a-z]+ \d{4}/);
    expect(leftPlaceholders(html)).toEqual([]);
  });

  it('loads nothing from another site', async () => {
    expect(loadedAddresses(deleteDataPage(await makeLegalPage(DELETE_FILE), site))).toEqual([]);
  });
});

describe('no placeholder ever reaches a person', () => {
  it('content/site.yaml names the publisher and the contact email', async () => {
    const { site, problems } = await readSite(path.join(ROOT, 'content'));
    expect(problems).toEqual([]);
    expect(site?.publisher?.trim()).toBeTruthy();
    expect(site?.contactEmail?.trim()).toMatch(/^[^@\s]+@[^@\s]+\.[^@\s]+$/);
  });

  it('both pages, made with content/site.yaml, have no {…} and no "(not set yet)" left', async () => {
    const { site } = await readSite(path.join(ROOT, 'content'));
    if (!site) throw new Error('content/site.yaml cannot be read.');
    for (const html of [privacyPage(site), deleteDataPage(await makeLegalPage(DELETE_FILE), site)]) {
      expect(leftPlaceholders(html)).toEqual([]);
      expect(html).not.toContain('(not set yet)');
    }
  });

  it('finds a placeholder, and not the braces of a style rule', () => {
    expect(leftPlaceholders('<style>p { margin: 0 }</style><p>By {publisher}, {contactEmail}.</p>')).toEqual(['{publisher}', '{contactEmail}']);
  });
});

describe('the pages in site/', () => {
  it.each(['index.html', 'fonts.css'])('%s loads nothing from another site', async (file) => {
    const text = await readFile(path.join(__dirname, '..', '..', 'site', file), 'utf8');
    expect(loadedAddresses(text)).toEqual([]);
  });

  it('the home page links to the privacy page and to "Deleting your data"', async () => {
    const text = await readFile(path.join(__dirname, '..', '..', 'site', 'index.html'), 'utf8');
    expect(text).toContain('href="privacy.html"');
    expect(text).toContain('href="delete-my-data.html"');
  });
});

describe("the video player's page (Phase 11)", () => {
  /** A constant of src/config.ts, read as text (the file imports the app's own modules). */
  async function configValue(name: string): Promise<string> {
    const text = await readFile(path.join(ROOT, 'src', 'config.ts'), 'utf8');
    const found = new RegExp(`export const ${name}(?:: string)? = '([^']+)'`).exec(text);
    if (!found) throw new Error(`src/config.ts has no ${name}.`);
    return found[1];
  }

  it('is in site/, at the address the app gives the player, on the same website as the content', async () => {
    const page = await configValue('PLAYER_PAGE');
    const content = await configValue('CONTENT_BASE');
    const website = content.replace(/content\/v1\/$/, '');
    expect(page.startsWith(website)).toBe(true);
    const file = path.join(ROOT, 'site', ...page.slice(website.length).split('/'));
    const html = await readFile(file, 'utf8');
    // The library's page: it reads the player's settings from ?data= and loads YouTube's player.
    expect(html).toContain('searchParams.get("data")');
    expect(html).toContain('https://www.youtube.com/iframe_api');
    expect(html).toContain('MIT License');
  });

  it('keeps the MIT licence notice of the library next to it', async () => {
    const licence = await readFile(path.join(ROOT, 'site', 'player', 'LICENSE.txt'), 'utf8');
    expect(licence).toContain('MIT License');
    expect(licence).toContain('Copyright (c) 2020 Ananthu Kanive');
  });

  it("is the page the phone's player opens", async () => {
    const player = await readFile(path.join(ROOT, 'src', 'ui', 'VideoPlayer.tsx'), 'utf8');
    expect(player).toContain('baseUrlOverride={PLAYER_PAGE}');
  });
});

describe('blocksToHtml', () => {
  it('writes headings, styled words, links and lists, safely', () => {
    expect(
      blocksToHtml([
        { type: 'heading', level: 2, text: 'A & B' },
        { type: 'paragraph', spans: [{ text: 'Plain <b> ' }, { text: 'bold', bold: true }, { text: ' and ' }, { text: 'a link', href: 'https://example.com/?a=1&b="2"' }] },
        { type: 'list', ordered: true, items: [[{ text: 'one', italic: true }]] },
      ]),
    ).toBe(
      [
        '<h2>A &amp; B</h2>',
        '<p>Plain &lt;b&gt; <strong>bold</strong> and <a href="https://example.com/?a=1&amp;b=&quot;2&quot;">a link</a></p>',
        '<ol><li><em>one</em></li></ol>',
      ].join('\n    '),
    );
  });

  it('escapes what could break the page', () => {
    expect(escapeHtml(`<a href="x">&</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;');
  });
});
