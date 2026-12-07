/**
 * A form's send (Phase 12): busy while it travels, then either done (Your posts says what happened,
 * once) or the reason it did not go, for one calm sentence under the button.
 */
import { useCallback, useState } from 'react';

import type { PostRequest, Problem } from '../../supabase/functions/teacher-post/lib/contract.ts';

import { usePosting, type DoneKind } from './pending';
import { send, type SendNote } from './send';

/** Why a send did not go: no connection (or too slow), or what the server answered. */
export type Failure = 'offline' | Problem;

export function useSend(onDone: () => void) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure>();
  const run = useCallback(
    async (request: PostRequest, note: SendNote, done: DoneKind) => {
      setBusy(true);
      setFailure(undefined);
      const outcome = await send(request, note);
      setBusy(false);
      if (outcome !== 'offline' && outcome.ok) {
        usePosting.getState().say(done);
        onDone();
      } else {
        setFailure(outcome === 'offline' ? 'offline' : outcome.problem);
      }
    },
    [onDone],
  );
  return { busy, failure, run, setFailure };
}
