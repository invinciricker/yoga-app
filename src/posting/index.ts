/**
 * Maria posts from her phone (Phase 12). Screens import from "@/posting".
 *
 *   forms.ts     the forms as plain data: from the content, checked, into a request (pure)
 *   photo.ts     a photo from the phone's picker, shrunk on the phone
 *   pending.ts   what was sent but is not yet in the downloaded content (ywm:posting:v1)
 *   send.ts      sends through src/backend/ and remembers what is on its way
 *   useSend.ts   a form's send: busy, then done or why not
 *   TeacherOnly  the door of the teacher's pages
 * The server side: supabase/functions/teacher-post/ (its contract: lib/contract.ts).
 * docs/phases/phase-12.md tells the whole story.
 */
export * from './forms';
export { arrived, parsePending, settle, usePosting, type DoneKind, type Pending, type PendingHow, type PendingWhat } from './pending';
export { SendBlock } from './SendBlock';
export { TeacherOnly } from './TeacherOnly';
export { useSend, type Failure } from './useSend';
export { failureLine, problemLine } from './words';
export { bytesOf, pickPhoto, shrinkPhoto, shrunkSize, PHOTO_SIDE, type PickedPhoto } from './photo';
export { refreshPosts, send, type SendNote } from './send';
export { usePhoto } from './usePhoto';
export { BENEFIT_ICONS, FOCUS, LEVELS, LIMITS, WEEKDAYS, youtubeId, type PostRequest } from '../../supabase/functions/teacher-post/lib/contract.ts';
