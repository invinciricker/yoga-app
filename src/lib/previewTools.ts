/**
 * The preview's tools, in one rule (Phase 11): the design gallery, sample progress (?demo=streak
 * and the gallery's switch), the fake backend (?backend=fake,…), the fake phone (?notify=…), a
 * forced theme (?scheme=), a player frozen at a moment (&show=) and a journal page opened directly
 * (&page=, &round=). They exist in the preview app and in the web preview, so the owner and the
 * builder can look at screens. The store app has none of them: the release check
 * (npm run release:check) runs previewTools.test.ts, which proves it for the production variant.
 */
import { Platform } from 'react-native';

import { variant, type Variant } from './variant';

/** True where the preview's tools may be used. Pure, so it can be tested for every case. */
export function previewToolsFor(which: Variant, os: string): boolean {
  return which === 'preview' || os === 'web';
}

/** This app: the preview app and the web preview, yes; the store app, never. */
export const previewTools: boolean = previewToolsFor(variant, Platform.OS);
