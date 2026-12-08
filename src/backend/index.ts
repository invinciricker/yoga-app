/**
 * The backend (Phase 9): the only folder that talks to Supabase. Screens import from "@/backend".
 *
 *   state.ts      enabled / sendsAnswers, answersSince and a deletion owed (ywm:backend:v1)
 *   supabase.ts   the real driver: two sessions kept apart (student, teacher)
 *   fake.ts       the same driver in memory (tests, the gallery, ?backend=fake)
 *   identity.ts   ensureStudent(): the anonymous identity, made at the first answer to send
 *   answers.ts    sendPending(): the outbox of answers
 *   deletion.ts   "Delete my data" online, now or owed
 *   tokens.ts     registerPushToken(): this phone's notification address (Phase 10)
 *   teacher.ts    Maria's sign-in and her totals (ywm:teacher:v1), and her posts (Phase 12)
 *   totals.ts     the totals, read and shaped for the page (pure)
 *   Life.tsx      launch and foreground; ?backend=fake
 * docs/TECH.md ("Things worth knowing (Phase 9)") tells the whole story.
 */
export { sendNow, sendPending, sendSoon } from './answers';
export { deleteOnline } from './deletion';
export { registerPushToken } from './tokens';
export { inventedTotals } from './fake';
export { BackendLife } from './Life';
export { enabled, sendsAnswers, useBackend, useOnline } from './state';
export { isTeacher, postToTeacherFunction, refreshTotals, signIn, signOut, totals, useTeacher, type SignInResult } from './teacher';
export type { PostOutcome } from './types';
export { chosenFeelings, lastUpdated, rangeDays, ranges, totalsView, type LessonTotals, type Range } from './totals';
