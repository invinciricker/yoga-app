# Phase 10: "Notifications"

Written by Claude chat, 30 Nov 2026. For Claude Code. Read `CLAUDE.md`, `docs/V2.md` (above all "Decisions (30 Nov 2026, afternoon)"), "The backend" and "Notifications" in `docs/ARCHITECTURE.md`, and in `supabase/migrations/20261116000000_init.sql` the parts "push tokens" and "sent notifications" (their comments are part of this brief). Phase 9 must be merged. The owner has done "Before Phase 10" in `docs/OWNER-SETUP.md` (Firebase, the Expo file variable, the notification key on expo.dev, the GitHub secret). His message adds no value: the package name stays `com.yogawithmaria.app` (decided 30 Nov 2026).

## In one paragraph

Two gentle kinds of notification, both off until the person says yes. **The daily nudge**: once a day, at a time the person picks, set on the phone itself, and skipped on any day that already has a candle. **New from Maria**: when a lesson or a note marked `notify: true` is published, everyone who said yes gets one notification, during the day in Nairobi time and never more than one a day; tapping it opens that lesson or note. A GitHub Action sends it through Expo's push service. This phase **is a new build** (version 0.3.0): Expo's held-back fixes, `expo-notifications`, and Firebase Cloud Messaging, Android's pipe for notifications sent from a server. Calm beats complete: no streaks, no guilt, no badge, nothing that pops over the screen.

## 0. The new build

1. **Expo first**: `npx expo install --fix` as the first commit (`deps: …`), then `npx expo-doctor` and the checks. Six releases were held back for this build (`docs/TECH.md`). If SDK 59 has been published, say so in the pull request and stay on 58.
2. **Two libraries**, with `npx expo install`: `expo-notifications` and `@react-native-community/datetimepicker` (the phone's own time picker). Nothing else native. (The architect tried them on 30 Nov: `expo-notifications` 58.1.10, the picker 9.2.1. The manifest of `expo-notifications` asks for `POST_NOTIFICATIONS` and `RECEIVE_BOOT_COMPLETED`, which keeps planned nudges after the phone restarts; Firebase's messaging library adds its own when the manifests are merged.)
3. **Version `0.3.0`** in `app.config.ts` and `package.json`, with the comment "0.3.0: Phase 10 (notifications)".
4. **The plugin**: `['expo-notifications', { icon: …, color: '#E3B45E' }]`. The icon is Android's small status-bar icon: 96 × 96, white on transparent, the disc of the app's icon as a plain silhouette, made by a small script with `sharp` and committed in `assets/images/` (Phase 11 redraws it with the real icon). The colour is `palette.dark.accent.gold`, written in the config with a comment, as `BG_BASE` is. No custom sound: notifications use the phone's own.
5. **Firebase sleeps until asked.** With the Firebase file in the build, Firebase Cloud Messaging would register the phone with Google at every launch, before anyone said yes. Turn that off with the manifest entry `firebase_messaging_auto_init_enabled` set to `false`, through a small config plugin in the repository (`withAndroidManifest`). Firebase's own documentation gives this entry for exactly this case: asking the person before a token is made. Asking for the token later still works. The privacy page counts on this.
6. **The Firebase file and the fingerprint.** The architect tested this; keep exactly this. `google-services.json` is never committed. It reaches the build through the owner's EAS file variable `GOOGLE_SERVICES_JSON`. On the build machine, that variable's value is the path to the file.
   - In `app.config.ts`: `android.googleServicesFile` is `'./google-services.json'` when that file exists next to the config, and absent otherwise. **Never** `process.env.GOOGLE_SERVICES_JSON`, as Expo's guide shows. The fingerprint hashes the file's contents wherever it sits, so a build made with the file and an update made on GitHub without it would never match: no update would reach the phone again. (Tested on 30 Nov with `@expo/fingerprint` 0.21.10: pointing at the variable's path changed the value; this recipe gave one value with no file, with the file, and with the variable set.)
   - `google-services.json` in `.gitignore` and in a new `.fingerprintignore`.
   - An `eas-build-pre-install` script: when `GOOGLE_SERVICES_JSON` is set, copy that file to `./google-services.json`; otherwise print one line, "No Firebase file: this build cannot receive news from the teacher", and carry on.
   - In `eas.json`, `"environment": "preview"` and `"environment": "production"` in the two profiles, so each build reads its own variables.
   - **Prove it**: `APP_VARIANT=preview npx expo-updates runtimeversion:resolve --platform android` gives the same value without `google-services.json` and with a dummy one next to the config. Write the value in `docs/TECH.md` and in the pull request.
7. **Nothing else in the build.** No `SCHEDULE_EXACT_ALARM` or `USE_EXACT_ALARM`, no background task, no foreground service; `expo-audio` keeps background playback off. Check with `npx expo prebuild --platform android --no-install` in a throwaway copy (as in Phase 7): list in `docs/TECH.md` every permission of the app's manifest, and the new `meta-data`.

## 1. On the phone (`src/notifications/`)

The only folder that imports `expo-notifications` (a test, as for `src/backend/`). None of this exists on the web: `.web.ts` twins, and Today and You show none of it there.

- **Two channels**: `nudge` ("Daily nudge"), created at every launch before anything else, and `maria` ("New from {teacher}"), which exists only while news is switched on: switching off deletes it, so nothing more from Maria shows on this phone, even before the database knows. Both at the default importance: a sound and an icon in the status bar, never a banner over the screen. A notification that arrives while the app is open is not shown, because the person is already here. A `maria` one makes the app refresh its content.
- **Asking.** Only when the person says yes (section 2), never at launch. Channels first, then the system question (Android 13 and later). Refused: the switch stays off, and You shows "Notifications are off for this app in your phone's settings." with a quiet "Open settings" (`Linking.openSettings()`). When the system will no longer ask, turning a switch on leads to that line too.
- **What is kept** (`ywm:notify:v1`): whether the person has answered on Today; the nudge on or off and its time (19:00 at first); news on or off, the token last registered, and whether a registration is owed.

### The daily nudge

- **Planned a week ahead, one notification per day**, each at the chosen time on its own date, never one repeating notification. Today's is left out when its time has passed or today already has a candle (any area). The plan is made again at launch, at every return to the foreground, when the switch or the time changes, and when a candle is lit (today's is cancelled). So a person who does not open the app for a week stops being nudged. That is on purpose.
- **Pure and tested**: `planNudges(now: Date, time: { hour: number; minute: number }, litToday: boolean, teacher: string)` returns the week as `{ id: string; at: Date; title: string; body: string }[]`, with ids by date (`nudge-2026-12-01`). Tests include a week across each change of clocks in Paris (29 March and 25 October 2026) and one in Nairobi (no change).
- **Not to the minute**: Android may deliver it a few minutes late (no exact alarms, on purpose). The words say "around".
- **The words**, by weekday, title then text. No guilt, no streak:
  - Monday: "A small practice?" · "A lesson, a breath, a few quiet minutes. Whatever fits today."
  - Tuesday: "Three minutes is enough" · "One breathing exercise, or one line in your journal."
  - Wednesday: "Here when you're ready" · "Today has one small suggestion for each part of the practice."
  - Thursday: "A pause for you" · "Move, breathe, sit or write. Just one."
  - Friday: "Something gentle" · "A few minutes on the mat, or a few minutes of quiet."
  - Saturday: "Slow down for a moment" · "A short lesson from {teacher} is waiting."
  - Sunday: "A quiet minute" · "Sit, breathe, or write a line about your week."
