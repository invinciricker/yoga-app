/**
 * The notifications' life in the app, drawn once near the root (app/_layout.tsx). It draws nothing.
 * None of it runs on the web, unless the fake is switched on there (?notify=…, scene.ts).
 *
 *   - At launch: the channels (the `nudge` one always, before anything else), then the phone's
 *     answer read again, the week of nudges planned again, and news brought up to date. The same at
 *     every return to the foreground. Nothing is ever ASKED here.
 *   - A candle lit (or the candles erased by Delete my data): the nudges are planned again.
 *   - A deletion online finished (Phase 9): news is registered again under the new identity.
 *   - A notification arriving while the app is open is not shown; one from the teacher refreshes
 *     the content.
 *   - A tap (also the one that launched the app, once the screens are ready): a nudge opens Home at
 *     Today; news opens its lesson or note, or Home (open.ts, taps.ts).
 */
import { useGlobalSearchParams, useRootNavigationState, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { useBackend } from '@/backend/state';
import { useContent } from '@/content/store';
import { useDays } from '@/day/store';
import { routes } from '@/lib/nav';

import { driver } from './driver';
import { syncNews } from './news';
import { litOn, replanNudges } from './nudges';
import { openAtToday, targetOf } from './open';
import { notifyScene, turnOnFakeNotify } from './scene';
import { available, canUseFake, useNotify } from './store';
import type { Arrival } from './types';
import { wakeNotifications } from './wake';

/** On the web the address is read once, at once; moving to another page drops it. */
function notifyInWebAddress(): string | undefined {
  if (Platform.OS !== 'web' || typeof location === 'undefined') return undefined;
  return new URLSearchParams(location.search).get('notify') ?? undefined;
}

/** Every tap handled this session, by notification id: the launch tap may also reach the listener. */
const seen = new Set<string>();
/** The launch tap, read once per session (React may run a state's first value twice in development). */
let launch: { tap?: Arrival } | undefined;

function launchTap(): Arrival | undefined {
  if (!launch) {
    try {
      launch = { tap: available() ? driver().launchTap() : undefined };
    } catch {
      launch = {};
    }
    if (launch.tap) seen.add(launch.tap.id);
  }
  return launch.tap;
}

export function NotifyLife(): null {
  const router = useRouter();
  const params = useGlobalSearchParams<{ notify?: string }>();
  const [fromWeb] = useState(notifyInWebAddress);
  const asked = canUseFake ? (fromWeb ?? (typeof params.notify === 'string' ? params.notify : undefined)) : undefined;
  const started = useNotify((s) => s.started);
  const fake = useNotify((s) => s.fake);
  // Taps wait for the screens (a tap that launched the app arrives before them) and for the content.
  const navigationReady = Boolean(useRootNavigationState()?.key);
  const contentReady = useContent((s) => s.status !== 'loading');
  const [tap, setTap] = useState<Arrival | undefined>(launchTap);

  useEffect(() => {
    const scene = notifyScene(asked);
    if (scene && !useNotify.getState().fake) turnOnFakeNotify(scene);
  }, [asked]);

  useEffect(() => {
    if (!started || !available(fake)) return;
    const stopListening = driver().listen({
      // Not shown (the app is open); news from the teacher means new content: fetch it.
      received: (arrival) => {
        if (arrival.remote) void useContent.getState().refresh();
      },
      tapped: (arrival) => {
        if (seen.has(arrival.id)) return; // already handled (the tap that launched the app)
        seen.add(arrival.id);
        setTap(arrival);
      },
    });
    void wakeNotifications();
    const foreground = AppState.addEventListener('change', (state) => {
      if (state === 'active') void wakeNotifications();
    });
    // A candle lit today (or every candle erased): today's nudge comes or goes.
    const stopDays = useDays.subscribe((now, before) => {
      if (now.sample !== before.sample || litOn(now.entries, new Date()) !== litOn(before.entries, new Date())) void replanNudges();
    });
    // A deletion online finished: a registration owed can go now, under the new identity.
    const stopBackend = useBackend.subscribe((now, before) => {
      if (before.deletionOwed && !now.deletionOwed) void syncNews();
    });
    return () => {
      stopListening();
      foreground.remove();
      stopDays();
      stopBackend();
    };
  }, [started, fake]);

  useEffect(() => {
    if (!tap || !navigationReady || !contentReady) return;
    let cancelled = false;
    void targetOf(tap.data).then((target) => {
      if (cancelled) return;
      setTap(undefined);
      if (launch) launch.tap = undefined; // handled: a later mount never opens it again
      if (router.canDismiss()) router.dismissAll();
      if (target.to === 'lesson') router.push(routes.lesson(target.slug));
      else if (target.to === 'note') router.push(routes.note(target.slug));
      else {
        if (target.to === 'today') openAtToday();
        router.navigate(routes.home);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [tap, navigationReady, contentReady, router]);

  return null;
}
