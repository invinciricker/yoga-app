# Owner's setup: what to click, phase by phase

Written by Claude chat for Ricky, 16 Nov 2026. Only you can do these: they need your accounts. Each block takes 5 to 20 minutes. Button names on these websites change; if one does not match, send a screenshot to Claude and ask where it went.

Keep one private note (a password manager, or a note on your phone, **not** a file in this repository) with what you create here.

## Do today, whatever the phase

1. ~~Start the Google Play developer account~~: moved to Phase 13, the last one (your choice, 3 Dec 2026). When you get there, start it first: Google's identity check takes a few days.
2. **Ask Maria** for: a portrait photo; two or three sentences about herself; her class days, times and place; how people should contact her (WhatsApp, Instagram…); and three to five lesson videos uploaded to **YouTube** as "Unlisted" or "Public", with the links.
3. **Ask around for testers**: 12 people at least, 15 to 20 is safer, with Android phones and a Gmail address, willing to keep the app installed for two weeks. Maria's students are perfect.

## Before Phase 0

1. **Switch on GitHub Pages.** On github.com open `yoga-app` → Settings → Pages → under "Build and deployment", set Source to **GitHub Actions**.
2. **Create an Expo account** at expo.dev (free; signing up with GitHub is fine). Note your **account name** (the username in the top corner).
3. **Create the Expo project.** On expo.dev: Projects → Create a project → name it `yoga-app`. On the project's page, find the **ID** (a long code with dashes; it also appears inside a suggested command `eas init --id …`). Copy it.
4. **Create a token for the robots.** expo.dev → your account settings → Access tokens → Create token → name it `github` → copy the token now (it is shown once).
5. **Give the token to GitHub.** github.com → `yoga-app` → Settings → Secrets and variables → Actions → New repository secret → Name: `EXPO_TOKEN` → paste → Add secret.
6. Start the Phase 0 session with the message in `docs/PLAN.md`, giving the account name and the project ID.

**Installing the preview app later** (the Phase 0 pull request repeats this): open the link on the Summary page of the Android build run. Open it on your Android phone → Install. Android will ask to allow your browser to install apps: allow it for this once. If "Play Protect" warns that it does not know the developer, choose "Install anyway": that developer is you.

## Before Phase 2

Nothing to set up. But Maria's page shows sample text until her real details are in: send them with the "adding content" message in `docs/PLAN.md`.

## Before Phase 9: Supabase

Rewritten by Claude chat on 30 Nov 2026 for the Supabase of that day, and done that morning with Claude in the owner's Chrome (project `yoga-app`, address `https://dcmtloxhhlfddjigaemt.supabase.co`). Kept here in case it must be done again. About 15 minutes, easier on a computer. Free plan: never enter a card.

1. **Account.** supabase.com → **Start your project** → **Continue with GitHub** (your `invinciricker` account) → accept.
2. **Project.** **New project**. If it asks for an organization first: name it `Yoga with Maria`, plan **Free**. Then:
   - Project name: `yoga-app`.
   - Database password: **Generate a password**, then copy it into your private note. The app never needs it, but you cannot see it again.
   - Region: the form shows the general region "Europe". Click **Need a specific region?** and choose **West EU (Paris)** (the general "Europe" may put the data in London or Zurich, outside the EU). If Paris is missing, choose **Central EU (Frankfurt)**.
   - Data access: keep **Enable Data API** ticked. Leave **Grant API access to new tables automatically** and **Enable RLS on new tables automatically** unticked: the database file gives every right itself and switches the row rules on itself.
   - **Create new project**. Wait about two minutes, until the project page is ready.
