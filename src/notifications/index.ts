/**
 * Notifications (Phase 10): the only folder that imports expo-notifications (device.ts; a test
 * fails otherwise). Screens import from "@/notifications".
 *
 *   plan.ts        planNudges(): the week of daily nudges, pure
 *   taps.ts        where a tapped notification leads, pure
 *   store.ts       what is remembered (ywm:notify:v1) and known this session
 *   types.ts       the driver: what the phone can do
 *   device.ts      the real driver (expo-notifications); device.web.ts its empty twin
 *   fake.ts        the same driver in memory (tests, the gallery, ?notify=…)
 *   scene.ts       ?notify=… : the fake's scene
 *   permission.ts  the channels and asking
 *   nudges.ts      replanNudges(), and the gallery's tryNudge()
 *   news.ts        news from the teacher: the address, on, off, owed
 *   switches.ts    Today's card and You's switches
 *   open.ts        what a tap does
 *   wake.ts        launch and every return: channels, permission, plan, news
 *   Life.tsx       launch, return, candles, taps
 * docs/TECH.md ("Things worth knowing (Phase 10)") tells the whole story.
 */
export { NotifyLife } from './Life';
export { owedAfterDeletion, syncNews } from './news';
export { replanNudges, tryNudge } from './nudges';
export { openPhoneSettings } from './permission';
export { DEFAULT_TIME, timeText, type NudgeTime } from './plan';
export { available as notificationsAvailable, blocked, newsOffered, useNotify, useNotifyOffered } from './store';
export { answerCard, setNews, setNudge, setNudgeTime, type CardAnswer } from './switches';
