# Phase 8: "Meditate"

Written by Claude chat, 29 Nov 2026. For Claude Code. Read `CLAUDE.md`, `docs/V2.md` (above all "Limits that keep it calm" and "The room dims"), the motion rules in `docs/DESIGN.md`, `docs/CONTENT.md`, "Things worth knowing (Phase 7)" in `docs/TECH.md` (the player you will mirror), and the four sittings in `docs/phases/phase-8/meditations/`. Phase 7 must be merged.

## In one paragraph

The Meditate tab opens. A quiet timer (3, 5, 10, 15 or 20 minutes; a bell to begin and a bell to end, a bell halfway if wanted) that works with no content at all, and guided sittings: content files whose lines appear one at a time, in silence, each with a soft chime. Four starter sittings arrive as drafts for Maria to make her own; her recorded voice comes later, once she has recorded. One player for both: always dark, the `iris` aura drifting slower than any breath, the room dimming once the sitting has begun. A sitting of a minute or more lights the day's candle. Today gets its Sit card, and the breath's closing screen offers "Sit for five?". This phase **needs no new build**: it must reach the owner's phone over the air, on the 0.2.0 build of Phase 7.

## 0. Over the air, on build 0.2.0

The owner's phone has the build of Phase 7 (version 0.2.0). Phase 8 is the first over-the-air update to it, so it must keep that build's fingerprint:
1. No library, and no change to `app.config.ts`, `eas.json`, `.gitignore` or the scripts of `package.json`. Everything this phase needs is already in the build: `expo-audio`, `expo-haptics`, `expo-keep-awake`, Reanimated, the bell.
2. **Do not run `npx expo install --fix` in this phase.** Run `npx expo install --check` and list in the pull request what is newer, and whether SDK 59 exists. Phase 10, the next new build, takes them ("How much freedom you have": the brief decides).
3. Prove it: `APP_VARIANT=preview npx expo-updates runtimeversion:resolve --platform android` gives the same value on `main` before your first commit and at the end of your branch: `9327e198900db6e16912244e8ebccd675ec46768`, the fingerprint of the 0.2.0 build (Expo build `8c378f12`, made from `8fa1f9a` on 20 Nov, "Android build" run 6). Write both in `docs/TECH.md` and in the pull request. If they differ, find what changed it and undo it. (A new sound file in `assets/sounds/`, section 7, is not expected to change it; if it does, use the existing `in` tone for the lines instead and say so.)

## 1. Guided sittings are content

One file per sitting, `content/meditations/<slug>/meditation.yaml`; the folder name is its slug, permanent once published (the record of the day keeps it). They become `meditations` in `content.json`, by `order` then slug: optional, so files built before still pass, and read leniently like `breath`. Add the format to `shared/content-schema.ts` and `docs/CONTENT.md` ("A guided sitting", next to "A breathing exercise") in a `protected:` commit, and the check and build in `tools/content/` (a `meditations.ts` next to `breath.ts`).

```ts
{
  title: string;      // 1 to 40
  summary: string;    // 1 to 80: the line on cards
  goodFor: string;    // 1 to 40 ("Arriving, at any time")
  order: number;      // its place on the shelf, after the timer, 1 first
  suggest?: ('morning' | 'afternoon' | 'evening')[];   // offered at that time of day (section 2)
  draft?: boolean;
  minutes: number;    // a whole number from 3 to 30: how long the sitting lasts
  posture?: 'sit' | 'lie';   // 'sit' when absent
  how: string;        // Markdown, 1 to 1200 → blocks
  lines: {            // 1 to 40, in time order
    at: string;       // "m:ss" in quotes, from the start bell ("1:30"); the build writes whole seconds (90)
    text: string;     // 1 to 160
  }[];
  why: {              // exactly as an exercise's: level strong | promising | early | traditional,
    level: string;    // text in Markdown 1 to 1500, sources 1 to 6 of 400 at most
    text: string;
    sources: string[];
  };
}
```

