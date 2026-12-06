/**
 * Public settings of the app, in one place.
 *
 * Nothing here is secret: this repository is public and so are these addresses.
 */
import { variant } from '@/lib/variant';

/**
 * Where the app downloads Maria's content from (GitHub Pages, built from content/ by the
 * "Pages" workflow).
 *
 * THIS ADDRESS IS PERMANENT ONCE THE APP IS IN THE STORE: it is inside every installed copy,
 * and people keep old versions for months. Never rename the repository or the GitHub account
 * after the release. The "v1" belongs to the format (shared/content-schema.ts): a breaking
 * change would be published next to it as v2, while v1 keeps being built.
 */
export const CONTENT_BASE = 'https://invinciricker.github.io/yoga-app/content/v1/';

/** The preview app (and the web preview) also shows drafts; the public app never does. */
export const CONTENT_FILE = variant === 'preview' ? 'preview.json' : 'content.json';

/** The full address of the file the app downloads. */
export const CONTENT_URL = CONTENT_BASE + CONTENT_FILE;

/**
 * The small page that holds YouTube's player inside the app (Phase 11): a copy of the page of
 * react-native-youtube-iframe 2.4.1, served from our own website (site/player/), so that the
 * privacy page's "GitHub Pages" is ours and not the library author's. The phone's player passes it
 * to the library as baseUrlOverride (src/ui/VideoPlayer.tsx). The web preview has its own player.
 *
 * PERMANENT ONCE THE APP IS IN THE STORE, like CONTENT_BASE: never move or delete
 * site/player/iframe_v2.html, or videos stop playing in the versions people already have.
 */
export const PLAYER_PAGE = 'https://invinciricker.github.io/yoga-app/player/iframe_v2.html';

/** How long the app waits for the download before it keeps working from its saved copy. */
export const CONTENT_TIMEOUT_MS = 6000;

/**
 * The small Supabase database where the answers to "How did that feel?" go, without a name, and
 * where Maria reads their totals (Phase 9, src/backend/). Both values are PUBLIC BY DESIGN: the
 * address and the "publishable" key are inside every installed app, and the database's own rules
 * (supabase/migrations/) decide what anyone may do with them.
 *
 * NEVER put a secret key here ("sb_secret_…"), an old-style key (a long token starting with "eyJ"),
 * or the database password: src/backend/config.test.ts fails if this file ever holds one.
 *
 * Both empty: every online feature is hidden and the app behaves exactly as before Phase 9.
 */
export const SUPABASE_URL: string = 'https://dcmtloxhhlfddjigaemt.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY: string = 'sb_publishable_Bn5x-m0ZbtC7sIL0896hEQ_K440rZBp';

/**
 * Which areas are built. A tab whose area is false is hidden in the public app; the preview app
 * shows a quiet placeholder instead ("This room is being built."). Each later phase turns its area
 * to true: Breathe in Phase 7, Meditate in Phase 8, Journal in Phase 5.
 */
export type BuildingArea = 'breathe' | 'meditate' | 'journal';
export const areas: Record<BuildingArea, boolean> = { breathe: true, meditate: true, journal: true };
