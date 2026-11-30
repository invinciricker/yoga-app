# Phase 9: "Feedback reaches Maria"

Written by Claude chat, 30 Nov 2026. For Claude Code. Read `CLAUDE.md`, `docs/V2.md` (above all "Decisions (30 Nov 2026)"), "The backend" in `docs/ARCHITECTURE.md`, the whole of `supabase/migrations/20261116000000_init.sql` (its comments are part of this brief), and in `docs/DESIGN.md` the paragraphs "After practice" and "Maria's totals". Phase 8 must be merged. The owner has done "Before Phase 9" in `docs/OWNER-SETUP.md`: his message gives you the Supabase address and publishable key.

## In one paragraph

Until now the answer to "How did that feel?" stayed on the phone. This phase sends it, without a name and without an account, to the small Supabase database, and gives Maria a private page with the totals for each lesson, behind a quiet sign-in at the bottom of You. Delete my data now also deletes what the phone sent. A GitHub Action keeps the free database awake. The app keeps working fully without the network and without Supabase: nothing waits for it and nothing breaks without it. This phase **needs no new build**: it must reach the owner's phone over the air, on the 0.2.0 build of Phase 7.

## 0. Over the air, on build 0.2.0

1. **One library**: `@supabase/supabase-js`, which is plain JavaScript. Nothing else. In particular **not** `react-native-url-polyfill` (Expo already gives the app a `URL`; Expo's own Supabase guide says so), **not** `expo-sqlite` and **not** `expo-secure-store` (both native: they would need a new build). The sessions are kept in AsyncStorage, which is in the build. Do not install the optional peer `@opentelemetry/api`.
2. No change to `app.config.ts`, `eas.json`, `.gitignore` or the scripts of `package.json`. **Do not run `npx expo install --fix`**: list what `npx expo install --check` reports, and whether SDK 59 exists. Phase 10's new build takes them.
3. Prove it: `APP_VARIANT=preview npx expo-updates runtimeversion:resolve --platform android` gives `9327e198900db6e16912244e8ebccd675ec46768` on `main` before your first commit and at the end of your branch. (The architect checked on 30 Nov: adding `@supabase/supabase-js` 2.119.2 keeps it.) Write both in `docs/TECH.md` and in the pull request. If they differ, find what changed it and undo it.
4. Run `npm run legal` after adding the library (its licence joins the list; a test fails otherwise).

## 1. The two values

The owner's message gives the **address** (`https://<20 letters>.supabase.co`) and the **publishable key** (`sb_publishable_…`). Both are public by design: put them in `src/config.ts` as `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, with a comment saying so.
- Never a secret key (`sb_secret_…`), a key that looks like a long token starting with `eyJ`, or a database password. If the message holds one: do not write it anywhere, and say at the top of the pull request that it must be replaced ("If a key leaks" in `docs/OWNER-SETUP.md`). An `eyJ…` "anon" key is the old kind, which Supabase is retiring ("early 2027", says its dashboard): ask for the publishable one instead. (The project already exists: `https://dcmtloxhhlfddjigaemt.supabase.co`, and its publishable key starts with `sb_publishable_Bn5x`.)
- Add a test that fails if `src/config.ts` ever holds `sb_secret_` or an `eyJ` token.
- If the values are missing: build everything on the fake backend (section 2), leave both empty, and say so at the top of the pull request. With both empty the app hides every online feature and behaves exactly as in Phase 8.

## 2. The backend folder (`src/backend/`)

The only folder that imports `@supabase/supabase-js`. Make it impossible to forget (a lint rule or a test).

- **`enabled`**: both values are set. **`sendsAnswers`**: `enabled`, and not on the web. The web preview never sends an answer (it is a mirror for looking at screens); Maria's side works on the web too (section 4).
- **Two sessions, kept apart.** A *student* client (the anonymous identity of this install) and a *teacher* client (Maria's sign-in), each with its own `storageKey` in AsyncStorage. Signing in as a teacher never replaces the student identity: the phone's own answers stay deletable whatever Maria does with her sign-in. Both clients are created on first use, never at launch, with `persistSession: true`, `autoRefreshToken: true`, `detectSessionInUrl: false`; refreshing runs only while the app is in the foreground (`AppState`, then `startAutoRefresh` / `stopAutoRefresh`, as in Expo's Supabase guide). Every request gives up after 10 seconds. (supabase-js may warn about two clients in one place; with two storage keys that is expected.)
- **`identity.ts`**: `ensureStudent()` returns the student session, or makes one with `signInAnonymously()`. Called only when there is something to send. Never a second anonymous sign-in while a session exists.
- **`answers.ts`**: `sendPending()`.
  - Does nothing when `sendsAnswers` is false, while sample progress shows, while a deletion is owed (section 5), or when nothing is unsent. One send at a time.
  - Takes the person's **own** answers (never the sample ones) with `sent: false`, whose lesson is in the content, and whose `at` is not earlier than `answersSince` (below). Sends them one by one (there are only ever a few), each as an upsert of `{ lesson_slug, difficulty, feeling: feeling ?? null }` with `onConflict: 'user_id,lesson_slug'`. The database fills `user_id` from the session: never send it. Send `feeling: null` explicitly, or a feeling taken back would stay in the database.
  - After each success, marks that answer `sent: true` in the person's own copy, unless it changed meanwhile (its `at` differs from what was sent): then it stays unsent and goes next time.
  - A network failure or a timeout stops the round and leaves the rest unsent, quietly. A refusal by the database's rules (a Postgres error, such as the 300-answer cap) marks that one answer sent, so it is never retried forever.
  - **`answersSince`**: the first time this code runs on a phone **with `sendsAnswers` true**, it saves that moment (`ywm:backend:v1`). Answers given before it were given under the words "Your answer stays on your phone", so they are never sent, unless the person answers that lesson again.
  - **When**: 3 seconds after an answer is chosen on the closing screen (a feeling chosen within those 3 seconds travels with it; each new choice starts the 3 seconds again), when that screen closes, and each time the app comes to the foreground (launch included) with something unsent. It never blocks a screen and never shows an error.
- **`teacher.ts`**: `signIn(email, password)`, `signOut()`, `isTeacher()` (`rpc('is_teacher')`), `totals(since)` (`rpc('reaction_stats', { since })`, `null` for all), with the result typed (Postgres counts may arrive as strings: make them numbers). A small store says whether this phone is signed in as a teacher, and keeps the last totals seen and when, in AsyncStorage (`ywm:teacher:v1`), so the page opens offline. Sign out removes them.
- **`fake.ts`**: the same functions kept in memory, with invented totals for three lessons of the content and one slug the content does not know. Used by the tests, the gallery, and by the web preview and the preview app when the address has `?backend=fake`. Never in the production app.

## 3. The closing screen

When `sendsAnswers`, the quiet line under the answers becomes **"{teacher} sees the totals, never who answered."** ({teacher} = `site.teacherFirstName`). Otherwise (the web preview, or no backend) it stays "Your answer stays on your phone." Nothing else changes: one tap is a complete answer, and "Done" without an answer sends nothing.

## 4. Maria's side

- **You.** At the very bottom, under everything (the design gallery too), small and quiet (`meta`, `text.muted`, a 48-high target): **"Teacher sign in"**. Only when `enabled`. Once signed in as a teacher: a row **"How lessons felt"** first on the page, right under the title, and **"Sign out of the teacher account"** where "Teacher sign in" was.
- **`/teacher/sign-in`**: back button, title "Teacher sign in", one sentence "For {teacher}: see how your lessons felt. Students never need to sign in.", an Email field (email keyboard, no autocorrect, no capitals), a Password field (hidden), and the gold **"Sign in"**. Wrong details: "That email and password don't match." with both fields still filled. No connection: "No connection. Try again when you're online." Signed in but not a teacher: sign out at once and say "This account is not a teacher account." Signed in as a teacher: replace the page with `/teacher`.
- **`/teacher`, "How lessons felt"**: the page of `docs/DESIGN.md` ("Maria's totals"), with these decisions:
  - Under the title, in `meta`: "Totals only. The app never knows who answered."
  - Chips **All** (chosen first), **30 days**, **7 days** → `since` = none, now − 30 days, now − 7 days.
  - One `Card` per lesson with answers, in the order the database gives (most answers first): the lesson's title from the content (drafts too, in the preview app), "1 answer" or "n answers", the bar in three (too gentle `support.sage`, just right `accent.gold`, too much `support.ember`; a part with 0 is not drawn), then "2 too gentle · 5 just right · 1 too much" in `meta`, so the bar is never the only way to read it. Then the feelings that were chosen, with their counts, on one line ("Calmer 3 · Tired 1"); no line when none was chosen.
  - Answers for slugs the content does not know are summed into one quiet line at the end: "3 answers for lessons no longer in the app". Never show a raw slug.
  - Empty: "No answers yet. They appear here when people finish a lesson and answer." With a chip: "No answers in the last 7 days." (or 30).
  - Pull to refresh. Offline, or when the database cannot be reached: the last totals seen, with "Last updated {day}, {time}." in `meta`. If the database answers "teachers only" (the owner took Maria off the list): sign out, back to You.
  - It follows the theme (it is not a dark room). You has no area colour: the overline and the active chip are gold.
- **The web.** These pages work in the web preview too, so Maria can read her totals in any browser, an iPhone's included, at the web preview address. Only the teacher client exists on the web.

## 5. Delete my data, for real

- The page's sentence, when `sendsAnswers`: "This erases your candles, the lessons you finished and saved, your answers, and everything in your journal, from this phone. The answers you sent are deleted from {teacher}'s totals too. Your settings stay." Otherwise, as now.
- **Delete** clears the phone at once, as now. Then, in the background, if there is a student session: `rpc('delete_my_data')`, then sign the student client out. If that cannot be done (offline, timeout, the database asleep): keep the student session, remember that the deletion is owed (`ywm:backend:v1`), and finish it at the next launch or return to the foreground with a connection; nothing is sent while it is owed. Until it is done, You shows a quiet line under "Delete my data": "Your sent answers will be deleted the next time this phone is online."
- No student session: nothing to do online.
- The teacher sign-in is not the person's practice: it stays signed in.

## 6. The welcome and the privacy page

- **The welcome**, third screen: the sentence becomes "Open the app and begin. Your journal and your progress stay on your phone." (true with the backend on or off).
- **The privacy page**: replace the body of `docs/legal/privacy-policy.md` with the text in `docs/phases/phase-9/privacy-policy.md`, word for word (a `protected:` commit, "in the architect's words"), set `updated:` to the day of your commit, then `npm run legal`. It is written for the app as it is at the end of this phase: do it in the same pull request, never earlier.

## 7. Keeping the free database awake

Supabase pauses a free project after about a week with too little activity. Add `.github/workflows/keepalive.yml`, named **"Keep Supabase awake"**: on Mondays and Thursdays at a quiet minute, and by hand (`workflow_dispatch`). It reads the address and the publishable key from `src/config.ts` (no secret is needed). Both empty: a notice "Supabase is not set up yet", and green. Otherwise one `POST` to `<address>/rest/v1/rpc/ping` with the key in the `apikey` header only (Supabase's new keys are not tokens: never put them in an `Authorization` header), `Content-Type: application/json` and the body `{}`, giving up after 30 seconds. Green only if the answer is `true`; otherwise red, with: "Supabase did not answer. Open supabase.com/dashboard: if the project says Paused, press Resume, then run this workflow again."

## 8. The documents

`docs/TECH.md`: the backend (the two sessions, when things are sent, the keys in AsyncStorage), the fingerprint, and a short "Things worth knowing (Phase 9)". `docs/ARCHITECTURE.md`, `docs/OWNER-SETUP.md` and `docs/V2.md` were updated by the architect: correct only plain mistakes.

## Check before the pull request

`npm run check` (it runs the database rules twice, for projects made before and since May 2026: both must pass). The web export builds. Pictures at 390 × 844 in `docs/screens/phase-9/`, both themes except the closing screen and the welcome (dark): You signed out (the quiet "Teacher sign in" at the bottom), You signed in as a teacher (fake), the sign-in page empty and with each of its three messages, "How lessons felt" on All (with the line for lessons no longer in the app), on 7 days empty, and offline with "Last updated", Delete my data with its new sentence, You with the owed-deletion line, the closing screen with the new line, the welcome's third screen, and the privacy page at its new part. At text size 1.3: "How lessons felt" and the sign-in page. Look at each one.

## Watch out for

The cases most likely to go wrong for a real person. Each deserves a test, on the fake backend.
1. **Sending.** An answer is sent once. A changed answer is sent again, with `feeling: null` when the feeling was taken back. Nothing is sent when the backend is off, on the web, while sample progress shows, while a deletion is owed, for an answer older than `answersSince`, or for a lesson not in the content. A failure leaves `sent: false`; a refusal by the rules does not loop. An answer changed while a send is on its way is sent again afterwards.
2. **Identity.** No sign-in at all until there is something to send. Never a second anonymous identity while one exists. The teacher signing in and out leaves the student identity as it was. Not a teacher: signed out at once.
3. **Delete my data.** Online: the call, then the student sign-out, then nothing owed. Offline: the phone cleared at once, the deletion owed, done at the next launch with a connection, and no answer sent meanwhile. Never sent anything: nothing to do online.
4. **The totals.** Each chip asks for the right `since`. Unknown slugs become one summed line. Counts that arrive as strings become numbers. Offline: the last totals and their time. "Teachers only": signed out.
5. **The config guard**: a secret key or an `eyJ` token in `src/config.ts` fails the checks.

## Not in this phase

Notifications and push tokens (Phase 10). Messages, comments, names, profiles, any list of who answered. "How did that feel?" after breathing or sitting. Changing Maria's password in the app: the owner does it in the Supabase dashboard. Maria posting from her phone (later). CAPTCHA on the anonymous sign-in: only if abuse ever shows up. A backup of the answers. A new migration: if you believe one is needed, describe it under "Choices made" instead.

## In the pull request

"Does this need a new build?": **No.** Give the owner these steps, in these words or better:
1. Merge this pull request.
2. Wait until **Actions** → **Preview update** has a green tick (a few minutes).
3. Close the app fully (swipe it away from the recent apps) and open it, twice. **You → About** now shows "Update of" and today's date.
4. **Actions** → **Keep Supabase awake** → **Run workflow** → **Run workflow**. After a minute it must have a green tick.

"To test on your phone", after that: do a lesson → **Mark as done** → **Just right**, then **Calmer**. The line under them now says Maria sees the totals → **Done**. Wait ten seconds. **You** → at the very bottom **Teacher sign in** → your teacher email and password → **How lessons felt** shows 1 answer for that lesson: just right, calmer. Back → **Delete my data** → **Delete**. **You** → **How lessons felt** → pull down to refresh: no answers. On a computer, open the web preview → the round **You** button → **Teacher sign in** at the bottom, and sign in there too: Maria can read her totals in any browser.
