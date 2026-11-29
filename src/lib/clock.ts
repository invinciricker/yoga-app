/**
 * The one clock of a player (Breathe's since Phase 7, Meditate's since Phase 8): the time it has
 * been running, paused time left out. Pure: give it the moment of a steady timer (performance.now,
 * which never jumps when the phone's time is set), get the answer. Tested in clock.test.ts.
 *
 * `since` is the moment it last started running, or null while paused; `before` is the time it ran
 * before that. A player works out everything it shows from clockMs, never by adding up timers, so
 * nothing drifts: a timer that fires late only shows the same answer a little late.
 */
export type Clock = { before: number; since: number | null };

export const startClock = (now: number): Clock => ({ before: 0, since: now });
export const clockMs = (clock: Clock, now: number): number => clock.before + (clock.since === null ? 0 : Math.max(0, now - clock.since));
export const isRunning = (clock: Clock): boolean => clock.since !== null;
export const pauseClock = (clock: Clock, now: number): Clock => (clock.since === null ? clock : { before: clockMs(clock, now), since: null });
export const resumeClock = (clock: Clock, now: number): Clock => (clock.since !== null ? clock : { before: clock.before, since: now });
/** A clock stopped at a given moment (the gallery's still frames, and &show= in the preview app). */
export const frozenClock = (ms: number): Clock => ({ before: ms, since: null });
