# What leaves the phone: an audit for Google Play's Data safety form

Written by Claude Code on 6 Dec 2026 (Phase 11), from the code of this branch: version 1.0.0, the **production** variant (the store app). Updated on 7 Dec 2026 for Phase 12 (version 1.1.0): what the teacher posts (item 8), and the camera and the microphone, blocked. It says what the app sends, when, and to whom, and nothing else. The architect rewrites "Data safety" in `docs/PLAY-STORE.md` from it for Phase 13. Where the two differ, this audit is right until then.

How it was checked: every `fetch`, every library that talks to a server (`@supabase/supabase-js`, `expo-notifications`, `react-native-youtube-iframe`, `expo-updates`), every outside address in `src/` and `app/`, the manifests made by `npx expo prebuild` for both variants, and the player's page loaded in Chrome (Phase 11, section 4).

## In short

Nothing leaves the phone until the person does one of these four things: **opens the app** (the content is downloaded), **plays a video** (YouTube), **answers "How did that feel?"** (the answer goes to the database), or **switches on news from Maria** (a notification address). Nothing is sent for the candles, the saved lessons, the breathing, the sittings or the journal. No name, no email address (except Maria's own sign-in, below), no location, no contacts, no photos (except those Maria chooses to post, below), no advertising ID, no analytics, no crash reports.

## Everything that leaves the phone

| # | What | When | To whom | Kept |
|---|---|---|---|---|
| 1 | A request for `content.json`, its pictures (`media/*.webp`) and the player's page: the phone's internet address and the app's user agent, as any web request. Nothing about the person. | At each launch, when the person pulls a list down to refresh it, and when news from Maria arrives (the content); when a picture is first shown; when a video is opened (the player's page). | **GitHub Pages** (our website, `invinciricker.github.io/yoga-app/`). | GitHub's own server logs. |
| 2 | Watching a video: YouTube's player loads inside the lesson and asks YouTube for the video, as YouTube's embedded player does on any website. | Only after the person presses play on a lesson with a video. | **YouTube (Google)**. The player in Chrome also reached `www.google.com`, `*.gstatic.com`, `i.ytimg.com`, `yt3.ggpht.com`, `*.googlevideo.com`, `jnn-pa.googleapis.com`, and `googleads.g.doubleclick.net` and `static.doubleclick.net` (YouTube's own player asks those, the app shows no ads). | Under Google's privacy policy. |
| 3 | **An answer to "How did that feel?"**: the lesson (its slug), the answer (`gentle`, `right` or `much`) and the feeling if one was chosen (`calmer`, `energised`, `stronger`, `tired`), with a **random user id** made by the app (Supabase's anonymous sign-in). The database adds the time. | About 3 seconds after the person answers on a lesson's closing screen (or when they leave that screen), and later if the phone was offline. Only answers given from Phase 9 on. Never from the web preview. | **Supabase** (the database, EU, West EU / Paris), run for us. The publisher sees each row; Maria sees totals only. | Until the person deletes their data, or the app closes down. |
| 4 | **The random user id itself** (Supabase's anonymous sign-in): one request that creates it, then its session is refreshed while the app is open. | The first time there is an answer to send (or news is switched on), then whenever the app is in the foreground with a session. | **Supabase**. | Until Delete my data (the id is deleted with its answers). |
| 5 | **Delete my data**: a request to delete every answer and notification address of this random id. | When the person presses Delete, or later if offline. | **Supabase**. | Nothing is kept. |
| 6 | **The notification address** (news from Maria): Firebase gives the phone a token; the app sends it to Expo, which answers with an Expo push token; the app sends that to the database with the platform (`android`) and the same random id. To Expo the library also sends a random **installation id** of its own (made by `expo-notifications`, kept on the phone), the package name, the Firebase token and our Expo project id. While news stays on, each launch asks Firebase again and sends a changed token to Expo. | Only once the person switches on **News from Maria** (You → Notifications, or Today's card). Firebase is asleep until then (`firebase_messaging_auto_init_enabled` = false). Switching off tells the database (address switched off, deleted within a day) and makes Firebase forget the phone. | **Firebase Cloud Messaging (Google)** and **Expo's push service**, then **Supabase**. | Firebase and Expo: under their policies. The database: until news is switched off (a day), Delete my data, or Google reports the address dead. |
| 7 | **Maria's sign-in** (You → Teacher sign in, at the very bottom; students never need it): her email address and password, then her session; then the totals she reads. | Only when someone signs in as a teacher. Accounts are made by the owner in Supabase, never in the app. | **Supabase Auth**. | Her teacher account, until the owner removes it. |
| 8 | **What the teacher posts** (Phase 12; You → Your posts, only with a teacher's sign-in): the words of her lessons, tips, notes and page, the YouTube links she pastes, and the photos she chooses, drawn again on the phone (1600 pixels at most, the hidden details such as the GPS position left behind) and stripped again on the server. | Only when a signed-in teacher presses Publish or Save. | **Supabase** (the Edge Function `teacher-post`), which writes them to **GitHub** (the app's public repository); **GitHub Pages** then publishes them for everyone. | Public, as the app's content, in the repository and its history. |

What the app does **not** send: the record of the day (candles, lessons done, breaths, sittings), saved lessons, the journal (free pages and guided journals, never even counted), settings, the daily nudge (planned on the phone), the time of the nudge. **Export my journal** hands the text to the app the person picks, through Android's share sheet; the app itself sends nothing.

**Links the person taps** open another app or the browser (WhatsApp, the phone, email, maps, Instagram, YouTube's app, the privacy page): this app hands over the address and sends nothing itself.

## What the store app does not do

- **No updates from Expo.** The production manifest has `expo.modules.updates.ENABLED` = `false`: the store app never asks `u.expo.dev` for anything. (The preview app does; it is not in the store.)
- **No advertising ID.** `com.google.android.gms.permission.AD_ID` is blocked in the manifest (`tools:node="remove"`), whatever a Google library asks for.
- **No analytics, no crash reports, no ads** in any library the app ships (`docs/TECH.md`, the versions table).
- **No fonts from Google**: the app bundles its fonts.

## Permissions of the production build

From `npx expo prebuild --platform android` with `APP_VARIANT=production`, 6 Dec 2026, and again on 7 Dec 2026 for 1.1.0 (the preview build is the same). The app's own manifest:

| Permission | Why |
|---|---|
| `INTERNET` | The content, videos, answers, notification address. |
| `MODIFY_AUDIO_SETTINGS` | `expo-audio`: the bells and breath sounds of Breathe and Meditate. |
| `VIBRATE` | The ticks in the hand during a breath or a sitting. |
| `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`, `SYSTEM_ALERT_WINDOW` | **Removed** (`tools:node="remove"`; Expo's template asks for them, the app never uses them). |
| `com.google.android.gms.permission.AD_ID` | **Removed**, as above. |
| `CAMERA`, `RECORD_AUDIO` | **Removed** (Phase 12: `expo-image-picker` asks for them; the app only chooses photos with Android's photo picker, which needs no permission, and never takes one or records). |

Added when Gradle merges the libraries' manifests (not run here: no Android SDK in the cloud session; from the libraries' own manifests and Google's documentation): `POST_NOTIFICATIONS` (Android 13 and later ask the person, only when they switch a notification on) and `RECEIVE_BOOT_COMPLETED` (planned nudges survive a restart), both from `expo-notifications`; `WAKE_LOCK`, `ACCESS_NETWORK_STATE` and `com.google.android.c2dm.permission.RECEIVE` from Firebase's messaging library; `WAKE_LOCK` and `ACCESS_NETWORK_STATE` from Google's media libraries in `expo-audio`. No microphone, no camera, no location, no contacts, no exact alarms, no foreground service.

`targetSdkVersion` 36 (Android 16, what Google Play asks since 31 August 2026), `minSdkVersion` 24 (Android 7).

## Differences from "Data safety" in `docs/PLAY-STORE.md` (written 16 Nov 2026)

1. **"Device or other IDs" is not only the notification token.** Every answer travels with a **random user id** (Supabase's anonymous sign-in, item 3 and 4 above), so this type applies as soon as someone answers "How did that feel?", not only with notifications. And with news on, Expo also receives the library's own random **installation id** (item 6).
2. **An email address is collected from one person: the teacher.** Maria's sign-in sends her email address and password to Supabase (item 7). The table says "email … Not collected". Students never give one.
3. **The notification address goes to three services, not one**: Firebase Cloud Messaging and Expo's push service (both carry the notifications; service providers, so "collected, not shared" still fits), then our database.
4. **YouTube's player talks to Google's ad and measurement hosts** (`doubleclick.net`) when a video is played, although the app shows no ads (item 2). The table's "honest uncertainty" about the embedded player stands, with this detail added.
5. **"How it felt" may be read as fitness information.** The answer says whether a yoga lesson was too gentle, just right or too much, and a feeling (calmer, energised, stronger, tired). The table files it under "App interactions"; Google's "Health and fitness → Fitness info" ("exercise or other physical activity") could also fit. The architect's call.
6. **Deleting**: the web address it names now exists (`delete-my-data.html`, Phase 11), and deleting covers the notification address too, not only the answers.

Everything else in the table still holds: the data is encrypted in transit (every address above is `https`), nothing is shared with anyone for their own use, nothing is required, there is no account to create, and the person can delete what was sent from the app or as the web page says.
