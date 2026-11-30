/**
 * Firebase sleeps until asked (Phase 10, docs/phases/phase-10.md, section 0, item 5).
 *
 * With the Firebase file in the build, Firebase Cloud Messaging would register the phone with Google
 * at every launch, before anyone said yes to news from the teacher. This adds one line to the app's
 * Android manifest that turns that off:
 *
 *   <meta-data android:name="firebase_messaging_auto_init_enabled" android:value="false" />
 *
 * Firebase's own documentation gives this line for exactly this case (asking the person before a
 * token is made). The app still asks for a token itself once the person switches news on
 * (src/notifications/), and the privacy page counts on nothing happening before that.
 *
 * Used in app.config.ts. Any change here needs a new build.
 */
const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

const AUTO_INIT = 'firebase_messaging_auto_init_enabled';

/** Adds (or replaces) the meta-data line in the manifest's <application>. */
function withFirebaseAsleep(config) {
  return withAndroidManifest(config, (inner) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(inner.modResults);
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(application, AUTO_INIT, 'false');
    return inner;
  });
}

module.exports = withFirebaseAsleep;
