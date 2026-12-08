/**
 * The door of the teacher's pages (Phase 12): Your posts and its three forms. Opened without a
 * teacher sign-in, it leads to the sign-in page; on a copy of the app without the backend, to You.
 *
 * A form keeps what was typed if the sign-in ends while it is open (the send says so and offers to
 * sign in again): it stays. `leaveOnSignOut` is for Your posts, which then goes back to You, like
 * "How lessons felt".
 */
import { Redirect } from 'expo-router';
import { useState, type ReactNode } from 'react';

import { useOnline, useTeacher } from '@/backend';
import { routes } from '@/lib/nav';

export function TeacherOnly({ children, leaveOnSignOut = false }: { children: ReactNode; leaveOnSignOut?: boolean }) {
  const { enabled } = useOnline();
  const signedIn = useTeacher((s) => s.signedIn);
  // Signed in when the page opened: a later sign-out never sends a form away with its words.
  const [wasSignedIn] = useState(() => useTeacher.getState().signedIn);
  if (!enabled) return <Redirect href={routes.me} />;
  if (!signedIn) {
    if (!wasSignedIn) return <Redirect href={routes.teacherSignIn} />;
    if (leaveOnSignOut) return <Redirect href={routes.me} />;
  }
  return children;
}