**The check refuses**, one plain sentence each: a folder named `timer` (the timer's name in the record of the day, section 5: one constant, used by the check and the app); minutes that are not a whole number from 3 to 30; an `at` that is not minutes and seconds as text (the sentence shows how: `at: "1:30"`); the first line before "0:05" (the bell rings first); a line less than 15 seconds after the one before, or not after it; a line less than 30 seconds before the end (the end keeps a moment of quiet before the bell); more than 40 lines, or a line over 160 characters; an unknown `posture`, `level` or time of day; a missing field; pictures, tables or HTML in the Markdown; and **more than 8 sittings without `draft`** (`docs/V2.md`, limit 2: with 8 at most, no "See all" is needed).

**In the app**, read through a `readableMeditations` in the protected schema: unknown fields are ignored; a sitting whose `minutes` this version cannot read is left out whole; a line it cannot read, or one that falls outside the sitting, is dropped and the sitting stays (a line is a caption: the bells still keep the time); an unknown `posture` reads as `sit`; an unknown `level` is left out of the words. Older apps ignore `meditations`: prove it with the Phase 7 schema (`shared/content-schema.ts` at `8fa1f9a`, copied unchanged into `tools/content/__fixtures__/phase-7/`, never updated) reading the new `content.json` in `tools/content/olderApp.test.ts`: the breathing exercises and the journals survive whole.

**Copy the four files unchanged**: `docs/phases/phase-8/meditations/<slug>.yaml` → `content/meditations/<slug>/meditation.yaml`. As in Phases 5 to 7, this is the one exception to "`content/` is never touched during a phase". All four stay `draft: true` until Maria has made them her own. If the check refuses something in them, fix the smallest thing and say what in the pull request.

## 2. The Meditate tab

`areas.meditate` becomes `true`. Meditate is never empty (the timer needs no content), so the tab, Today's card and the hand-offs always exist; `src/lib/areas.ts` keeps it `true`. In the phone's theme, from the top (V2, limit 1):
- **The title**, "Meditate".
- **The one suggestion**: a cover card in the `iris` aura. Overline "For this morning", "For this afternoon" or "For this evening" (`partOfDay`), then either a sitting (its title and summary, **Begin · 8 min**) or the timer ("A quiet timer", "A bell to begin, a bell to end.", **Begin · 5 min**). Which one: `sitNow(sittings, date)`, a pure function, tests first: the first sitting by `order` whose `suggest` holds the part of the day, else the timer. Drafts only in the preview app, as everywhere. Begin opens the player at once. Once anything was sat today (a `sit` entry in the record of the day): the sage tick and "Done today", and the card opens the page of what it shows instead.
- **The shelf**: one `ListCard`: first the timer ("A quiet timer", "3 to 20 min"), then each sitting by `order` ("8 min · Sitting", "12 min · Lying down"), each row with a small `iris` disc, opening its page. The draft chip on drafts.

Nothing else on the tab: no filter, no search, no "See all".

## 3. The timer's page and a sitting's page, `/sit/<slug>`

The timer's page is `/sit/timer`; a sitting's is `/sit/<its slug>`. Never a folder `meditate/` next to the tab's `meditate.html` (Phase 4's lesson). Both in the phone's theme, with a cover in the `iris` aura and the title on it, then:

**The timer**:
- the overline "Meditate" and "In silence, any time";
- **How to sit** (words below);
- **the length**: five chips, 3, 5, 10, 15 and 20 min. 5 at first; then the last one chosen, remembered;
- **Begin** (gold), to the player;
- two switches: **Halfway bell** (off at first; "One bell in the middle, to come back.") and **Vibration** (on at first; "A light tick in the hand with each bell.");
- a row **Why this works** (words below), opening its page as for an exercise (`/sit-why/timer`);
- at the bottom, in `meta`: "Keep the app open while you sit: the screen stays on, dimmed. Leaving the app pauses the sitting." and the safety line.

**A sitting**:
- the overline "Meditate" and `goodFor`; the facts "8 min · Sitting" (or "Lying down");
- `how`;
- **Begin · 8 min** (gold), to the player (a sitting has its own length: no chips);
- the switch **Vibration** (the same setting; "A light tick in the hand with each bell and each line.");
- a row **Why this works** (`why`, `/sit-why/<slug>`), the level in plain words exactly as for an exercise;
- at the bottom, in `meta`: the same "Keep the app open…" line and the safety line.