3. **Let the app give itself a random number.** **Authentication** → **Sign In / Providers** → switch on **Allow anonymous sign-ins** → **Save**. Leave **Allow new users to sign up** on: switching it off also blocks the anonymous sign-ins. It is harmless: an account that is not in the teachers list can do no more than an anonymous one.
4. **Keep internet addresses out of the database.** **Authentication** → **Audit Logs**: **Write audit logs to the database** must be **off**. It is off on a new project (30 Nov 2026); if it is on, switch it off → **Save changes**. (The privacy page promises that addresses are only kept in Supabase's short-lived logs.)
5. **Create the tables.** **SQL Editor** → **New query**. In another tab, open the file `supabase/migrations/20261116000000_init.sql` on GitHub, press **Raw**, select everything, copy. Paste it in the query → **Run**. Supabase warns "Potential issue detected: this query includes destructive operations", because the file takes default rights back before giving the right ones: click **Run query** (on a new project it only creates things). It should then say "Success. No rows returned". If it says something "already exists", stop and tell Claude.
6. **A teacher sign-in for you**, to test. **Authentication** → **Users** → **Add user** → **Create new user** → your email, a password (keep it in your note), leave **Auto confirm user?** ticked → **Create user**.
7. **Make it a teacher.** **SQL Editor** → **New query** → paste this line, with your email between the quotes → **Run**:
   ```sql
   insert into public.teachers (user_id) select id from auth.users where email = 'you@example.com';
   ```
   It should say that 1 row was affected. If it says 0, the email does not match the one in step 6 exactly.
8. **Copy two public values.** Press **Connect** at the top of the project page (or **Project Settings**): copy the **Project URL** (`https://….supabase.co`) and the **publishable** key (`sb_publishable_…`; under **Project Settings → API Keys**). These two are public by design and go into the app. Never paste a **secret** key (`sb_secret_…`) or the database password into a chat or the repository.
9. Start the Phase 9 session with both values, as `docs/PLAN.md` shows.

**For Maria**, whenever she is ready: steps 6 and 7 again, with her email and a password you give her privately. If she ever forgets it: **Authentication** → **Users** → her line → delete the user, then steps 6 and 7 again with a new password.

## Before Phase 10: Firebase, and two keys

Written 16 Nov 2026, rewritten by Claude chat on 30 Nov 2026. About 20 minutes, easier on a computer. Claude can drive your Chrome for these steps while you do the sign-ins and the two key files yourself. Free everywhere: never enter a card.

The package name stays `com.yogawithmaria.app` (you decided on 30 Nov 2026), and the preview app's is `com.yogawithmaria.app.preview`. The app's visible name can still change until Phase 11.

**Done: steps 1 to 4 on 30 Nov 2026, steps 5 and 6 on 3 Dec 2026** (Claude drove the owner's Chrome; he did the two keys himself). Step 7 is still open: do it before Phase 13's public release. On 30 Nov: project `yoga-app` (ID `yoga-app-e9cf2`, Spark plan, free), both Android apps, and the Expo variable. The steps below are the real screens of that day (Firebase was in French).

0. **Two-step verification first.** Firebase refuses its console to a Google account without it ("Activer l'authentification multifacteur (MFA)"): myaccount.google.com → Security → **2-Step Verification** → turn it on with your phone number.
1. **A Firebase project.** console.firebase.google.com, with your Google account → **Create a Firebase project** (« Créer un projet Firebase ») → name `yoga-app` (Firebase adds a suffix to the ID: ours is `yoga-app-e9cf2`) → **Continue**. Terms are asked only for a Google account's first project. Next screen, **Gemini in Firebase**: switch **off** → **Continue**. Next, **Google Analytics**: switch **off** → **Create project** → "Your Firebase project is ready" → **Continue**. Firebase is only Android's pipe for notifications here: the app uses nothing else of it.
2. **Two Android apps in it.** On the project's page: **Add app** (« Ajouter une application ») → **Android** → Android package name `com.yogawithmaria.app.preview`, nickname `Yoga (preview)` → **Register app** → skip the remaining steps (**Next step** twice, then **Go to the Firebase console**). Then the same again with `com.yogawithmaria.app`, nickname `Yoga with Maria`.
3. **The file.** In the add-app panel of the second app, step 2: **Download google-services.json** (later: the gear ⚙ → **Project settings** → **General** → "Your apps" → either Android app → **google-services.json**). One file covers both apps (about 1 KB).
4. **Give the file to Expo.** expo.dev → project `yoga-app` → **Environment variables** → **Add variables** → Name `GOOGLE_SERVICES_JSON` → Value: the small **file icon** right of the Value box, then choose `google-services.json` → Visibility **Secret** → Environments: click **production**, **preview** and **development** → **Add variables**. Never put this file in the repository.
5. **The notification key.** Firebase → ⚙ **Project settings** → **Service accounts** → **Generate new private key** → **Generate key**: a second `.json` file downloads. This one is a real secret. expo.dev → project `yoga-app` → **Credentials** → **Android** → `com.yogawithmaria.app.preview` → under "Service credentials", **FCM V1 service account key** → **Add a service account key** → upload that file → save. Then delete the downloaded key from your computer and empty the bin. (The store app, `com.yogawithmaria.app`, gets the same key in Phase 13, once Expo knows that name: you will choose the key already uploaded.)
6. **Supabase's secret key, for GitHub.** supabase.com/dashboard → project `yoga-app` → **Project Settings** → **API Keys** → "Secret keys" → **Add new secret key**, named `notify` (or the existing one, if adding is not offered) → copy it with its copy button. Then github.com → `yoga-app` → **Settings** → **Secrets and variables** → **Actions** → **New repository secret** → name `SUPABASE_SECRET_KEY` → paste → **Add secret**. Do this step yourself, and never paste this key in a chat. Type secrets into a tab **you** opened (Ctrl+T): on 3 Dec 2026, GitHub refused twice to save this secret in a tab that Claude was driving, and took it at once in the owner's own tab. (That day the `default` secret key went into GitHub rather than a new `notify` one; either works.)
7. **Optional, one switch: lock the push service.** expo.dev → your account's **Settings** → **Access tokens** (expo.dev/settings/access-tokens) → switch on **Enhanced Security for Push Notifications**. From then on, only a sender holding one of your Expo tokens can notify the app's users: the Notify workflow uses `EXPO_TOKEN`, the secret you added before Phase 0.
8. **The time zone: nothing to do.** News from Maria is sent between 08:00 and 21:00, Nairobi time, where most of her students live (you said so on 30 Nov 2026). To change it later: GitHub → `yoga-app` → **Settings** → **Secrets and variables** → **Actions** → **Variables** → **New repository variable** → `NOTIFY_TIMEZONE` → for example `Europe/Paris`.
9. Start the Phase 10 session with the usual three lines (`docs/PLAN.md`): nothing to add to them.

## Before Phase 11: nothing

The publisher's name and the contact email are already decided (3 Dec 2026) and written in the brief.

## Before Phase 12: two keys, Maria's sign-in, the new build

Added by Claude Code on 7 Dec 2026, with Phase 12 (`docs/phases/phase-12.md`). About 15 minutes on a computer. Free: never enter a card. Do steps 1 and 2 yourself, in tabs **you** opened (Ctrl+T), and never paste these keys in a chat.

1. **A GitHub key that can write the content, and nothing else.** github.com → your picture (top right) → **Settings** → **Developer settings** (bottom of the left column) → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
   - Token name: `teacher-post`. Expiration: **No expiration** (or the longest offered; write the date in your note, posting stops that day until you make a new one).
   - Resource owner: `invinciricker`. Repository access: **Only select repositories** → `yoga-app`.
   - Permissions → **Repository permissions** → **Contents**: **Read and write** (nothing else).
   - **Generate token** → copy it. Then github.com → `yoga-app` → **Settings** → **Secrets and variables** → **Actions** → **New repository secret** → name `CONTENT_WRITE_TOKEN` → paste → **Add secret**.
2. **A Supabase key that can put the function online.** supabase.com/dashboard → your picture or **Account** (top right) → **Access Tokens** → **Generate new token**, named `github-actions` → copy it. Then on GitHub, as above: **New repository secret** → name `SUPABASE_ACCESS_TOKEN` → paste → **Add secret**.
3. **Put the function online.** Merging the Phase 12 pull request does it by itself once both secrets are there. If you added them after merging: GitHub → `yoga-app` → **Actions** → **Teacher posting** → **Run workflow** → **Run workflow**. A green tick means posting works. Without the secrets it says "Skipped" (no red cross), and the app's posting says it is not switched on yet.
4. **Maria's teacher sign-in**, if she has none yet: "Before Phase 9", steps 6 and 7, with the email she sent you (her private one, from her guide's "My page in the app") and a password you give her privately (in person, or on the phone). The same account reads "How lessons felt" and posts.
5. **The new build, 1.1.0.** GitHub → `yoga-app` → **Actions** → **Android build** → **Run workflow** → **preview** → **Run workflow**. When Expo has finished (open the link on the run's Summary page and refresh it), open that link **on your phone** and install over the old app. Send Maria the same link: she installs it on her phone the same way (Android asks once to allow installing from her browser).

## Before Phase 13: Google Play

Everything is in `docs/PLAY-STORE.md`.

## If a key leaks

A key pasted in a chat, a screenshot or a commit is burnt. Replace it: Expo → Access tokens → revoke and create a new one, then update the GitHub secret. Supabase → Project Settings → API Keys → create a new secret key, put it in the GitHub secret, then delete the old one. The Firebase key: Firebase → Project settings → Service accounts → generate a new private key, upload it on expo.dev (step 5 above), then remove the old one in Google Cloud (IAM → Service accounts → the account → Keys). The two keys of Phase 12: delete the token (GitHub → Settings → Developer settings → Fine-grained tokens; Supabase → Account → Access Tokens), make a new one as in "Before Phase 12", replace the GitHub secret, then run **Teacher posting** by hand. The publishable key and the project address are public by design and need no care.
