// Runs on Expo's build machine before anything is installed (the "eas-build-pre-install" script of
// package.json, Phase 10).
//
// Firebase's file (google-services.json) is never in the repository. The owner gave it to Expo as the
// file variable GOOGLE_SERVICES_JSON (docs/OWNER-SETUP.md, "Before Phase 10"); on the build machine
// that variable holds the PATH of the file. This copies it to ./google-services.json, the one fixed
// place app.config.ts looks at (and that .fingerprintignore leaves out of the fingerprint).
//
// Without the variable the build carries on: the app is the same, except that news from the teacher
// cannot reach it (You then says "Not in this build yet.").
import { copyFileSync, existsSync } from 'node:fs';

const from = process.env.GOOGLE_SERVICES_JSON;
const to = new URL('../../google-services.json', import.meta.url).pathname;

if (from && existsSync(from)) {
  copyFileSync(from, to);
  console.log('Firebase file copied to ./google-services.json');
} else {
  console.log('No Firebase file: this build cannot receive news from the teacher');
}
