/**
 * The sitting player (/sit-play/timer?minutes=5, /sit-play/kindness; docs/phases/phase-8.md,
 * section 4). One player for the quiet timer and the guided sittings. Always dark, the whole
 * screen, no tab bar. What it shows is SitStage (src/ui/); what it does is here, and the
 * arithmetic of time is src/meditate/session.ts:
 *
 *   ONE CLOCK. The clock (a steady timer, paused time left out) is the only truth. One timer at a
 *     time is set for the next change (nextChangeAt); when it fires, the player asks momentAt where
 *     the sitting is, and sounds the cues whose moment has come since it last looked (cuesBetween),
 *     so each bell and each chime sounds once, whatever pauses come between.
 *   SETTLE IN for ten seconds, in silence. Then THE BELL: the sitting begins and lasts exactly its
 *     minutes; the settle-in words fade; the `iris` aura starts drifting, slower than any breath, and
 *     the room dims to about half its light over thirty seconds. Words are never dimmed.
 *   THE LINES of a sitting: each at its time, with the chime (and, with Vibration, a light tick),
 *     fading in over a second; it goes after thirty seconds, or when the next one comes.
 *   THE BELLS: at the start and the end; for the timer with Halfway bell on, once at half the time.
 *     A firm tick with the start and halfway bells, the success tick at the end (Vibration).
 *   PAUSE: a tap anywhere, the pause button, Android's back button, or leaving the app (a call, the
 *     home button, the screen going off). The room comes back to full light; "Paused", the time left
 *     in words, "Go on" and "Stop". Stop after a full minute of sitting opens the closing screen;
 *     before, it goes back to the page and nothing is written. The screen is kept awake while the
 *     sitting runs, and only then.
 *   THE END: the bell (it rings on over the closing screen), the success tick, the light coming back
 *     over three seconds, and about five seconds after the bell the closing screen in its place.
 *   REDUCE MOTION: no drift; the dimming and every fade take 120 ms.
 *
 * Preview app and web only: &show=<ms> opens the sitting frozen at that moment of its clock, to
 * check how it looks (a tap pauses it, "Go on" runs it from there).
 */
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Platform } from 'react-native';
import { cancelAnimation, Easing, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { SIT_TIMER } from '../../shared/content-schema';

import { slugsForStaticPages } from '@/content/load';
import { useContent } from '@/content/store';
import { firm, success, tick } from '@/lib/haptics';
import { useReduceMotion } from '@/lib/motion';
import { routes } from '@/lib/nav';
import { isPreview } from '@/lib/variant';
import {
  clockMs,
  cuesBetween,
  DEFAULT_TIMER_LENGTH,
  DIM_LIGHT,
  DIM_MS,
  DRIFT_MS,
  DRIFT_SCALE,
  END_LIGHT_MS,
  END_REST_MS,
  frozenClock,
  lightAt,
  minutesLeft,
  minutesSat,
  momentAt,
  nextChangeAt,
  pauseClock,
  planOf,
  resumeClock,
  SETTLE_FADE_MS,
  SETTLE_MS,
  startClock,
  UNDIM_MS,
  worthRecording,
  type Clock,
  type Cue,
  type SitMoment,
} from '@/meditate/session';
import { isTimerLength, useSit } from '@/meditate/settings';
import { useSitSounds } from '@/meditate/useSounds';
import { choiceOf, refOf, settleLine, titleOf, type SitChoice } from '@/meditate/words';
import { strings } from '@/strings';
import { motion } from '@/theme';
import { useDarkTop } from '@/theme/statusBar';
import { ThemeScope } from '@/theme/ThemeProvider';
import { LoadingPage, NotHere, SitStage, type SitStageState } from '@/ui';

/** Web preview only: the pages to prepare when the website is built (the timer, and each sitting). */
export function generateStaticParams() {
  return [{ slug: SIT_TIMER }, ...slugsForStaticPages('meditations')];
}

/** Keeps the screen on while a sitting runs (and only then). */
const AWAKE_TAG = 'sit';
/** A timer is set this much after the change it waits for, so it lands just past it. */
const TIMER_SLACK_MS = 4;

/** A steady timer: never jumps when the phone's clock is set. */
const now = () => performance.now();

export default function SitPlayScreen() {
  return (
    <ThemeScope scheme="dark">
      <SitPlay />
    </ThemeScope>
  );
}

function SitPlay() {
  const params = useLocalSearchParams<{ slug: string; minutes?: string; show?: string }>();
  const router = useRouter();
  const content = useContent((s) => s.content);
  const status = useContent((s) => s.status);
  useDarkTop(true);

  const choice = choiceOf(params.slug, content.meditations ?? []);
  if (!choice) {
    if (status === 'loading') return <LoadingPage />;
    return <NotHere sentence={strings.meditate.gone} actionLabel={strings.meditate.toMeditate} onAction={() => router.replace(routes.meditate)} />;
  }

  // The timer lasts one of its five lengths (another number opens 5); a sitting always its own.
  const asked = Number(params.minutes);
  const minutes = choice.kind === 'timer' ? (isTimerLength(asked) ? asked : DEFAULT_TIMER_LENGTH) : choice.sitting.minutes;
  // &show=<ms>: a frozen moment, to check the look (preview app and web only).
  const shown = Number(params.show);
  const show = (isPreview || Platform.OS === 'web') && params.show !== undefined && Number.isFinite(shown) && shown >= 0 ? shown : undefined;
  return <Session key={`${refOf(choice)}-${minutes}-${show ?? ''}`} choice={choice} minutes={minutes} show={show} />;
}

function Session({ choice, minutes, show }: { choice: SitChoice; minutes: number; show: number | undefined }) {
  const router = useRouter();
  const reduce = useReduceMotion();
  const sounds = useSitSounds();
  const ref = refOf(choice);

  // The halfway bell is read once, when the sitting opens: changing it later changes the next one.
  const [plan] = useState(() =>
    choice.kind === 'timer' ? planOf({ minutes, halfway: useSit.getState().halfway }) : planOf({ minutes, lines: choice.sitting.lines }),
  );
  const clock = useRef<Clock>(show === undefined ? startClock(now()) : frozenClock(show));
  const [moment, setMoment] = useState<SitMoment>(() => momentAt(plan, show ?? 0));
  const [running, setRunning] = useState(show === undefined);
  // A frozen moment (&show=) is drawn as it is, not as "Paused".
  const [frozen, setFrozen] = useState(show !== undefined);
  const [ended, setEnded] = useState(false);

  // The room: its light, its slow drift, and the thin line. A frozen picture starts where it would be.
  const light = useSharedValue(moment.phase === 'sit' ? lightAt(moment.sitMs) : 1);
  const drift = useSharedValue(1);
  const left = useSharedValue(moment.phase === 'sit' ? moment.left : moment.phase === 'end' ? 0 : 1);

  // The clock's moment the player last looked at: the cues up to it have sounded.
  const heard = useRef(show ?? 0);
  // Whether the room's movement (drift, dimming, the line) has been started since the last pause.
  const moving = useRef(false);
  // The end happens once: its bell, its tick, and one timer to the closing screen (kept until then).
  const ending = useRef(false);
  const toClosing = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(toClosing.current), []);
  const reduceNow = useRef(reduce);
  useEffect(() => {
    reduceNow.current = reduce;
    if (reduce) {
      cancelAnimation(drift);
      drift.set(1);
    }
  }, [reduce, drift]);

  /** Leaves for the closing screen (a full minute of sitting or more) or for the page (less). */
  const leave = useCallback(
    (clockAt: number) => {
      const at = new Date().toISOString();
      if (worthRecording(clockAt)) router.replace(routes.sitDone(ref, minutesSat(plan, clockAt), at));
      else router.replace(routes.sit(ref));
    },
    [plan, router, ref],
  );

  // ---- The one timer: set for the next change, then ask the clock where the sitting is.
  useEffect(() => {
    if (!running) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const vibration = () => useSit.getState().vibration;

    const sound = (cue: Cue) => {
      if (cue.kind === 'line') {
        sounds.play('chime');
        if (vibration()) tick();
      } else {
        sounds.play('bell');
        if (vibration()) firm();
      }
    };

    const step = () => {
      const ms = clockMs(clock.current, now());
      const m = momentAt(plan, ms);
      setMoment(m);
      for (const cue of cuesBetween(plan, heard.current, ms)) sound(cue);
      heard.current = Math.max(heard.current, ms);

      if (m.phase === 'sit' && !moving.current) {
        moving.current = true;
        const quick = reduceNow.current;
        // The room dims once the words have gone; with reduce motion, in one short fade.
        light.set(
          withDelay(quick ? 0 : SETTLE_FADE_MS, withTiming(DIM_LIGHT, { duration: quick ? motion.duration.quick : DIM_MS, easing: Easing.inOut(Easing.sin) })),
        );
        // The aura drifts about 3 % larger and back over 20 seconds, eased, for as long as it runs.
        if (!quick) {
          const half = { duration: DRIFT_MS / 2, easing: Easing.inOut(Easing.sin) };
          drift.set(withRepeat(withSequence(withTiming(DRIFT_SCALE, half), withTiming(1, half)), -1, false));
        }
        // The thin line, from what is left to nothing, at an even pace.
        left.set(m.left);
        left.set(withTiming(0, { duration: m.left * plan.sittingMs, easing: Easing.linear }));
      }

      if (m.phase === 'end') {
        // The end, once: the bell rings on, the success tick, the light back, the closing screen.
        if (ending.current) return;
        ending.current = true;
        setEnded(true);
        sounds.ringOut();
        if (vibration()) success();
        cancelAnimation(drift);
        light.set(withTiming(1, { duration: reduceNow.current ? motion.duration.quick : END_LIGHT_MS }));
        toClosing.current = setTimeout(() => leave(plan.totalMs), END_REST_MS);
        return;
      }
      timer = setTimeout(step, Math.max(0, nextChangeAt(plan, ms) - ms) + TIMER_SLACK_MS);
    };

    timer = setTimeout(step, 0);
    return () => clearTimeout(timer);
  }, [running, plan, sounds, light, drift, left, leave]);

  // ---- Pause, go on, stop.
  const pause = useCallback(() => {
    clock.current = pauseClock(clock.current, now());
    cancelAnimation(drift);
    cancelAnimation(left);
    cancelAnimation(light);
    light.set(withTiming(1, { duration: reduceNow.current ? motion.duration.quick : UNDIM_MS }));
    moving.current = false;
    sounds.stopAll();
    setRunning(false);
    setFrozen(false);
    setMoment(momentAt(plan, clockMs(clock.current, now())));
  }, [plan, drift, left, light, sounds]);

  const goOn = useCallback(() => {
    clock.current = resumeClock(clock.current, now());
    setRunning(true);
  }, []);

  const stop = useCallback(() => {
    clock.current = pauseClock(clock.current, now());
    sounds.stopAll();
    leave(clockMs(clock.current, now()));
  }, [leave, sounds]);

  // Leaving the app (a call, the home button, the screen going off) pauses.
  const runningNow = running && !ended;
  useEffect(() => {
    if (!runningNow) return;
    const listener = AppState.addEventListener('change', (state) => {
      if (state !== 'active') pause();
    });
    return () => listener.remove();
  }, [runningNow, pause]);

  // Android's back button: a first press pauses, a second one stops.
  useFocusEffect(
    useCallback(() => {
      const listener = BackHandler.addEventListener('hardwareBackPress', () => {
        if (ended) return true;
        if (running) pause();
        else stop();
        return true;
      });
      return () => listener.remove();
    }, [ended, running, pause, stop]),
  );

  // The screen stays awake while the sitting runs, and may sleep again at a pause, a stop or the end.
  useEffect(() => {
    if (!runningNow) return;
    activateKeepAwakeAsync(AWAKE_TAG).catch(() => {});
    return () => {
      deactivateKeepAwake(AWAKE_TAG).catch(() => {});
    };
  }, [runningNow]);

  // ---- What the stage shows.
  const clockNow = moment.phase === 'settle' ? SETTLE_MS - moment.leftMs : moment.phase === 'sit' ? SETTLE_MS + moment.sitMs : plan.totalMs;
  const leftMinutes = minutesLeft(plan, clockNow);
  const state: SitStageState =
    !running && !frozen && !ended
      ? { kind: 'paused', timeLeft: strings.common.timeLeft(leftMinutes) }
      : moment.phase === 'settle'
        ? { kind: 'settle' }
        : moment.phase === 'sit'
          ? {
              kind: 'sit',
              line: moment.last ? { key: String(moment.last.index), text: moment.last.text } : undefined,
              showing: moment.line !== undefined,
            }
          : { kind: 'end' };

  return (
    <SitStage
      light={light}
      drift={drift}
      left={left}
      leftLabel={strings.common.timeLeft(leftMinutes)}
      settle={{ title: titleOf(choice), line: settleLine(choice) }}
      state={state}
      onPause={pause}
      onGoOn={goOn}
      onStop={stop}
    />
  );
}