**The safety line**, on both: "If sitting stirs up something difficult, open your eyes and stop. That is always all right. This is a practice, not a treatment."

**How to sit** (the timer; three paragraphs):
> Sit on a cushion, a chair or the edge of the bed, so that your back can be tall without effort. Rest your hands. Let your eyes close, or rest them low.
>
> Let the breath come and go by itself, and rest your attention on it. When you notice that your mind has wandered, and it will, many times, come back to the next breath, kindly. Coming back is the practice.
>
> Start short: a few minutes most days is easier to keep than a long sitting now and then.

**Why this works** (the timer), level *Promising evidence*:
> Most of what is known comes from courses of mindfulness meditation, often eight weeks long. Across 47 careful trials, they eased anxiety, low mood and pain a little, and no more than other active treatments, such as exercise. In one trial, beginners who practised for 13 minutes a day felt better and paid attention better after eight weeks, though not yet after four: it takes a while.
>
> Sitting is not always pleasant. In a careful study of an eight-week course, about a third of people had a stretch of practice that got in the way of their day for a while, and 6 to 14 in 100 had effects that lasted more than a month, about as often as with other talking treatments. If that happens to you, stop, and talk to someone you trust.

Its sources:
- Goyal, Singh, Sibinga and others (2014). Meditation programs for psychological stress and well-being: a systematic review and meta-analysis. JAMA Internal Medicine, 174(3), 357–368.
- Basso, McHale, Ende, Oberlin and Suzuki (2019). Brief, daily meditation enhances attention, memory, mood, and emotional regulation in non-experienced meditators. Behavioural Brain Research, 356, 208–220.
- Britton, Lindahl, Cooper, Canby and Palitsky (2021). Defining and measuring meditation-related adverse effects in mindfulness-based programs. Clinical Psychological Science, 9(6), 1185–1204.

These words go in `src/strings.ts` like the rest. Settings are kept under `ywm:sit:v1` (`minutes`, `halfway`, `vibration`), read before the splash goes and kept by "Delete my data", like Breathe's.

## 4. The player, `/sit-play/<slug>?minutes=5`

