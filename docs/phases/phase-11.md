# Phase 11: "Ready for the store"

Written by Claude chat, 3 Dec 2026. For Claude Code. Read `CLAUDE.md`, `docs/V2.md` (above all "Decisions (3 Dec 2026)"), `docs/PLAY-STORE.md` (the owner's guide for Phase 13: you prepare what it tells him to upload), and the architect's files in `docs/phases/phase-11/`. Phase 10 must be merged. The owner has nothing to set up before this phase, and his message adds nothing.

## In one paragraph

Everything Google Play will ask for that can be made without Google. The real icon, the candle the owner chose on 3 Dec, at every size, with the splash and the notification icon drawn from it. A `store/` folder with the store icon, the feature graphic, the texts and an honest audit of what leaves the phone. The two web pages Google links to (privacy, deleting your data), with the publisher and the contact email filled in. The video player's page served from our own website. A release check that refuses a store build while anything unfinished remains. And version 1.0.0. This phase **is a new build**: icons are part of the native app. Google Play itself is Phase 13, after Phase 12 (Maria posts from her phone), which must reach this build over the air, so everything that touches the app's configuration goes in now.

## 0. The new build

1. **Expo first**: `npx expo install --fix` as the first commit (`deps: …`), then `npx expo-doctor` and the checks. If SDK 59 has been published, say so in the pull request and stay on 58.
2. **Version `1.0.0`** in `app.config.ts` and `package.json`, with the comment "1.0.0: Phase 11 (ready for the store). The first store release carries this version; Phase 12 reaches this build over the air." The store's version code belongs to EAS (`appVersionSource: remote`, raised by `autoIncrement` on production builds): nothing to set.
3. **The icons** (section 1) wired into `app.config.ts`: `icon`; `android.adaptiveIcon` with a foreground, a background and a monochrome image (check Expo's names for SDK 58); the splash image (colour and `imageWidth` unchanged); the notification icon; the favicon. Correct every comment that calls the icon temporary or says "Phase 11 (the Play Store)".
4. **Permissions for the store.** Add `android.blockedPermissions` for what the app never uses: `android.permission.READ_EXTERNAL_STORAGE`, `android.permission.WRITE_EXTERNAL_STORAGE` and `android.permission.SYSTEM_ALERT_WINDOW` (from Expo's template: "The manifest" in `docs/TECH.md`), and `com.google.android.gms.permission.AD_ID`, in case a Google library brings it: the app has no ads, and the store's form will say it uses no advertising ID. Then, in a throwaway copy, `npx expo prebuild --platform android --no-install` for **both** variants: write in `docs/TECH.md` each one's permissions, its `targetSdkVersion` and its `minSdkVersion`. Google Play has refused apps that target less than API level 36 since 31 August 2026: if the target is lower, say so in bold at the top of the pull request.
5. **Nothing else native.** After this build, an over-the-air phase must not touch `app.config.ts`, `eas.json`, `.gitignore`, `.fingerprintignore`, the package scripts, the files the config names (icons, splash, Firebase), or a native library. Write the new fingerprint in `docs/TECH.md` and in the pull request (`APP_VARIANT=preview npx expo-updates runtimeversion:resolve --platform android`), and prove again that it is the same with and without a `google-services.json` next to the config, as in Phase 10.

## 1. The candle, at every size

Drawn by the architect: `docs/phases/phase-11/icon/` holds the SVG sources, and `icon/reference/` what the pictures must look like (`sizes.png` shows all of them together).

Copy the SVGs into `tools/assets/candle/`, so the tool never depends on a brief, and replace `tools/assets/make-icons.mjs` and `make-notification-icon.mjs` with one script, `npm run icons` (`sharp`, already used for the icons), that makes and commits:

| File | From | Size | Notes |
|---|---|---|---|
| `assets/images/icon.png` | `icon.svg` | 1024 | full square |
| `assets/images/adaptive-icon-foreground.png` | `flame.svg` | 1024 | transparent; the flame already sits inside Android's safe zone |
| `assets/images/adaptive-icon-background.png` | `ground.svg` | 1024 | opaque |
| `assets/images/adaptive-icon-monochrome.png` | `monochrome.svg` | 1024 | one colour on transparent (Android 13 and later tint it) |
| `assets/images/splash-icon.png` | `splash.svg` | 1024 | transparent, on `#0C1311` |
| `assets/images/notification-icon.png` | `notification.svg` | 96 | pure white on transparent: Android shows anything else as a white square |
| `assets/images/favicon.png` | `icon.svg` | 96 | |
| `store/icon-512.png` | `icon.svg` | 512 | 32-bit PNG under 1 MB, a full square: Google adds the rounded corners and the shadow |

Check them small: make `docs/screens/phase-11/icons.png` on the model of `reference/sizes.png` from your own files, look at it next to the reference, and fix what differs.

## 2. The store folder (`store/`)

A new folder at the root, with a short `README.md`: what each file is for and where it goes (`docs/PLAY-STORE.md` has the clicks).

- **`icon-512.png`**: section 1.
- **`feature-graphic.png`**: copy `docs/phases/phase-11/feature-graphic.png` (1024 × 500, no transparency). Keep its source, `feature-graphic.html`, in `store/source/`, so it can be made again; the HTML says how.
- **`listing.md`**: `docs/phases/phase-11/store-listing.md`, word for word. The owner and Maria edit it before Phase 13.
- **`data-safety.md`**: an audit, from the code, of exactly what leaves the phone, when, and to whom. Expected: an answer to "How did that feel?" (lesson, answer, feeling) with the random id, to Supabase; the notification address, only once news is switched on, to Firebase Cloud Messaging and Expo, then to Supabase; the content's requests to GitHub Pages; the video player's to YouTube; nothing else. Add the production build's permissions (section 0, item 4). Compare it with "Data safety" in `docs/PLAY-STORE.md`, which was written on 16 Nov, before Phases 9 and 10. Put every difference in bold at the top of the pull request: the architect rewrites that section from your audit for Phase 13.
- **`screenshots/`**: empty for now, with a line in the README. The store's pictures are made in Phase 13, once Maria's real content is in: sample content must never be in the listing. Make the tool now: `npm run store:shots` uses the shots tool to save 1080 × 1920 pictures (a 9:16 phone, no frame, no added words) of Today, a lesson, Practice, the Breathe player, a sitting and the Journal. Run it once into `docs/screens/phase-11/store-draft/` to prove it works.

## 3. The two web pages, and who publishes

1. **`content/site.yaml`**: `publisher: Erick Kieti` and `contactEmail: erick.kieti.dev@gmail.com` (the owner, 3 Dec 2026), and the comment on `appName` says the name is final ("Yoga with Maria", 3 Dec 2026). This is the one change to `content/` in this phase, in its own commit (`content: the publisher and the contact email`). Content on `main` is live: both values appear on the privacy page as soon as it is merged.
2. **The privacy page**: replace the body of `docs/legal/privacy-policy.md` with `docs/phases/phase-11/privacy-policy.md`, word for word (a `protected:` commit, "in the architect's words"), set `updated:` to the day of your commit, then `npm run legal`. It adds "Your rights" and says who is responsible.
3. **"Deleting your data"**: copy `docs/phases/phase-11/delete-my-data.md` to `docs/legal/delete-my-data.md` the same way, and make `delete-my-data.html` from it at the root of the website, as `privacy.html` is made: the same look, the same placeholders, linked from the website's front page. Google links to it from the store. The app's own **You → Delete my data** does not change.
4. **No placeholder survives.** A test fails if `{…}` is left on either page, or if `publisher` or `contactEmail` is missing.

## 4. The video player's page, on our own website

`react-native-youtube-iframe` loads a small page from its author's website to hold YouTube's player: version 2.4.1 loads `https://lonelycpp.github.io/react-native-youtube-iframe/iframe_v2.html` (its `src/constants.js`). The privacy page says the player's page comes from GitHub Pages, meaning ours: make that true. Copy that page from the library's GitHub repository, from the release you have installed, into `site/`, with its MIT licence notice. Publish it with the website and give its address to the player through the library's `baseUrlOverride`. Prove in Chrome that our page loads YouTube's player for one of the lessons. If YouTube refuses to play from our address, keep the library's default, and say so in bold in the pull request: the architect then corrects the privacy page instead. The web preview keeps its own player.

## 5. The release check (`npm run release:check`)

It runs these in order and stops at the first one that fails, with one plain sentence:

- `npm run check`;
- `npm run content:build -- --release`, which fails on any `sample: true`. Drafts are already left out of the store app, so it only lists them;
- `publisher` and `contactEmail` are set in `content/site.yaml`;
- the built website holds `privacy.html`, `delete-my-data.html` and the player's page, with no `{…}` left;
- the production variant: its version does not start with `0.`, `updates.enabled` is false, and nothing preview-only can be reached (the design gallery, `?demo`, `?backend=fake`, `?notify=…`). Prove the last with tests, not by reading the code;
- no `TODO(owner)` in `app.config.ts` or `src/config.ts`.

`android-build.yml` runs it before a `production` build and stops there if it fails. Preview builds skip it. Today it fails on the sample content only, because Maria's real lessons come before Phase 13: show its output in the pull request.

## 6. "Releasing", in `docs/TECH.md`

How the version name (in `app.config.ts`) and the version code (EAS, remote) work. How to run the production build (**Actions → Android build → production**), and where the `.aab` file appears (the build's page on expo.dev → **Download**). What the store app does not have: over-the-air updates, the design gallery and the demo switches. And the yearly rule: each August Google raises the Android version that updates must target, so move to the newest Expo SDK and rebuild.

## Check before the pull request

`npm run check`, and `npm run release:check` (red only on the samples). Pictures in `docs/screens/phase-11/`: `icons.png`; the store drafts; You → Privacy at its new parts, in both themes; `delete-my-data.html` as a website page at 390 × 844; `store/feature-graphic.png` and `store/icon-512.png` next to the architect's references. Look at each one.

## Watch out for

1. **The fingerprint.** This build should be the last one before Phase 13. Anything that touches the configuration goes in now.
2. **The icons.** Nothing important outside the safe zone, since a circle mask cuts the corners. The monochrome icon is one flat shape. The notification icon is pure white on transparent. Nothing is blurry at 48 pixels.
3. **No placeholder** ever reaches a person: not `{publisher}`, not `{contactEmail}`.
4. **The production variant** shows no gallery, no demo switch and no fake, and never asks Expo for updates.
5. **The player's page**: a video still plays, full screen too, and the web preview is unchanged.

## Not in this phase

Anything in the Play Console: the developer account, the $25 fee, the forms, the tracks and the testers (all Phase 13). `eas submit`. "Share the app" in About, which needs the store's address (Phase 13). The store's screenshots, which need Maria's real content. Emptying the test answers in Supabase, just before the public release. Maria posting from her phone (Phase 12). A production build: the first one is Phase 13's. The iPhone, our own video hosting, a new migration.

## In the pull request

"Does this need a new build?": **Yes.** Give the owner these steps, in these words or better:
1. Merge this pull request. Your phone keeps Phase 10 until the new build is on it.
2. **Actions** → **Android build** → **Run workflow** → profile **preview** → **Run workflow**. Wait for the green tick (Expo's free queue can take an hour).
3. Open that run → **Summary** → open the link **on your phone** → **Install**, over the old app. Never uninstall it first: your journal lives in it. If Android says "App not installed", stop and tell Claude.
4. Open the app. **You → About** says **Version 1.0.0**.

"To test on your phone", after that: the candle is on your home screen. **You → Design gallery → Nudge me in a minute**, then lock the phone: the notification shows a small flame. Open a lesson with a video and play it, full screen too. **You → Privacy** ends with "Your rights" and your name and email. On any device, open `https://invinciricker.github.io/yoga-app/delete-my-data.html`.
