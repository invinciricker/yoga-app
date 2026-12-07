/**
 * Sending a post (Phase 12): through the backend's driver (src/backend/, the only folder that talks
 * to Supabase), then remembering it as "on its way" and asking for the content again a little later,
 * so "Your posts" shows it as soon as GitHub Pages has it.
 */
// From the backend's own files rather than "@/backend", whose index also holds the screens' parts.
import { postToTeacherFunction, signOut } from '@/backend/teacher';
import type { PostOutcome } from '@/backend/types';
import { useContent } from '@/content/store';

import type { PostRequest } from '../../supabase/functions/teacher-post/lib/contract.ts';

import { usePosting, type PendingHow, type PendingWhat } from './pending';

export type SendNote = { what: PendingWhat; how: PendingHow; title: string };

/** Sends one request. On "teachersOnly" this phone signs out of the teacher account. */
export async function send(request: PostRequest, note: SendNote, now = new Date()): Promise<PostOutcome> {
  const outcome = await postToTeacherFunction(request);
  if (outcome === 'offline') return outcome;
  if (outcome.ok) {
    await usePosting.getState().add({ ...note, slug: outcome.slug, at: now.toISOString() });
  } else if (outcome.problem === 'teachersOnly') {
    await signOut();
  }
  return outcome;
}

/** Asks for the content again (Your posts, while something is on its way), then forgets what arrived. */
export async function refreshPosts(): Promise<void> {
  await useContent.getState().refresh();
  await usePosting.getState().tidy(useContent.getState().content);
}