One player for the timer and the sittings (`minutes` only for the timer: a length that is not one of the five opens 5; a sitting always lasts its own minutes). Always dark (`ThemeScope scheme="dark"`), the whole screen, no tab bar. It works like Breathe's player and reuses its clock (one clock, paused time left out, one timer set for the next change; move the clock functions out of `src/breathe/` if that makes it cleaner). The arithmetic is pure and tested with a fake clock, as `session.ts` is.
1. **Settle in**, 10 seconds: the title, "Settle in", and one line: "Let your eyes close, or rest them low." for the timer, "Let your eyes rest low, near the screen. The words come slowly." for a sitting, "Lie down where you can see the screen. The words come slowly." for a sitting lying down. No sound yet.
2. **The bell** ends the settling in: the sitting begins, and its time starts there. The settle-in words fade out over about 2 seconds.
3. **The aura**: the `iris` aura fills the screen. Its disc and glows drift very slowly, about 3 % larger and back over 20 seconds, eased, while the sitting runs: slower than any breath, so nobody tries to breathe with it. This is a looping animation like the pacer, and it is the player's whole atmosphere. **The room dims**: once the words have gone, the aura falls over about 30 seconds to about half its light (the picture's opacity over `bg.base`; text is never dimmed). A pause and the end bring it back. With reduce motion: no drift, and the dimming is one fade of 120 ms.
4. **The lines** of a sitting: each appears at its time over the dimmed aura, at full strength (`quote` or `bodyLarge` in `onCover.primary`, centred), fading in over about a second, with **the chime** (section 7) and, with Vibration on, a light tick. It stays until the next line, but fades out after 30 seconds, so long silences stay dark. A screen reader hears each line (a polite live region).
5. **The bells**: the bell (Phase 7's) at the start and at the end; for the timer with Halfway bell on, once at exactly half the time (2:30 of 5 minutes). With Vibration on, a firm tick with the start and halfway bells, the success tick at the end. The bells and the chime always sound, at the phone's media volume, mixed with the person's own audio, never after the player is left (except the end bell, which rings on, as in Phase 7). No sound switch: a sitting's bells are its point.
6. **Time**: the sitting lasts exactly its minutes after the start bell; no rounds. The thin line along the bottom shows how much is left; no numbers counting down.
7. **Pause and stop**, as in Breathe: a tap on the screen or the pause button; leaving the app (a call, the home button, the screen going off); Android's back pauses, a second press stops. Paused: the aura back to full light, "Paused", the time left in words in `meta` ("About 4 minutes left": `strings.breathe.timeLeft` already says it; move it somewhere shared if you like), "Go on" and "Stop". The screen is kept awake while a sitting runs, and only then.
8. **The end**: the bell, the success tick, the aura back to full light over about 3 seconds, then, about 5 seconds after the bell, the closing screen in the player's place.

Preview app and web only: `&show=<ms>` opens the player frozen at that moment of its clock, as in Phase 7, for pictures.

## 5. The closing screen and the record of the day

- A sitting that reaches its end, or is stopped after at least one full minute (settling in not counted), writes once to the record of the day: `{ kind: 'sit', ref: 'timer' | <slug>, minutes: <whole minutes sat, at least 1> }`, when the closing screen opens, named by the session's `at`, exactly as Breathe does (`sitEntry` next to `breatheEntry`). Stopped before a minute: nothing is written, and Stop goes back to the page.
- The closing screen, `/sit-done/<slug>?minutes=5&at=…`: always dark, its overline and small icons (`Moon`) in the Meditate colour. "Welcome back.", then "5 minutes of sitting" for the timer or "8 minutes of Kindness" for a sitting, the week's candles with today's lit, and at most one next step from `nextStep('sit', …)`: only "Write a line about it?" (a free page with "After practice" chosen), or nothing. Then "Done". No "How did that feel?".
- **History** lists sittings too, under their day: a small `iris` disc, "A quiet timer" or the sitting's title, the minutes; it opens the page. A sitting no longer in the content is left out there (it still lights its candle), as for breathing.

## 6. Today, and the hand-offs

- **Today's Sit card** sits between the Breathe card and the Write card (move, breathe, sit, write): `AreaCard area="sit"` with `Moon`, overline "Sit · 5 min" (or the sitting's minutes), the title and summary of `sitNow`. One tap opens the player at once (the timer for 5 minutes). Once anything was sat today: the sage tick and "Done today", and the card opens the Meditate tab. The gallery's sample card becomes the real one.
- **"Sit for five?"** (already in `src/strings.ts`) now opens the timer's player for 5 minutes, in place of the closing screen: on the breath's closing screen (`nextStep('breathe')` is now `sit` when nothing was sat today), and on the lesson's (which opened the Meditate tab until now).
- After a sitting, `nextStep('sit')` can only be "Write a line about it?".

## 7. The chime

One more sound made by `npm run sounds` (the script exists: add a recipe in `tools/sounds/sounds.ts`, never a new script): `chime.wav`, a small high bell for a line of a sitting. A tone near 660 Hz with two quieter partials at about 2.7 and 5.4 times, each fading at its own speed, the low one slowest; about 2 seconds; peak at about 0.15 of full scale, softer than the tones (0.25) and the bowl (0.30). The byte-for-byte test covers it. Write in the pull request how loud it ended up and how long, as in Phase 7.

## 8. The privacy page

In `docs/legal/privacy-policy.md` (a `protected:` commit with these words from the architect), then `npm run legal`, and set `updated:` to the day of your commit:
- in "What stays on your phone", "the lessons and breathing exercises you finished, your candles" becomes "the lessons, breathing exercises and sittings you finished, your candles";
- in "What the app downloads", "The lessons, breathing exercises, pictures and notes" becomes "The lessons, breathing exercises, sittings, pictures and notes".

Nothing else changes: nothing is recorded, nothing is sent.

## 9. The welcome, sample progress and the gallery

