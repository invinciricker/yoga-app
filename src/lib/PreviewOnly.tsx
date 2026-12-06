/**
 * A page that only the preview app and the web preview may show (Phase 11): the design gallery.
 * In the store app its address still exists (a link from outside could name it), so the page sends
 * the person to Home instead. The rule is previewTools (previewTools.ts); previewTools.test.ts proves
 * it for the store app.
 */
import { Redirect } from 'expo-router';
import type { ReactNode } from 'react';

import { routes } from './nav';
import { previewTools } from './previewTools';

export function PreviewOnly({ children }: { children: ReactNode }) {
  if (!previewTools) return <Redirect href={routes.home} />;
  return <>{children}</>;
}
