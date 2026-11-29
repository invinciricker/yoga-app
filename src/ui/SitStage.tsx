/**
 * SitStage: everything the sitting player shows (docs/phases/phase-8.md, section 4), drawn from what
 * it is given and nothing else, so the design gallery can show it at any moment. The player
 * (app/sit-play/[slug].tsx) owns the clock and moves `light`, `drift` and `left`.
 *
 *   the room: the `iris` aura fills the screen over the ground, drifting very slowly (`drift`, its
 *     scale) and dimming once the sitting has begun (`light`, its opacity). Words are never dimmed;
 *   "Settle in", the title and one line, which fade out over two seconds once the bell has rung;
 *   the lines of a guided sitting, one at a time, centred, at full strength, each fading in over a
 *     second and out again when it goes (a screen reader hears each, a polite live region);
 *   paused: "Paused", the time left in words, "Go on" and "Stop";
 *   the pause button at the bottom, and a thin line along the bottom that shows how much is left
 *     (no numbers counting down).
 *
 * A tap anywhere pauses while it runs. Always dark: the player wraps it in ThemeScope. The stage
 * measures itself, so it fits the window (the player) or any box (the gallery): the words keep to
 * the space under the aura's moon and above the pause button, and a line too tall for that space
 * (a long line, large text, a small phone) is set in the smaller body type instead of `quote`.
 */
import { Pause } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LINE_FADE_MS, SETTLE_FADE_MS } from "@/meditate/session";
import { standardEasing, useReduceMotion } from "@/lib/motion";
import { strings } from "@/strings";
import { aura, layout, motion, space, withAlpha } from "@/theme";
import { useTheme } from "@/theme/ThemeProvider";

import { Aura, HALO_MID, HALO_SCALE } from "./Aura";
import { Button } from "./Button";
import { IconButton } from "./IconButton";
import { Overline } from "./Overline";
import { size } from "./sizes";
import { Text } from "./Text";

export type SitStageState =
  | { kind: "settle" }
  | {
      kind: "sit";
      /** The latest line whose moment has come (its key changes with each line)… */
      line?: { key: string; text: string };
      /** …and whether it is still on screen (it goes after 30 seconds, or when the next one comes). */
      showing?: boolean;
    }
  | { kind: "paused"; /** "About 4 minutes left". */ timeLeft: string }
  | { kind: "end" };

export type SitStageProps = {
  /** The aura's light, from 1 (full) to about 0.5 (the room dimmed). */
  light: SharedValue<number>;
  /** The aura's slow drift: its scale, from 1 to about 1.03. */
  drift: SharedValue<number>;
  /** How much of the sitting is left, 1 to 0, for the thin line. */
  left: SharedValue<number>;
  /** "About 4 minutes left", for a screen reader (no numbers on screen). */
  leftLabel: string;
  /** The words of the settling in: the title, and one line ("Let your eyes close, or rest them low."). */
  settle: { title: string; line: string };
  state: SitStageState;
  onPause: () => void;
  onGoOn: () => void;
  onStop: () => void;
};

/** An opacity that follows `shown`: up over `inMs`, down over `outMs` (120 ms each with reduce motion). */
function useFade(
  shown: boolean,
  inMs: number,
  outMs: number,
  restart?: string,
) {
  const reduce = useReduceMotion();
  const opacity = useSharedValue(shown ? 1 : 0);
  const before = useRef(restart);
  useEffect(() => {
    // A new line comes in from nothing, even while the one before is still fading.
    if (restart !== before.current) {
      before.current = restart;
      opacity.set(0);
    }
    const duration = reduce ? motion.duration.quick : shown ? inMs : outMs;
    opacity.set(
      withTiming(shown ? 1 : 0, { duration, easing: standardEasing }),
    );
  }, [shown, inMs, outMs, restart, reduce, opacity]);
  return useAnimatedStyle(() => ({ opacity: opacity.get() }));
}

/**
 * Where the words may go on a stage of this size: from just under the moon of the `iris` aura (its
 * disc and the bright part of its halo) to just above the pause button. Never above the top inset.
 */
export function wordsRoom(
  width: number,
  height: number,
  insets: { top: number; bottom: number },
): { top: number; bottom: number } {
  const { disc } = aura.iris;
  const moonBottom =
    height * disc.cy + width * disc.r * HALO_SCALE * HALO_MID.at;
  return {
    top: Math.max(insets.top + space.xl, moonBottom + space.md),
    bottom:
      insets.bottom +
      space.md +
      size.timeLine +
      space.lg +
      size.iconButton +
      space.xl,
  };
}

