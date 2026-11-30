/**
 * The app's settings for Expo: name, icon, splash, Android package, updates.
 *
 * One codebase makes TWO apps, chosen by the environment variable APP_VARIANT:
 *   - "production"   → "Yoga with Maria", the one that goes to Google Play
 *   - anything else  → "Yoga (preview)", the test app on the owner's phone (and the web preview)
 * They have different package names, so both can sit on the same phone.
 *
 * Changing anything in this file means a NEW BUILD is needed (an over-the-air update is not enough).
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import type { ExpoConfig } from 'expo/config';

// The Android package name, confirmed by the owner on 30 Nov 2026 (docs/V2.md). Keep it in this ONE
// constant; the preview app adds ".preview" to it. Firebase knows both names (docs/OWNER-SETUP.md).
const PACKAGE_NAME = 'com.yogawithmaria.app';

// The owner's Expo account and project (public values, safe to commit).
const EXPO_OWNER = 'invincirick';
const EXPO_PROJECT_ID = '78246bde-20b9-46bb-b161-a356f8298483';

// A config file cannot import the design tokens, so the colour is written here. The splash and the
// icon stay dark in both themes: the app opens on the billboard, which is always dark.
const BG_BASE = '#0C1311'; // palette.dark.bg.base in src/theme/tokens.ts
// The same for the gold that tints the small notification icon (Phase 10).
const GOLD = '#E3B45E'; // palette.dark.accent.gold in src/theme/tokens.ts

// Firebase's file (Phase 10), which Android needs to receive news sent from a server. It is never
// committed: on Expo's build machine the eas-build-pre-install script (tools/build/firebase-file.mjs)
// copies it here from the EAS file variable GOOGLE_SERVICES_JSON. Named only when it is there.
// NEVER point this at process.env.GOOGLE_SERVICES_JSON, as Expo's guide shows: the fingerprint
// hashes the file wherever it sits, so a build made with it and an update made on GitHub without it
// would never match, and no update would reach the phone again. This fixed path is left out of the
// fingerprint by .fingerprintignore (docs/TECH.md, "Things worth knowing (Phase 10)").
const FIREBASE_FILE = './google-services.json';
const hasFirebaseFile = existsSync(join(__dirname, FIREBASE_FILE));

const variant: 'production' | 'preview' =
  process.env.APP_VARIANT === 'production' ? 'production' : 'preview';
const isProduction = variant === 'production';

const config: ExpoConfig = {
  name: isProduction ? 'Yoga with Maria' : 'Yoga (preview)',
  slug: 'yoga-app',
  owner: EXPO_OWNER,
  scheme: 'yogawithmaria',
  // Shown in You → About, so the owner can tell which build is on the phone. 0.2.0: Phase 7 (sound).
  // 0.3.0: Phase 10 (notifications).
  version: '0.3.0',
  orientation: 'portrait',
  // The theme follows the phone (light or dark) unless the person chooses in You → Appearance.
  userInterfaceStyle: 'automatic',
  backgroundColor: BG_BASE,
  // Temporary icon: the small gold light. The real icon comes in Phase 11 (the Play Store).
  icon: './assets/images/icon.png',
  android: {
    // Android draws edge to edge (under the status and navigation bars) by default in this SDK.
    package: isProduction ? PACKAGE_NAME : `${PACKAGE_NAME}.preview`,
    adaptiveIcon: {
      foregroundImage: './assets/images/adaptive-icon-foreground.png',
      backgroundColor: BG_BASE,
    },
    ...(hasFirebaseFile ? { googleServicesFile: FIREBASE_FILE } : null),
  },
  web: {
    // Static files, so the web preview can live on GitHub Pages.
    output: 'static',
    bundler: 'metro',
    favicon: './assets/images/favicon.png',
    backgroundColor: BG_BASE,
  },
  plugins: [
    'expo-router',
    'expo-font',
    [
      'expo-splash-screen',
      {
        backgroundColor: BG_BASE,
        image: './assets/images/splash-icon.png',
        imageWidth: 200,
      },
    ],
    // Sound (Phase 7: the breathing tones and the bell). The app PLAYS sounds and never records, so
    // the microphone is switched off: without these lines the plugin adds Android's RECORD_AUDIO
    // permission (and the iPhone's microphone question). Playback stops when the app leaves the
    // screen, so no background playback either: without that line the plugin adds a foreground
    // media service and its permissions. Option names: node_modules/expo-audio/plugin (SDK 58).
    [
      'expo-audio',
      {
        microphonePermission: false,
        recordAudioAndroid: false,
        enableBackgroundPlayback: false,
        enableBackgroundRecording: false,
      },
    ],
    // Notifications (Phase 10): the daily nudge, planned on the phone, and news from the teacher,
    // sent through Expo's push service. The icon is Android's small status-bar icon (white on
    // transparent, made by tools/assets/make-notification-icon.mjs); the gold tints it. No custom
    // sound: notifications use the phone's own. The library asks for POST_NOTIFICATIONS (Android 13
    // and later ask the person) and RECEIVE_BOOT_COMPLETED (planned nudges survive a restart).
    ['expo-notifications', { icon: './assets/images/notification-icon.png', color: GOLD }],
    // Firebase does not register the phone with Google at launch, only once the person switches
    // news on (plugins/withFirebaseAsleep.js).
    './plugins/withFirebaseAsleep',
  ],
  experiments: {
    // GitHub Pages serves the web preview from a sub-folder; the Pages workflow sets this.
    baseUrl: process.env.WEB_BASE_URL ?? '',
  },
  // Over-the-air updates. "fingerprint" means an update only reaches a build whose native side
  // is identical, so an update can never break an installed app.
  // Only the preview app asks for them. The public app NEVER asks Expo for updates: it changes only
  // through a store release (docs/ARCHITECTURE.md, decision 9), and its privacy page names no Expo.
  // With enabled: false a build runs only the code and assets bundled in it (Expo's app config docs).
  updates: {
    enabled: !isProduction,
    url: `https://u.expo.dev/${EXPO_PROJECT_ID}`,
  },
  runtimeVersion: { policy: 'fingerprint' },
  extra: {
    // Read in the app through src/lib/variant.ts.
    variant,
    eas: { projectId: EXPO_PROJECT_ID },
  },
};

export default config;
