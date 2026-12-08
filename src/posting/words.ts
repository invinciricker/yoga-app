/** The sentences of the teacher's forms (Phase 12): a field's problem, a send's failure. */
import { strings } from '@/strings';

import type { FieldProblem, Problems } from './forms';
import type { Failure } from './useSend';

/** The sentence under a field that needs a look. */
export function problemLine(problems: Problems, key: string, shown: boolean): string | undefined {
  const problem: FieldProblem | undefined = shown ? problems[key] : undefined;
  if (!problem) return undefined;
  return problem.why === 'tooLong' ? strings.posting.problems.tooLong(problem.max) : strings.posting.problems[problem.why];
}

/** The sentence under the button when a send did not go. */
export const failureLine = (failure: Failure): string => strings.posting.failed[failure];
