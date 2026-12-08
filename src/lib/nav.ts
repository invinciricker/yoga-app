/**
 * Where things are in the app, in one place, and a "back" that always leads somewhere.
 */
import { useRouter, type Href } from 'expo-router';
import { useCallback } from 'react';

/** The address of each page. The file app/lesson/[slug].tsx answers to "/lesson/<slug>". */
export const routes = {
  home: '/' as Href,
  practice: '/practice' as Href,
  /** Maria's tips and notes (all of them), and one of them. */
  notes: '/notes' as Href,
  note: (slug: string): Href => ({ pathname: '/notes/[slug]', params: { slug } }),
  /** Maria's page, behind the billboard. */
  maria: '/maria' as Href,
  /** You: the person's own page (settings), and its pages. */
  me: '/me' as Href,
  about: '/me/about' as Href,
  privacy: '/me/privacy' as Href,
  licences: '/me/licences' as Href,
  saved: '/me/saved' as Href,
  history: '/me/history' as Href,
  deleteData: '/me/delete' as Href,
  /**
   * Maria's side (Phase 9): her sign-in, and "How lessons felt". Never under /me/teacher/: these
   * work in the web preview too, where Maria may open them directly.
   */
  teacherSignIn: '/teacher/sign-in' as Href,
  /** The sign-in again, from a form whose send found the sign-in ended: back to the form after it. */
  teacherSignInAgain: { pathname: '/teacher/sign-in', params: { then: 'back' } } as Href,
  teacher: '/teacher' as Href,
  /**
   * Maria posts from her phone (Phase 12): Your posts, and its three forms, each new or filled with
   * a post to change (?slug=). A new tip or note may start as a note (?kind=note).
   */
  teacherPosts: '/teacher/posts' as Href,
  teacherLesson: (slug?: string): Href => ({ pathname: '/teacher/lesson', params: slug ? { slug } : {} }),
  teacherEntry: (params: { slug?: string; kind?: 'tip' | 'note' } = {}): Href => ({ pathname: '/teacher/entry', params }),
  teacherPage: '/teacher/page' as Href,
  /** The three screens of the first launch. */
  welcome: '/welcome' as Href,
  gallery: '/gallery' as Href,
  lesson: (slug: string): Href => ({ pathname: '/lesson/[slug]', params: { slug } }),
  /**
   * A lesson's closing screen ("Well done."), over the lesson. Its own address, not under
   * /lesson/<slug>/: the web export would otherwise hold a folder and a page of the same name.
   */
  lessonDone: (slug: string): Href => ({ pathname: '/lesson-done/[slug]', params: { slug } }),
  /** The tabs of the other areas, for the one hand-off a closing screen may offer. */
  breathe: '/breathe' as Href,
  meditate: '/meditate' as Href,
  journal: '/journal' as Href,
  series: (slug: string): Href => ({ pathname: '/series/[slug]', params: { slug } }),
  /**
   * The Journal (Phase 5). Each page has its own first word, never under /journal/: the web export
   * would otherwise hold both journal.html (the tab) and a folder journal/ (Phase 4's lesson).
   *   /guided/<slug>          a guided journal: its cover, its progress, the pages written
   *   /guided-about/<slug>    "About this journal"
   *   /write?journal=<slug>   today's page of a guided journal; &entry=<id> a page written before
   *   /free-pages             the free pages; /free-page?entry=<id> one of them, or a new one
   */
  guided: (slug: string): Href => ({ pathname: '/guided/[slug]', params: { slug } }),
  guidedAbout: (slug: string): Href => ({ pathname: '/guided-about/[slug]', params: { slug } }),
  write: (journal: string, entry?: string): Href => ({ pathname: '/write', params: entry ? { journal, entry } : { journal } }),
  freePages: '/free-pages' as Href,
  freePage: (params: { entry?: string; prompt?: string } = {}): Href => ({ pathname: '/free-page', params }),
  /**
   * Breathe (Phase 7). Never under /breathe/: the tab is breathe.html in the web export, and a folder
   * breathe/ next to it would break it there (Phase 4's lesson).
   *   /breath/<slug>                    an exercise's page
   *   /breath-why/<slug>                "Why this works"
   *   /breath-play/<slug>?minutes=3     the player, always dark
   *   /breathe-done/<slug>?minutes=3&at=<the session>   its closing screen
   */
  breath: (slug: string): Href => ({ pathname: '/breath/[slug]', params: { slug } }),
  breathWhy: (slug: string): Href => ({ pathname: '/breath-why/[slug]', params: { slug } }),
  breathPlay: (slug: string, minutes: number): Href => ({ pathname: '/breath-play/[slug]', params: { slug, minutes: String(minutes) } }),
  breatheDone: (slug: string, minutes: number, at: string): Href => ({
    pathname: '/breathe-done/[slug]',
    params: { slug, minutes: String(minutes), at },
  }),
  exportJournal: '/me/export' as Href,
  /**
   * Meditate (Phase 8). `ref` is "timer" for the quiet timer, or a sitting's slug. Never under
   * /meditate/: the tab is meditate.html in the web export (Phase 4's lesson).
   *   /sit/<ref>                             the timer's page, or a sitting's
   *   /sit-why/<ref>                         "Why this works"
   *   /sit-play/<ref>?minutes=5              the player, always dark (minutes for the timer only)
   *   /sit-done/<ref>?minutes=5&at=<the session>   its closing screen
   */
  sit: (ref: string): Href => ({ pathname: '/sit/[slug]', params: { slug: ref } }),
  sitWhy: (ref: string): Href => ({ pathname: '/sit-why/[slug]', params: { slug: ref } }),
  sitPlay: (ref: string, minutes?: number): Href => ({
    pathname: '/sit-play/[slug]',
    params: minutes === undefined ? { slug: ref } : { slug: ref, minutes: String(minutes) },
  }),
  sitDone: (ref: string, minutes: number, at: string): Href => ({
    pathname: '/sit-done/[slug]',
    params: { slug: ref, minutes: String(minutes), at },
  }),
};

/**
 * What a back button does: go back, or, when the page was opened directly (a link, the web
 * preview) and there is nothing to go back to, go to the given place instead.
 */
export function useBack(fallback: Href): () => void {
  const router = useRouter();
  return useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace(fallback);
  }, [router, fallback]);
}
