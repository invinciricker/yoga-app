/**
 * Launch, and every return to the foreground (Life.tsx). Never asks anything; never throws.
 * Kept apart from Life.tsx so the tests can run it without the router.
 */
import { syncNews } from './news';
import { replanNudges } from './nudges';
import { refreshPermission, setUpChannels } from './permission';

export async function wakeNotifications(): Promise<void> {
  try {
    // The nudge channel first, before anything else; then the phone's answer, read again.
    await setUpChannels();
    await refreshPermission();
  } catch {
    // The phone did not answer: the plan and the registration below still try.
  }
  await replanNudges();
  await syncNews();
}