- **Tapping it** opens Home at Today, without the billboard first.

### News from Maria

- **Offered** only when the backend is set up (`enabled`), and never on the web.
- **Switched on**: the permission, then the Expo push token (`getExpoPushTokenAsync` with the EAS project id), then a new `registerPushToken(token: string, enabled: boolean)` in `src/backend/`, still the only folder that talks to Supabase. It calls `ensureStudent()` (Phase 9's anonymous identity, made now if there is none), then `rpc('register_push_token', { p_token, p_platform, p_enabled })`. **Switched off**: the same call with `false`; the notify Action deletes switched-off tokens within a day. Outcomes as for Phase 9's answers: offline or the database asleep → owed, tried again quietly at the next launch or return to the foreground; refused → let go. Nothing is registered while a deletion is owed.
- **At each launch and return to the foreground**, with the switch on: ask for the token again, and register it if it changed or a registration is owed.
- **A build without Firebase** (Firebase answers that it is not set up): the switch stays off, with the line "Not in this build yet." The daily nudge still works. A token that cannot be had for want of a connection is owed, like a registration, never "not in this build".
- **Delete my data**: the settings stay (the page already says so). `delete_my_data` deletes the tokens online, then the student signs out, as in Phase 9. Once that is done, a registration is owed, so a phone whose switch is on registers again under a new random identity. The nudges are planned again, since the candles are gone.
- **Tapping it** opens `data.url` when it is `/` or one of the app's own addresses for something in the content (`/lesson/<slug>`, `/notes/<slug>`). Anything else opens Home. This also works when the tap launched the app. Never a web page, never another app.

## 2. Where people meet it

- **Today, once.** After the person's first candle (on any day), until they answer, Today ends with a quiet card after Maria's saying. Title "A quiet nudge?". Text "Once a day around {time}, only on days you have not practised yet. And a word when {teacher} shares something new." (the second sentence only when news can be offered). Two buttons: "Yes, please" (not gold, because Today's gold button is "Begin") and "Not now" (quiet). Yes asks for the permission, then turns on the nudge at 19:00, and news from Maria when it can be offered; the card then reads "Done. You can change it in You." until Today is next opened. Refused by the phone: the card shows the settings line and its button, once. Either answer is remembered for good.
- **You → Notifications**, a section after Appearance:
  - "Daily nudge", a switch. Its line: when off "Once a day, at a time you choose."; when on "Around {time}, only on days you have not practised yet." When on, a row "Time" shows the time and opens the phone's time picker.
  - "New from {teacher}", a switch. Its line: "When {teacher} shares a new lesson or note. Never more than one a day."
  - Under them, when the phone blocks notifications: the settings line and "Open settings".
  - Times are written as the phone writes them (12- or 24-hour).
- **The preview app only**: the design gallery gets "Nudge me in a minute", which plans one nudge (today's words) 60 seconds ahead whatever the candles, so the owner can test it; the gallery also shows the card and the section in their states.
- **A fake** for the tests and the pictures, like the backend's (`?notify=…` in the preview app and the web preview): permission granted, refused, blocked by the phone; Firebase missing.

## 3. Sending news (`tools/notify/`, `.github/workflows/notify.yml`)

A Node script in TypeScript, run with `tsx`, with `@supabase/supabase-js` and the secret key, and no other library.

0. **Tidy first**: on every run with the secret key, except `dry-run`, delete the switched-off tokens (`enabled = false`), whatever comes next. The privacy page promises they go within a day.
1. **Candidates**, read from `content/` with the content build's own reader: lessons and notes (`content/journal/`) with `notify: true`, not drafts, not samples, whose `published` day is today or one of the two days before, in the time zone. Keys as in the database: `lesson/<slug>`, `journal/<slug>` (notes keep the data name). Addresses: `/lesson/<slug>`, `/notes/<slug>`. None: stop, green.
2. **The time zone**: the repository variable `NOTIFY_TIMEZONE`, else `Africa/Nairobi`, where most of the students live (the owner, 30 Nov 2026).
3. **Already announced**: read `sent_notifications` for the candidates' keys and drop those. None left: stop.
4. **By day, and once a day.** Before 08:00 or from 21:00 in the time zone, or if a row of `sent_notifications` carries today's date there: stop and record nothing; a later run sends.
5. **One message for everybody.** One candidate: title "New from {teacher}", text its title, `data.url` its address. Several: text "{n} new things to explore", `data.url` `/`. `channelId: 'maria'`, `ttl` of two days. `{teacher}` is `teacherFirstName` from `content/site.yaml`.
6. **Send** to every enabled token through `https://exp.host/--/api/v2/push/send`, 100 at a time, with `Authorization: Bearer <EXPO_TOKEN>` when that secret exists (the owner may turn on Expo's enhanced push security). Delete the tokens whose ticket says `DeviceNotRegistered`.
7. **Record at once**: one row per candidate in `sent_notifications`, with the number of tickets that came back `ok`. If every request failed: record nothing and end red, so the next run tries again.
8. **Receipts**: wait 15 minutes (Expo's advice), fetch the receipts (1,000 ids at most per request), delete the tokens reported `DeviceNotRegistered`. On `InvalidCredentials` or `MismatchSenderId`, end red with "Expo cannot reach Firebase for this app: check the FCM V1 key on expo.dev (docs/OWNER-SETUP.md, Before Phase 10)."
9. **Logs**: counts, and the keys of items. Never a token, never a key.

**The workflow "Notify"** runs after a successful "Pages" run on `main` (`workflow_run`), every hour at a quiet minute, and by hand with a choice `mode`:
- `dry-run` (the default by hand): says what it would do and to how many phones, and changes nothing.
- `send`: what the automatic runs do.
- `test`: sends "New from {teacher}" · "This is a test. News from {teacher} will look like this." with `data.url` `/`, only to the enabled tokens registered or switched on in the last 30 minutes (`updated_at`). It records nothing, waits one minute, and prints what the receipts say. If no token is that recent: "No phone switched 'New from {teacher}' on in the last 30 minutes. Switch it off and on in You, then run this again."

One run at a time (`concurrency`). The Supabase address comes from `src/config.ts`, read as "Keep Supabase awake" reads it. If `SUPABASE_SECRET_KEY` is missing or the config is empty: a notice, and green. If Supabase does not answer when there is something to send: red, with the keepalive's sentence about "Paused".

## 4. The privacy page

Replace the body of `docs/legal/privacy-policy.md` with `docs/phases/phase-10/privacy-policy.md`, word for word (a `protected:` commit, "in the architect's words"), set `updated:` to the day of your commit, then `npm run legal`. Do it in this pull request, never earlier.

## 5. The documents

`docs/TECH.md`: the versions, the fingerprint and its proof, the manifest's permissions, the notifications (the plan of nudges, the registration, the Action), and "Things worth knowing (Phase 10)". "State" in `CLAUDE.md`. The architect updated `docs/ARCHITECTURE.md`, `docs/OWNER-SETUP.md`, `docs/CONTENT.md`, `docs/ADDING-CONTENT.md` and `docs/V2.md`: correct only plain mistakes.

## Check before the pull request

`npm run check`. The web export builds and shows none of this. Pictures at 390 × 844 in `docs/screens/phase-10/` (with the fake), both themes: Today with the card, and after "Yes, please"; You's Notifications off, on with the time, blocked by the phone, and "Not in this build yet"; the privacy page at its new part. At text size 1.3: the card and the section. Look at each one. The Action's decisions (section 3) are tested without a network.

## Watch out for

The cases most likely to go wrong for a real person. Each deserves a test.
1. **Sending news**: never the same item twice, never at night in the time zone, never two in one day, never a draft, a sample, an item without `notify: true` or one published more than two days ago. Several items make one message. A failed send records nothing. `dry-run` and `test` record nothing. The tidy deletes only switched-off tokens, and runs even when there is nothing to announce.
2. **The nudge**: a candle lit before the time cancels today's; a time already past today starts tomorrow; changing the time moves all seven; the clocks changing in Paris keep it at the chosen hour; Delete my data plans them again; the switch off cancels them all.
3. **Asking**: nothing is asked at launch. Refused: the switches stay off and the settings line shows. The card's "Not now" is remembered. On Android 12 and earlier there is no question, and it just works.
4. **Registering**: owed when offline, and sent at the next return to the foreground; never while a deletion is owed; a new token is registered again; switched off sends `p_enabled: false` and removes the `maria` channel; after Delete my data, registered again under a new identity if the switch is on; the web never asks for a token.
5. **Tapping**: an unknown slug, a web address or another app's address opens Home; a tap that launched the app still arrives at the lesson.
6. **The fingerprint**: the same with and without `google-services.json` (section 0, item 6).

## Not in this phase

Bells that ring with the screen off or the app closed during a sitting: decided against for now. An exact alarm needs a permission that Android 14 denies by default and that Google Play keeps for alarm-clock and calendar apps; a sound in the background needs a foreground service, with its own Play Console declaration and a video. The screen stays on and dimmed, as in Phase 8. Also not here: a reminder for an area, a journal, a habit, an exercise or a sitting; news of breathing exercises, sittings or journals (only Maria's lessons and notes, when marked); anything about streaks; a badge on the icon; a custom sound; images in notifications; snoozing; Maria sending from the app; notifications to Maria about answers; the iPhone. A new migration: the database already holds what this phase needs. If you believe one is needed, describe it under "Choices made" instead.

## In the pull request

"Does this need a new build?": **Yes.** Give the owner these steps, in these words or better:
1. Merge this pull request. Your phone keeps Phase 9 until the new build is on it: an update made for 0.3.0 never reaches the 0.2.0 build.
2. **Actions** → **Android build** → **Run workflow** → profile **preview** → **Run workflow**. Wait for the green tick (Expo's free queue can take an hour).
3. Open that run → **Summary** → open the link **on your phone** → **Install**, over the old app. Never uninstall it first: your journal lives in it. If Android says "App not installed", stop and tell Claude.
4. Open the app. **You → About** says **Version 0.3.0**.

"To test on your phone", after that: Today ends with "A quiet nudge?" → **Yes, please** → Android asks → **Allow**. **You → Notifications**: both on, the time 19:00. **You → Design gallery → Nudge me in a minute**, then lock the phone: the nudge arrives within a few minutes; tap it: Today. Then on GitHub: **Actions** → **Notify** → **Run workflow** → mode **test** → **Run workflow**: "New from Maria" arrives within a minute or two; tap it: Home. Last, check that nothing else changed: do a lesson and answer "How did that feel?" as before.