- **The welcome**: with Meditate built, its second screen speaks of the whole day ("Move, breathe, sit, write"): `welcomeSlides` already does it. Picture it.
- **Sample progress**: also a 10-minute timer sitting two days ago (History shows it), and nothing sat today (Today offers its card).
- **The gallery**: the Sit card, not done and done; the player settling in, the timer dimmed, a line of a sitting on screen, paused with the time left, and with reduce motion.

## Check before the pull request

`npm run check`, with the new tests. The web export builds and the player opens on the web (no ticks there; sound if the browser allows it). Pictures at 390 × 844 in `docs/screens/phase-8/`, both themes for what follows the theme, dark only for the player and the closing screen: the Meditate tab in the morning (with sample drafts: Arriving) and in the evening (the timer); the timer's page; a sitting's page; "Why this works" for the timer and for one sitting; settling in; the timer dimmed; a line of Kindness on screen; paused; the closing screen with and without a next step; Today with the Sit card, not done and done; the breath's closing screen offering "Sit for five?"; History with a sitting; the welcome's second screen; the gallery's new parts. At the phone's text size 1.3: the player with a long line, the timer's page (five chips on a small phone) and the tab. Look at each one.

## Watch out for

The cases most likely to go wrong for a real person. Each deserves a test (a fake clock for the time).
1. **Time.** Five minutes end at exactly 300 seconds after the start bell; settling in is not counted; a pause of a minute does not shorten the sitting; twenty minutes do not drift by even a second. The halfway bell rings once, at 150 seconds of five minutes, even with a pause just before or just after it, and never for a sitting.
2. **The lines.** Each appears at its time, with one chime, once: a pause and Go on in the middle of a line show it again without a second chime; a line goes after 30 seconds, or when the next one comes; a sitting with no line the app can read still runs, with its bells.
3. **Leaving.** Going to the home screen pauses; coming back shows "Paused" and the time left; no chime and no bell after the player is left, except the end bell ringing on; the screen may sleep again after the end, a stop or a pause.
4. **The record.** Stopped at 59 seconds of sitting: nothing written. At 61 seconds: one minute. A finished 10-minute timer: 10, with `ref: 'timer'`. Opening the closing screen again never writes twice. A sitting that ends after midnight counts on the day it ended.
5. **Content and older apps.** Each refusal of the check, one by one, `timer` as a folder name included; a line the app cannot read is dropped and its sitting stays; the Phase 7 schema reads the new `content.json` with everything else intact.

## Not in this phase

Maria's recorded voice: playing it, downloading it once, its lines following the recording. It gets a short brief of its own once she has recorded a sitting. Bells with the screen off or the app in the background: that needs a new build, so it waits for Phase 10's. A sitting that ends without a bell, for sleep. Music, ambient sounds, a robot voice reading the lines. More lengths, interval bells, a stopwatch. A reminder to sit (Phase 10's one nudge covers the whole practice). Anything sent off the phone.

## In the pull request

"Does this need a new build?": **No.** Give the owner these steps, in these words or better:
1. Before merging: open the app, **You → About**. It must say **Version 0.2.0**. If it says 0.1.0, install Phase 7's build first: on GitHub, **Actions** → **Android build** → its newest run (made after Phase 7 was merged) → its Summary → open the link **on your phone** → **Install**, over the old app (do not start a new build; if Android says "App not installed", do not uninstall the old app: stop and tell me).
2. Merge this pull request.
3. Wait until **Actions** → **Preview update** has a green tick (a few minutes).
4. Close the app fully (swipe it away from the recent apps) and open it, twice. **You → About** now shows "Update of" and today's date.

"To test on your phone", after that: Meditate → **A quiet timer** → 3 min, Halfway bell on → Begin → put the phone down and close your eyes → a bell after about 10 seconds, one halfway, one at the end → the closing screen. Once more, and after a minute open your eyes (the room has dimmed) and tap the screen: Paused, the time left → Stop → the closing screen. Then Arriving (a draft, so only in the preview app): watch the first lines come, each with its chime. Today: the Sit card. After a breathing exercise: "Sit for five?".