export function SitStage({
  light,
  drift,
  left,
  leftLabel,
  settle,
  state,
  onPause,
  onGoOn,
  onStop,
}: SitStageProps) {
  const insets = useSafeAreaInsets();
  const { color } = useTheme();
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const room = box ? wordsRoom(box.w, box.h, insets) : undefined;
  const roomHeight = box && room ? box.h - room.top - room.bottom : Infinity;
  // The line (by its key) measured too tall for the room in `quote`: it is set in `bodyLarge`.
  const [tall, setTall] = useState<string | undefined>(undefined);
  const running = state.kind === "settle" || state.kind === "sit";
  const roomStyle = useAnimatedStyle(() => ({
    opacity: light.get(),
    transform: [{ scale: drift.get() }],
  }));
  const line = useAnimatedStyle(() => ({
    width: `${Math.max(0, Math.min(1, left.get())) * 100}%`,
  }));

  // The settling in fades out slowly once the bell has rung, quickly at a pause.
  const settleStyle = useFade(
    state.kind === "settle",
    motion.duration.base,
    state.kind === "sit" ? SETTLE_FADE_MS : motion.duration.quick,
  );
  const said = state.kind === "sit" ? state.line : undefined;
  const lineStyle = useFade(
    state.kind === "sit" && said !== undefined && state.showing === true,
    LINE_FADE_MS,
    LINE_FADE_MS,
    said?.key,
  );
  const pausedStyle = useFade(
    state.kind === "paused",
    motion.duration.base,
    motion.duration.quick,
  );

  return (
    <Pressable
      style={[styles.stage, { backgroundColor: color.bg.base }]}
      onPress={running ? onPause : undefined}
      onLayout={(e) =>
        setBox({
          w: e.nativeEvent.layout.width,
          h: e.nativeEvent.layout.height,
        })
      }
      // The words and the buttons are read one by one; the pause button says what a tap does.
      accessible={false}
    >
      <Animated.View
        style={[StyleSheet.absoluteFill, roomStyle]}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Aura name="iris" />
      </Animated.View>

      {room ? (
        <View style={[styles.middle, room]}>
          {/* Settling in: the title, "Settle in" and one line. */}
          <Animated.View
            style={[styles.layer, settleStyle]}
            pointerEvents="none"
          >
            {state.kind === "settle" || state.kind === "sit" ? (
              <View style={styles.centre}>
                <Overline tone="cover">{strings.meditate.settle}</Overline>
                <Text
                  variant="h1"
                  color="onCover.primary"
                  center
                  accessibilityRole="header"
                >
                  {settle.title}
                </Text>
                <Text
                  variant="body"
                  color="onCover.secondary"
                  center
                  style={styles.read}
                >
                  {settle.line}
                </Text>
              </View>
            ) : null}
          </Animated.View>

          {/* A line of a guided sitting, at full strength over the dimmed room. */}
          <Animated.View style={[styles.layer, lineStyle]} pointerEvents="none">
            {said ? (
              <Text
                variant={tall === said.key ? "bodyLarge" : "quote"}
                color="onCover.primary"
                center
                aria-live="polite"
                style={styles.lineText}
                onLayout={(e) => {
                  if (
                    tall !== said.key &&
                    e.nativeEvent.layout.height > roomHeight
                  )
                    setTall(said.key);
                }}
              >
                {said.text}
              </Text>
            ) : null}
          </Animated.View>

          {/* Paused: the time left, Go on, Stop. */}
          {state.kind === "paused" ? (
            <Animated.View style={[styles.layer, pausedStyle]}>
              <View style={styles.centre}>
                <Text
                  variant="display"
                  color="onCover.primary"
                  center
                  aria-live="polite"
                >
                  {strings.meditate.paused}
                </Text>
                <Text variant="meta" color="onCover.secondary" center>
                  {state.timeLeft}
                </Text>
                <View style={styles.pausedButtons}>
                  <Button
                    label={strings.meditate.goOn}
                    shape="pill"
                    onPress={onGoOn}
                  />
                  <Button
                    kind="quiet"
                    onCover
                    label={strings.meditate.stop}
                    onPress={onStop}
                  />
                </View>
              </View>
            </Animated.View>
          ) : null}
        </View>
      ) : null}

      <View style={[styles.bottom, { bottom: insets.bottom + space.md }]}>
        {running ? (
          <IconButton
            icon={Pause}
            kind="glass"
            accessibilityLabel={strings.meditate.pause}
            onPress={onPause}
          />
        ) : (
          <View style={styles.buttonSpace} />
        )}
        <View
          style={[
            styles.track,
            {
              backgroundColor: withAlpha(
                color.text.primary,
                size.timeLineTrack,
              ),
            },
          ]}
          accessible
          accessibilityLabel={leftLabel}
        >
          <Animated.View
            style={[styles.fill, { backgroundColor: color.area.sit }, line]}
          />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, overflow: "hidden" },
  middle: { position: "absolute", left: layout.gutter, right: layout.gutter },
  // The three layers share the middle of the screen; only one shows at a time.
  layer: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  centre: {
    alignItems: "center",
    gap: space.xs,
    maxWidth: layout.maxContentWidth - layout.gutter * 2,
  },
  read: { maxWidth: size.readWidth },
  lineText: { maxWidth: size.lineWidth },
  pausedButtons: { alignItems: "center", gap: space.xs, marginTop: space.lg },
  bottom: {
    position: "absolute",
    left: layout.gutter,
    right: layout.gutter,
    alignItems: "center",
    gap: space.lg,
  },
  buttonSpace: { height: size.iconButton },
  track: {
    alignSelf: "stretch",
    height: size.timeLine,
    borderRadius: size.timeLine / 2,
    overflow: "hidden",
  },
  fill: { height: "100%" },
});
