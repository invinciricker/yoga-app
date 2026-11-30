/**
 * The backend's life in the app, drawn once near the root (app/_layout.tsx). It draws nothing.
 *
 *   - At launch and at every return to the foreground: finish a deletion owed, then send the
 *     answers waiting (each does nothing when there is nothing to do, and never shows an error).
 *   - ?backend=fake in the address (preview app and web preview only): switch to the fake backend,
 *     in memory, for checking screens. Words after "fake", separated by commas, set the scene:
 *       teacher   signed in as a teacher, with totals "seen" yesterday at 18:40
 *       offline   every request fails as if there were no network
 *       owed      a deletion is owed (You shows its quiet line)
 *     For example /me?backend=fake,teacher,offline (scene.ts).
 */
import { useGlobalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { useContent } from '@/content/store';

import { sendPending } from './answers';
import { finishOwedDeletion } from './deletion';
import { fakeScene, turnOnFake } from './scene';
import { canUseFake, useBackend } from './state';

/** On the web the address is read once, at once; moving to another page drops it. */
function backendInWebAddress(): string | undefined {
  if (Platform.OS !== 'web' || typeof location === 'undefined') return undefined;
  return new URLSearchParams(location.search).get('backend') ?? undefined;
}

/** Launch, and every return to the foreground. */
function wakeUp(): void {
  void finishOwedDeletion().then(() => sendPending());
}

export function BackendLife(): null {
  const params = useGlobalSearchParams<{ backend?: string }>();
  const [fromWeb] = useState(backendInWebAddress);
  const asked = canUseFake ? (fromWeb ?? (typeof params.backend === 'string' ? params.backend : undefined)) : undefined;
  // Which lessons exist is needed to know which answers may go.
  const contentReady = useContent((s) => s.status !== 'loading');

  useEffect(() => {
    const scene = fakeScene(asked);
    if (scene && !useBackend.getState().fake) turnOnFake(scene);
  }, [asked]);

  useEffect(() => {
    if (!contentReady) return;
    wakeUp();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') wakeUp();
    });
    return () => subscription.remove();
  }, [contentReady]);

  return null;
}
